import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { jsonError, readJson, validationError } from '@/lib/http';
import { MAX_MEMO } from '@/lib/limits';
import { prisma } from '@/lib/prisma';
import { canViewPost } from '@/lib/post-access';
import { customThemeSchema } from '@/lib/custom-theme';
import { allowAttempt, clientIp } from '@/lib/rate-limit';
import { ROOM_THEMES } from '@/lib/room-themes';
import { isThemeOpen } from '@/lib/limited-themes';
import { purgeIfExpired } from '@/lib/rooms';
import { importedSongsSchema } from '@/lib/trpg-import';
import { authorName } from '@/lib/users';
import { roomCodeSchema } from '@/lib/validation';
import { getVideos, YouTubeError } from '@/lib/youtube';

const createRoomSchema = z.object({
    name: roomCodeSchema,
    clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, 'invalidClient'),
    /** Optional forum post whose songs become the new room's playlist (the post's Import button). */
    importPostId: z.string().regex(/^[a-z0-9]{10,40}$/, 'postNotFound').optional(),
    /** Color theme everyone in the room sees. */
    theme: z.enum(ROOM_THEMES, 'invalidInput').optional().default('default'),
    /** Share token, when importing someone else's unlisted playlist through its share link. */
    importShareToken: z.string().max(100).optional(),
    /**
     * The owner's own colors (members with a confirmed email only). Its wallpaper is uploaded next,
     * through PUT /api/rooms/[code]/theme.
     */
    custom: customThemeSchema.optional(),
    /**
     * Songs sent from TRPG Pasta (src/lib/trpg-import.ts), in order, each with an optional memo.
     * Members only. Only the video ids are trusted: titles and the rest are looked up here.
     */
    songs: importedSongsSchema.optional(),
});

export async function POST(req: Request) {
    if (!(await allowAttempt('room', clientIp(req)))) return jsonError('roomRateLimit', 429);
    const parsed = createRoomSchema.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    const { name, clientId, importPostId, importShareToken, songs } = parsed.data;
    if (songs && importPostId) return jsonError('invalidInput');
    // A limited theme picked just before it ended: the room starts with the default one instead.
    const theme = isThemeOpen(parsed.data.theme) ? parsed.data.theme : 'default';
    const me = await getCurrentUser();
    if (parsed.data.custom && !me) return jsonError('customThemeLogin', 401);
    if (parsed.data.custom && !me?.emailVerified) return jsonError('customThemeVerify', 403);
    if (songs && !me) return jsonError('importLogin', 401);
    const slug = name.toLowerCase();

    const imported = importPostId
        ? await prisma.post.findUnique({
              where: { id: importPostId },
              select: {
                  authorId: true,
                  visibility: true,
                  shareToken: true,
                  anonymous: true,
                  author: { select: { username: true, status: true } },
                  tracks: {
                      orderBy: { position: 'asc' },
                      select: { videoId: true, title: true, channel: true, thumbnail: true, durationSec: true, memo: true },
                  },
              },
          })
        : null;
    if (importPostId && (!imported || !canViewPost(imported, me?.id, importShareToken))) {
        return jsonError('postNotFound', 404);
    }

    // An expired room's name is free again.
    await purgeIfExpired(slug);
    const existing = await prisma.room.findUnique({ where: { slug }, select: { id: true } });
    if (existing) {
        return jsonError('roomNameTaken', 409, { name: 'roomNameTaken' });
    }

    // TRPG Pasta songs: each video looked up (once, however often it repeats); ones that can't be
    // found or embedded are left out, and the order and memos stay as sent.
    let sent: { videoId: string; title: string; channel: string; thumbnail: string; durationSec: number | null; memo: string | null }[] | null =
        null;
    if (songs && me) {
        let videos;
        try {
            videos = await getVideos([...new Set(songs.map((s) => s.videoId))]);
        } catch (e) {
            if (e instanceof YouTubeError) return jsonError(e.code, 502);
            console.error('[rooms] song lookup failed', e);
            return jsonError('videoLookupFailed', 502);
        }
        const byId = new Map(videos.map((v) => [v.videoId, v]));
        sent = songs.flatMap(({ videoId, memo }) => {
            const v = byId.get(videoId);
            return v
                ? [{ videoId, title: v.title, channel: v.channel, thumbnail: v.thumbnail, durationSec: v.durationSec, memo: memo?.trim() || null }]
                : [];
        });
        if (sent.length === 0) return jsonError('importNoSongs', 422);
    }
    const room = await prisma.room.create({
        data: {
            code: name,
            slug,
            ownerClientId: clientId,
            ownerUserId: me?.id ?? null,
            theme,
            customTheme: parsed.data.custom,
            // The first song becomes the current one when the room loads (paused until someone presses play).
            items: imported
                ? {
                      create: imported.tracks.map(({ memo, ...t }, position) => ({
                          ...t,
                          // Older playlist memos can be longer than a room memo allows.
                          memo: memo?.slice(0, MAX_MEMO) || null,
                          position,
                          // No credit for anonymous posts or deleted accounts; the UI then shows just the channel.
                          addedBy: authorName(imported.author, imported.anonymous) ?? '',
                      })),
                  }
                : sent && me
                  ? { create: sent.map((song, position) => ({ ...song, position, addedBy: me.username })) }
                  : undefined,
        },
        select: { code: true },
    });
    return NextResponse.json({ code: room.code }, { status: 201 });
}
