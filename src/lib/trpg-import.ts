import { z } from 'zod';
import { MAX_MEMO, MAX_POST_TRACKS } from '@/lib/limits';

/**
 * BGM sent from TRPG Pasta (a GM's desktop app for organizing scenarios). The app never talks to
 * Norabox: it opens `/import/trpg-pasta#v1.<data>` in the browser, where `<data>` is
 * `{"s": [[videoId, memo?], …]}`, deflate-raw compressed, base64url without padding. Being after
 * `#`, it never reaches a server. The page reads it, shows the songs, and a signed-in member
 * creates the room with them (POST /api/rooms `songs`), which looks every video up again.
 */
export const TRPG_IMPORT_PATH = '/import/trpg-pasta';

const PREFIX = '#v1.';
/** Generous for 100 songs with 300-character memos; anything longer isn't from the app. */
const MAX_FRAGMENT = 64_000;
/** Cap on the inflated JSON, so a tiny link can't expand into something huge. */
const MAX_JSON = 256_000;

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const importedSongSchema = z.object({
    videoId: z.string().regex(VIDEO_ID, 'invalidInput'),
    memo: z.string().max(MAX_MEMO, 'invalidInput').optional(),
});
export const importedSongsSchema = z.array(importedSongSchema).min(1, 'importNoSongs').max(MAX_POST_TRACKS, 'invalidInput');
export type ImportedSong = z.infer<typeof importedSongSchema>;

const payloadSchema = z.object({
    s: z
        .array(z.union([z.tuple([z.string()]), z.tuple([z.string(), z.string()])]))
        .min(1)
        .max(MAX_POST_TRACKS),
});

/** A memo as the room keeps it: one line, trimmed, at most MAX_MEMO characters; blank is none. */
export function cleanMemo(memo: string | undefined): string | undefined {
    const s = memo?.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX_MEMO).trim();
    return s || undefined;
}

function base64urlBytes(s: string): Uint8Array | null {
    if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}

/** Inflates deflate-raw bytes to text, or null if it's broken or longer than `max` bytes. */
async function inflate(bytes: Uint8Array, max: number): Promise<string | null> {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > max) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
        all.set(c, at);
        at += c.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(all);
}

/**
 * The songs in a link's fragment (`location.hash`), in order, or null when it isn't a valid
 * TRPG Pasta link. Works in the browser and in Node.
 */
export async function decodeTrpgImport(hash: string): Promise<ImportedSong[] | null> {
    if (!hash.startsWith(PREFIX) || hash.length > MAX_FRAGMENT) return null;
    try {
        const bytes = base64urlBytes(hash.slice(PREFIX.length));
        if (!bytes) return null;
        const json = await inflate(bytes, MAX_JSON);
        if (json === null) return null;
        const payload = payloadSchema.safeParse(JSON.parse(json));
        if (!payload.success) return null;
        const songs = importedSongsSchema.safeParse(
            payload.data.s.map(([videoId, memo]) => ({ videoId, memo: cleanMemo(memo) })),
        );
        return songs.success ? songs.data : null;
    } catch {
        return null;
    }
}

const STORE_KEY = 'norabox.trpgImport';

/** Keeps the songs in this tab (sessionStorage) so they survive logging in. */
export function storeTrpgImport(songs: ImportedSong[]) {
    try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify(songs));
    } catch {
        // Storage off or full: the page still works until it's left.
    }
}

export function loadTrpgImport(): ImportedSong[] | null {
    try {
        const raw = sessionStorage.getItem(STORE_KEY);
        if (!raw) return null;
        const parsed = importedSongsSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
    } catch {
        return null;
    }
}

export function clearTrpgImport() {
    try {
        sessionStorage.removeItem(STORE_KEY);
    } catch {
        // Nothing to clear.
    }
}
