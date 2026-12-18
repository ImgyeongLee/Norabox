import type { ErrorCode } from '@/i18n/messages/en';
import { BACKGROUND_UPLOAD_MAX_BYTES, parseCustomTheme, sniffImageType, type SavedThemeView } from '@/lib/custom-theme';
import { backgroundKey, backgroundUrl, putBackground, r2Configured, type BackgroundOwner } from '@/lib/r2';

export type StoreResult = { ok: true; key: string } | { ok: false; error: ErrorCode; status: number };

/**
 * Checks an uploaded wallpaper (size, and its real type from its first bytes, not what the browser
 * claims) and stores it in R2 under a new key for `owner`.
 */
export async function storeUploadedBackground(file: File, owner: BackgroundOwner): Promise<StoreResult> {
    if (!r2Configured()) return { ok: false, error: 'backgroundUnavailable', status: 503 };
    if (file.size > BACKGROUND_UPLOAD_MAX_BYTES) return { ok: false, error: 'backgroundTooLarge', status: 413 };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type) return { ok: false, error: 'backgroundType', status: 400 };
    const key = backgroundKey(owner, type);
    try {
        await putBackground(key, bytes, type);
    } catch (e) {
        console.error('[r2] upload failed', e);
        return { ok: false, error: 'uploadFailed', status: 502 };
    }
    return { ok: true, key };
}

/** A saved theme as the member's pages get it; null for a row whose theme no longer parses. */
export function savedThemeView(t: { id: string; name: string; theme: unknown; background: string | null }): SavedThemeView | null {
    const theme = parseCustomTheme(t.theme);
    return theme ? { id: t.id, name: t.name, theme, imageUrl: backgroundUrl(t.background) } : null;
}
