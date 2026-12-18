import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { customThemeSchema } from '@/lib/custom-theme';
import { jsonError } from '@/lib/http';
import { MAX_THEME_NAME } from '@/lib/limits';
import { prisma } from '@/lib/prisma';
import { deleteBackground, deleteBackgrounds } from '@/lib/r2';
import { allowAttempt, clientIp } from '@/lib/rate-limit';
import { savedThemeView, storeUploadedBackground } from '@/lib/theme-images';

/**
 * Changes one of the member's saved themes, as multipart form data: `name`, `custom` (JSON), and
 * optionally `image` (a new wallpaper, replacing the old one) or `clearImage` "1" (no wallpaper).
 * Without either the wallpaper stays. A replaced wallpaper is deleted from R2 afterwards.
 */
export async function PATCH(req: Request, ctx: RouteContext<'/api/me/themes/[id]'>) {
    if (!(await allowAttempt('theme', clientIp(req)))) return jsonError('themeRateLimit', 429);
    const me = await getCurrentUser();
    if (!me) return jsonError('customThemeLogin', 401);
    if (!me.emailVerified) return jsonError('customThemeVerify', 403);
    const { id } = await ctx.params;
    const saved = await prisma.savedTheme.findFirst({ where: { id, userId: me.id }, select: { background: true } });
    if (!saved) return jsonError('themeNotFound', 404);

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

    let background = form.get('clearImage') === '1' ? null : saved.background;
    const image = form.get('image');
    if (image instanceof File) {
        const stored = await storeUploadedBackground(image, { userId: me.id });
        if (!stored.ok) return jsonError(stored.error, stored.status);
        background = stored.key;
    }

    let row;
    try {
        row = await prisma.savedTheme.update({
            where: { id },
            data: { name, theme: custom.data, background },
            select: { id: true, name: true, theme: true, background: true },
        });
    } catch (e) {
        // Deleted meanwhile: don't leave the new image behind.
        if (background !== saved.background) await deleteBackgrounds([background]);
        throw e;
    }
    if (saved.background !== background) await deleteBackgrounds([saved.background]);
    return NextResponse.json({ theme: savedThemeView(row) });
}

/**
 * Deletes one of the member's saved themes and its wallpaper. The image goes first: if R2 can't
 * delete it, the theme stays so the member can try again, and no image is left behind. Rooms that
 * used this theme keep their own copy of the image.
 */
export async function DELETE(_req: Request, ctx: RouteContext<'/api/me/themes/[id]'>) {
    const me = await getCurrentUser();
    if (!me) return jsonError('loginRequired', 401);
    const { id } = await ctx.params;
    const theme = await prisma.savedTheme.findFirst({ where: { id, userId: me.id }, select: { background: true } });
    if (!theme) return jsonError('themeNotFound', 404);
    if (theme.background) {
        try {
            await deleteBackground(theme.background);
        } catch (e) {
            console.error('[themes] delete from R2 failed', e);
            return jsonError('generic', 502);
        }
    }
    await prisma.savedTheme.deleteMany({ where: { id, userId: me.id } });
    return NextResponse.json({ ok: true });
}
