import { randomUUID } from 'node:crypto';
import { CopyObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

// Room wallpapers (custom themes) in a Cloudflare R2 bucket. R2 speaks the S3 API, so this uses
// the same SDK as the avatar bucket (src/lib/storage.ts) with R2's endpoint. Every visitor to a
// room downloads its wallpaper, and R2 doesn't charge for that traffic, so the images are served
// straight from the bucket's public address (R2_PUBLIC_URL), not through our own API.
//
// Each upload gets a new key, so a URL never changes what it shows and can be cached for good;
// the old image is deleted when it is replaced, and when its room is deleted. The public domain is
// behind Cloudflare's cache, so deleting an image also asks Cloudflare to drop its cached copy
// (purgeBackgroundCache), or the image would stay reachable at its old URL. A member's saved
// themes have their own copies (themes/<userId>/…), copied inside R2 when a theme is saved from a
// room or used for one, so deleting a room or a saved theme never takes an image the other uses.

const globalForR2 = globalThis as unknown as { r2?: S3Client };

function settings() {
    const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) return null;
    return {
        accountId: R2_ACCOUNT_ID,
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
        bucket: R2_BUCKET,
        publicUrl: R2_PUBLIC_URL.replace(/\/+$/, ''),
    };
}

/** Whether wallpaper uploads work here (all five R2_* variables are set). */
export const r2Configured = () => settings() !== null;

function client() {
    const s = settings();
    if (!s) throw new Error('R2 is not configured: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_URL');
    globalForR2.r2 ??= new S3Client({
        region: 'auto',
        endpoint: `https://${s.accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey },
        // Only send the checksums a request needs: R2 doesn't accept every kind the SDK adds by default.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
    });
    return { s3: globalForR2.r2, bucket: s.bucket };
}

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Where a wallpaper is kept: a room's, or one of a member's saved themes'. */
export type BackgroundOwner = { roomId: string } | { userId: string };

/** A new key for a wallpaper of type `contentType` (or with the extension of the key it is copied from). */
export function backgroundKey(owner: BackgroundOwner, typeOrKey: string) {
    const ext = EXTENSIONS[typeOrKey] ?? typeOrKey.match(/\.(\w+)$/)?.[1] ?? 'img';
    const folder = 'roomId' in owner ? `rooms/${owner.roomId}` : `themes/${owner.userId}`;
    return `${folder}/${randomUUID()}.${ext}`;
}

/** The image's public address, or null while R2 isn't configured. */
export function backgroundUrl(key: string | null | undefined) {
    const s = settings();
    return key && s ? `${s.publicUrl}/${key}` : null;
}

export async function putBackground(key: string, body: Uint8Array, contentType: string) {
    const { s3, bucket } = client();
    await s3.send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: body,
            ContentType: contentType,
            CacheControl: 'public, max-age=31536000, immutable',
        }),
    );
}

/** Copies a wallpaper to a new key for another owner, inside R2 (nothing passes through us). */
export async function copyBackground(from: string, owner: BackgroundOwner) {
    const { s3, bucket } = client();
    const key = backgroundKey(owner, from);
    await s3.send(
        new CopyObjectCommand({
            Bucket: bucket,
            Key: key,
            CopySource: `${bucket}/${from.split('/').map(encodeURIComponent).join('/')}`,
        }),
    );
    return key;
}

/** Deletes one wallpaper, throwing if R2 refuses (for deletes that must not leave the image behind). */
export async function deleteBackground(key: string) {
    const { s3, bucket } = client();
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    await purgeBackgroundCache([key]);
}

/**
 * Deletes wallpapers whose rooms no longer use them. Best effort: a failure is logged, not thrown,
 * so it never stops what deleted the room. (An image left behind costs a little storage, nothing else.)
 */
export async function deleteBackgrounds(keys: (string | null | undefined)[]) {
    const gone = keys.filter((k): k is string => !!k);
    if (gone.length === 0) return;
    if (!r2Configured()) {
        console.error(`[r2] not configured: ${gone.length} wallpaper(s) left in the bucket`, gone);
        return;
    }
    const { s3, bucket } = client();
    const results = await Promise.allSettled(gone.map((Key) => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key }))));
    results.forEach((r, i) => r.status === 'rejected' && console.error('[r2] failed to delete', gone[i], r.reason));
    await purgeBackgroundCache(gone.filter((_, i) => results[i].status === 'fulfilled'));
}

/** Cloudflare takes at most this many URLs in one purge request. */
const PURGE_BATCH = 30;

/**
 * Drops deleted wallpapers' cached copies from Cloudflare's edge, by URL, so a deleted image stops
 * being served at once. Needs CLOUDFLARE_ZONE_ID (the zone of R2_PUBLIC_URL's domain) and
 * CLOUDFLARE_CACHE_PURGE_TOKEN (an API token with Zone > Cache Purge on that zone); without them it
 * does nothing but log. A failure is logged, not thrown: the image is already deleted, and browsers
 * keep their own copies regardless.
 */
export async function purgeBackgroundCache(keys: string[]) {
    const urls = keys.map((k) => backgroundUrl(k)).filter((u): u is string => !!u);
    if (urls.length === 0) return;
    const zone = process.env.CLOUDFLARE_ZONE_ID?.trim();
    const token = process.env.CLOUDFLARE_CACHE_PURGE_TOKEN?.trim();
    if (!zone || !token) {
        console.error(`[r2] CDN purge not configured: ${urls.length} deleted wallpaper(s) may stay cached`);
        return;
    }
    for (let i = 0; i < urls.length; i += PURGE_BATCH) {
        const files = urls.slice(i, i + PURGE_BATCH);
        try {
            const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zone)}/purge_cache`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ files }),
                signal: AbortSignal.timeout(5000),
            });
            if (!res.ok) console.error('[r2] CDN purge failed', res.status, await res.text().catch(() => ''));
        } catch (e) {
            console.error('[r2] CDN purge failed', e);
        }
    }
}
