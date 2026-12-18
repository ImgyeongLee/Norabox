import { NextResponse } from 'next/server';
import { Prisma } from '@/generated/prisma/client';
import { getCurrentUser } from '@/lib/auth';
import { customThemeSchema } from '@/lib/custom-theme';
import { jsonError } from '@/lib/http';
import { isThemeOpen } from '@/lib/limited-themes';
import { prisma } from '@/lib/prisma';
import { backgroundUrl, copyBackground, deleteBackgrounds, r2Configured } from '@/lib/r2';
import { allowAttempt, clientIp } from '@/lib/rate-limit';
import { isRoomTheme } from '@/lib/room-themes';
import { purgeIfExpired } from '@/lib/rooms';
import { storeUploadedBackground } from '@/lib/theme-images';

/**
 * Changes the room's theme, as multipart form data:
 * - `clientId`: the browser's secret id (the room's owner is its browser, or its member account)
 * - `theme`: a ready-made theme (src/lib/room-themes.ts) to switch to; the custom theme and its
 *   wallpaper go. Any owner may do this, guests too. Or else:
 * - `custom`: the room's own theme as JSON (src/lib/custom-theme.ts); only for an owner signed in as
 *   a member with a confirmed email. With it, optionally:
 * - `image`: a new wallpaper (JPEG, PNG or WebP, already shrunk by the browser)
 * - `imageFrom`: "theme:<id>" to use one of the member's saved themes' wallpaper (copied for the room)
 * - `clearImage`: "1" to remove the wallpaper
 * Afterwards the owner's page tells everyone in the room to reload the theme (the realtime
 * "room:theme" event).
 */
export async function PUT(req: Request, ctx: RouteContext<'/api/rooms/[code]/theme'>) {
    if (!(await allowAttempt('theme', clientIp(req)))) return jsonError('themeRateLimit', 429);
    const me = await getCurrentUser();

    const { code } = await ctx.params;
    const slug = code.toLowerCase();
    await purgeIfExpired(slug);
    const room = await prisma.room.findUnique({
        where: { slug },
        select: { id: true, ownerClientId: true, ownerUserId: true, background: true },
    });
    if (!room) return jsonError('roomNotFound', 404);

    const form = await req.formData().catch(() => null);
    if (!form) return jsonError('invalidInput');
    const clientId = form.get('clientId');
    const isOwner =
        (!!me && room.ownerUserId === me.id) || (typeof clientId === 'string' && clientId === room.ownerClientId);
    if (!isOwner) return jsonError('adminOnly', 403);

    // A ready-made theme: the custom one and its wallpaper go.
    const preset = form.get('theme');
    if (preset !== null) {
        if (!isRoomTheme(preset)) return jsonError('invalidInput');
        // A limited theme that ended while the picker was open.
        if (!isThemeOpen(preset)) return jsonError('themeEnded', 409);
        await prisma.room.update({
            where: { id: room.id },
            data: { theme: preset, customTheme: Prisma.DbNull, background: null },
        });
        await deleteBackgrounds([room.background]);
        return NextResponse.json({ ok: true });
    }

    if (!me) return jsonError('customThemeLogin', 401);
    if (!me.emailVerified) return jsonError('customThemeVerify', 403);

    let json: unknown;
    try {
        json = JSON.parse(String(form.get('custom') ?? ''));
    } catch {
        return jsonError('invalidInput');
    }
    const custom = customThemeSchema.safeParse(json);
    if (!custom.success) return jsonError('invalidInput');

    let background = form.get('clearImage') === '1' ? null : room.background;
    const image = form.get('image');
    if (image instanceof File) {
        const stored = await storeUploadedBackground(image, { roomId: room.id });
        if (!stored.ok) return jsonError(stored.error, stored.status);
        background = stored.key;
    } else if (typeof form.get('imageFrom') === 'string') {
        const id = String(form.get('imageFrom')).match(/^theme:([a-z0-9]{10,40})$/)?.[1];
        const saved = id
            ? await prisma.savedTheme.findFirst({ where: { id, userId: me.id }, select: { background: true } })
            : null;
        if (!saved) return jsonError('themeNotFound', 404);
        if (saved.background) {
            if (!r2Configured()) return jsonError('backgroundUnavailable', 503);
            try {
                // The room's own copy: deleting the saved theme later leaves the room's wallpaper alone.
                background = await copyBackground(saved.background, { roomId: room.id });
            } catch (e) {
                console.error('[theme] copy in R2 failed', e);
                return jsonError('uploadFailed', 502);
            }
        } else {
            background = null;
        }
    }

    try {
        await prisma.room.update({ where: { id: room.id }, data: { customTheme: custom.data, background } });
    } catch (e) {
        // The room may have been deleted meanwhile: don't leave the new image behind.
        if (background !== room.background) await deleteBackgrounds([background]);
        throw e;
    }
    if (room.background !== background) await deleteBackgrounds([room.background]);
    return NextResponse.json({ ok: true, background: backgroundUrl(background) });
}
