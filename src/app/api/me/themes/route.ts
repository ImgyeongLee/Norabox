import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { customThemeSchema } from '@/lib/custom-theme';
import { jsonError } from '@/lib/http';
import { MAX_SAVED_THEMES, MAX_THEME_NAME } from '@/lib/limits';
import { prisma } from '@/lib/prisma';
import { copyBackground, deleteBackgrounds, r2Configured } from '@/lib/r2';
import { allowAttempt, clientIp } from '@/lib/rate-limit';
import { purgeIfExpired } from '@/lib/rooms';
import { savedThemeView, storeUploadedBackground } from '@/lib/theme-images';

/** The member's saved custom themes, newest first. */
export async function GET() {
    const me = await getCurrentUser();
    if (!me) return jsonError('loginRequired', 401);
    const rows = await prisma.savedTheme.findMany({
        where: { userId: me.id },
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, theme: true, background: true },
    });
    return NextResponse.json(
        { themes: rows.map(savedThemeView).filter(Boolean), max: MAX_SAVED_THEMES },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}

/**
 * Saves a custom theme to the member's list (at most MAX_SAVED_THEMES), as multipart form data:
 * `name`, `custom` (JSON), and its wallpaper as either `image` (a new upload) or `imageFrom`:
 * "room:<code>" (a room the member owns; `clientId` proves a room made while signed out) or
 * "theme:<id>" (another saved theme). The wallpaper is the theme's own copy.
 */
export async function POST(req: Request) {
    if (!(await allowAttempt('theme', clientIp(req)))) return jsonError('themeRateLimit', 429);
    const me = await getCurrentUser();
    if (!me) return jsonError('customThemeLogin', 401);
    if (!me.emailVerified) return jsonError('customThemeVerify', 403);

    const form = await req.formData().catch(() => null);
    if (!form) return jsonError('invalidInput');
    const name = String(form.get('name') ?? '').trim();
    if (!name) return jsonError('themeNameRequired');
    if (name.length > MAX_THEME_NAME) return jsonError('themeNameLong');
    let json: unknown;
    try {
        json = JSON.parse(String(form.get('custom') ?? ''));
    } catch {
        return jsonError('invalidInput');
    }
    const custom = customThemeSchema.safeParse(json);
    if (!custom.success) return jsonError('invalidInput');
    if ((await prisma.savedTheme.count({ where: { userId: me.id } })) >= MAX_SAVED_THEMES) {
        return jsonError('themeLimit', 409);
    }

    let background: string | null = null;
    const image = form.get('image');
    const from = String(form.get('imageFrom') ?? '');
    if (image instanceof File) {
        const stored = await storeUploadedBackground(image, { userId: me.id });
        if (!stored.ok) return jsonError(stored.error, stored.status);
        background = stored.key;
    } else if (from) {
        const source = await sourceImage(from, me.id, String(form.get('clientId') ?? ''));
        if (source === undefined) return jsonError('themeNotFound', 404);
        if (source) {
            if (!r2Configured()) return jsonError('backgroundUnavailable', 503);
            try {
                background = await copyBackground(source, { userId: me.id });
            } catch (e) {
                console.error('[themes] copy in R2 failed', e);
                return jsonError('uploadFailed', 502);
            }
        }
    }

    try {
        const row = await prisma.savedTheme.create({
            data: { userId: me.id, name, theme: custom.data, background },
            select: { id: true, name: true, theme: true, background: true },
        });
        return NextResponse.json({ theme: savedThemeView(row) }, { status: 201 });
    } catch (e) {
        await deleteBackgrounds([background]);
        throw e;
    }
}

/**
 * The wallpaper key behind `imageFrom`: a key, null when the source has no wallpaper, or undefined
 * when the source doesn't exist or isn't the member's.
 */
async function sourceImage(from: string, userId: string, clientId: string): Promise<string | null | undefined> {
    const [kind, id] = from.split(':');
    if (kind === 'theme' && /^[a-z0-9]{10,40}$/.test(id ?? '')) {
        const t = await prisma.savedTheme.findFirst({ where: { id, userId }, select: { background: true } });
        return t ? t.background : undefined;
    }
    if (kind === 'room' && /^[A-Za-z0-9]{1,32}$/.test(id ?? '')) {
        const slug = id.toLowerCase();
        await purgeIfExpired(slug);
        const room = await prisma.room.findUnique({
            where: { slug },
            select: { background: true, ownerUserId: true, ownerClientId: true },
        });
        if (!room || (room.ownerUserId !== userId && room.ownerClientId !== clientId)) return undefined;
        return room.background;
    }
    return undefined;
}
