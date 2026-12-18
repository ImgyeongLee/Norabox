import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { RoomClient } from '@/components/room/RoomClient';
import { ThemeBackdrop } from '@/components/room/ThemeBackdrop';
import { getCurrentUser } from '@/lib/auth';
import { getI18n } from '@/i18n/server';
import { Wallpaper } from '@/components/theme/Wallpaper';
import { customPalette, customThemeVars, parseCustomTheme } from '@/lib/custom-theme';
import { shownTheme, themeOptions } from '@/lib/limited-themes';
import { SKIN_FONTS } from '@/lib/skin-fonts';
import { prisma } from '@/lib/prisma';
import {
    hasAnimatedBackdrop,
    hasSkin,
    isRoomTheme,
    MOTION_COOKIE,
    paletteCss,
    THEME_PALETTES,
    themeCss,
    type RoomTheme,
} from '@/lib/room-themes';
import { backgroundUrl, r2Configured } from '@/lib/r2';
import { purgeIfExpired } from '@/lib/rooms';
import { isPlainTheme, PLAIN_THEME_COOKIE, seasonOn, sitePalette } from '@/lib/site-theme';

const getRoom = cache(async (code: string) => {
    if (!/^[A-Za-z0-9]{1,32}$/.test(code)) return null;
    await purgeIfExpired(code.toLowerCase());
    return prisma.room.findUnique({
        where: { slug: code.toLowerCase() },
        select: { code: true, theme: true, customTheme: true, background: true },
    });
});

// A limited-time theme that has ended shows as the default one (src/lib/limited-themes.ts).
const themeOf = (room: { theme: string } | null): RoomTheme =>
    room && isRoomTheme(room.theme) ? shownTheme(room.theme) : 'default';

export async function generateMetadata(props: PageProps<'/room/[code]'>): Promise<Metadata> {
    const [{ code }, { t }] = await Promise.all([props.params, getI18n()]);
    return { title: t.meta.room(code) };
}

/** Tints the mobile browser bar to match the room's theme. */
export async function generateViewport(props: PageProps<'/room/[code]'>): Promise<Viewport> {
    const [room, cookieStore] = await Promise.all([getRoom((await props.params).code), cookies()]);
    const theme = themeOf(room);
    const custom = parseCustomTheme(room?.customTheme);
    if (custom) return { themeColor: customPalette(custom).pine };
    // Default-theme rooms take the site's look for this visitor: white & black, or the season's
    // (src/lib/site-theme.ts).
    const site = theme === 'default' ? sitePalette(isPlainTheme(cookieStore.get(PLAIN_THEME_COOKIE)?.value)) : null;
    return { themeColor: (site ?? THEME_PALETTES[theme]).pine };
}

export default async function RoomPage(props: PageProps<'/room/[code]'>) {
    const { code } = await props.params;
    const room = await getRoom(code);
    if (!room) notFound();
    if (room.code !== code) redirect(`/room/${room.code}`);

    const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
    const theme = themeOf(room);
    // The owner's own theme, over the ready-made one (src/lib/custom-theme.ts).
    const custom = parseCustomTheme(room.customTheme);
    const imageUrl = custom ? backgroundUrl(room.background) : null;
    const editing = {
        customTheme: custom && { theme: custom, imageUrl },
        preset: theme,
        themes: themeOptions(),
        customAccess: !user ? ('guest' as const) : user.emailVerified ? ('ok' as const) : ('unverified' as const),
        uploadsAvailable: r2Configured(),
    };
    if (custom) {
        const vars = Object.entries(customThemeVars(custom))
            .map(([k, v]) => `${k}:${v};`)
            .join('');
        return (
            <>
                <style data-own-theme="">{`${paletteCss(customPalette(custom))}:root{${vars}}`}</style>
                {/* The owner's wallpaper, behind everything; with none, the theme's colors alone. */}
                {imageUrl && <Wallpaper imageUrl={imageUrl} wallpaper={custom.wallpaper} />}
                <div data-room-custom="">
                    <RoomClient
                        code={room.code}
                        user={user && { username: user.username, avatarUrl: user.avatarUrl }}
                        searchAvailable={!!process.env.YOUTUBE_API_KEY?.trim()}
                        motion={null}
                        {...editing}
                    />
                </div>
            </>
        );
    }
    // Themes with a moving background, and default-theme rooms while the season's snow falls (the
    // root layout draws it); each visitor can turn it off (MotionToggle).
    const snowy = theme === 'default' && seasonOn(isPlainTheme(cookieStore.get(PLAIN_THEME_COOKIE)?.value));
    const animated = hasAnimatedBackdrop(theme) || snowy;
    const motion = animated ? (cookieStore.get(MOTION_COOKIE)?.value === 'off' ? 'off' : 'on') : null;
    return (
        <>
            {/* The room's theme recolors the whole page for everyone in it; it goes away when they leave. */}
            {/* data-own-theme: the season's snow stays out of rooms with their own theme (globals.css). */}
            {theme !== 'default' && <style data-own-theme="">{themeCss(theme)}</style>}
            {motion === 'on' && <ThemeBackdrop theme={theme} />}
            {/* A skinned theme restyles everything under this attribute (globals.css). */}
            <div data-room-skin={hasSkin(theme) ? theme : undefined} className={SKIN_FONTS[theme]}>
                <RoomClient
                    code={room.code}
                    user={user && { username: user.username, avatarUrl: user.avatarUrl }}
                    // Without a YouTube API key, rooms add songs by link only (no search).
                    searchAvailable={!!process.env.YOUTUBE_API_KEY?.trim()}
                    motion={motion}
                    hud={theme === 'cyberpunk'}
                    {...editing}
                />
            </div>
        </>
    );
}
