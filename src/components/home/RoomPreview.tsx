'use client';

import { GripIcon, NextIcon, PauseIcon, PrevIcon } from '@/components/icons';
import { RoleBadge } from '@/components/room/MembersPanel';
import { ThemeBackdrop } from '@/components/room/ThemeBackdrop';
import { Wallpaper } from '@/components/theme/Wallpaper';
import { useI18n } from '@/i18n/client';
import {
    customPalette,
    customThemeVars,
    DEFAULT_FOLDED,
    FOLDED_SIZE,
    type CustomTheme,
    type FoldedPosition,
} from '@/lib/custom-theme';
import { hasAnimatedBackdrop, hasSkin, paletteVars, THEME_PALETTES, type RoomTheme } from '@/lib/room-themes';
import { SKIN_FONTS } from '@/lib/skin-fonts';

/**
 * A small, still picture of a room in `theme`, for picking a theme before the room exists.
 * It is built from the same classes and hooks as the real room (card, btn-*, data-room-*, …) and
 * sets the theme's colors as CSS variables on itself only, so the theme's palette and skin
 * (globals.css) restyle it exactly as they would the room, and the rest of the page keeps its own
 * look. Decorative: screen readers get the theme's name from the picker instead.
 * With `custom`, it shows the owner's own theme over their wallpaper (a sample until one is picked).
 * `folded`: the room with its side panel folded away, the player alone where the theme puts it.
 */
export function RoomPreview({
    theme,
    code,
    custom,
    folded = false,
}: {
    theme: RoomTheme;
    code: string;
    custom?: { theme: CustomTheme; imageUrl: string | null };
    folded?: boolean;
}) {
    const { t } = useI18n();
    const p = custom ? customPalette(custom.theme) : THEME_PALETTES[theme];
    const songs = t.roomForms.previewSongs;
    const skin = !custom && hasSkin(theme);
    // The cyberpunk room's heads-up details (RoomClient's `hud`), with example values.
    const hud = !custom && theme === 'cyberpunk';
    const layout = custom?.theme.folded ?? DEFAULT_FOLDED;
    return (
        <div
            aria-hidden
            data-room-preview
            data-room-skin={skin ? theme : undefined}
            data-room-custom={custom ? '' : undefined}
            className={`relative isolate overflow-hidden rounded-2xl border border-white/15 shadow-2xl ${custom ? '' : (SKIN_FONTS[theme] ?? '')}`}
            style={
                {
                    ...paletteVars(p),
                    // About half the screen's width, so the frosted glass blurs half as much.
                    ...(custom ? customThemeVars(custom.theme, 0.5) : {}),
                    background: p.pageBackground,
                    color: 'var(--color-lime)',
                } as React.CSSProperties
            }>
            {custom ? (
                <>
                    {/* About half the screen's width, so blur is halved to look the same. */}
                    <Wallpaper imageUrl={custom.imageUrl} wallpaper={custom.theme.wallpaper} blurScale={0.5} contained />
                    {!custom.imageUrl && (
                        <span className="absolute right-3 top-3 z-20 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">
                            {t.customTheme.sample}
                        </span>
                    )}
                </>
            ) : (
                hasAnimatedBackdrop(theme) && <ThemeBackdrop theme={theme} contained />
            )}
            <div className="relative z-10 p-4 sm:p-5">
                <div data-room-header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
                    <div data-room-title className="min-w-0">
                        {hud && <p className="cyber-sys-label">SYS://NORABOX · ROOM LINK</p>}
                        <div className="flex items-center gap-2">
                            <span data-status="connected" className="inline-flex items-center gap-1.5 text-xs muted">
                                <span data-status-dot className="size-2 rounded-full bg-moss" />
                                {t.room.status.connected}
                            </span>
                            <RoleBadge role="admin" />
                        </div>
                        <p data-text={code} className="room-code mt-1 break-all font-mono text-2xl font-bold">
                            {code}
                        </p>
                    </div>
                </div>

                <div className={folded ? `flex ${JUSTIFY[layout.position]}` : 'grid gap-4 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]'}>
                    {/* Player */}
                    <div
                        className="card space-y-3 p-3"
                        style={
                            folded
                                ? ({ '--fold-scale': FOLDED_SIZE[layout.size].scale } as React.CSSProperties)
                                : undefined
                        }
                        data-preview-folded={folded ? '' : undefined}>
                        <div className="relative aspect-video overflow-hidden rounded-xl bg-black/40">
                            {hud && (
                                <div className="cyber-hud absolute inset-0">
                                    <span className="cyber-hud-tl">FEED_01 // YOUTUBE</span>
                                    <span className="cyber-hud-tr">● SYNC LOCK</span>
                                    <span className="cyber-hud-bl">
                                        TRK 01 / {String(songs.length).padStart(2, '0')}
                                    </span>
                                    <span className="cyber-hud-br">2:21</span>
                                </div>
                            )}
                        </div>
                        <div>
                            <p data-song-title className="line-clamp-1 text-base font-semibold leading-snug">
                                {songs[0]}
                            </p>
                            <p className="truncate text-xs text-lime/55">{t.roomForms.previewChannel}</p>
                        </div>
                        <input
                            type="range"
                            data-seek
                            className="slider w-full"
                            value={38}
                            readOnly
                            tabIndex={-1}
                            style={{ '--fill': '38%' } as React.CSSProperties}
                        />
                        <div className="flex items-center justify-center gap-3">
                            <span className="icon-btn">
                                <PrevIcon className="size-4" />
                            </span>
                            <span
                                data-play-button
                                className="inline-flex size-12 items-center justify-center rounded-full bg-moss text-pine shadow-lg">
                                <PauseIcon className="size-5" />
                            </span>
                            <span className="icon-btn">
                                <NextIcon className="size-4" />
                            </span>
                        </div>
                        {/* Folded, the volume sits in the player's card, on one line (as in the room). */}
                        {folded && (
                            <div className="flex items-center gap-2 border-t border-leaf/25 pt-2 text-[11px] font-medium">
                                <span className="shrink-0">{t.volume.mine}</span>
                                <PreviewSlider value={70} />
                                <span className="shrink-0">{t.volume.room}</span>
                                <PreviewSlider value={100} />
                            </div>
                        )}
                    </div>

                    {/* Playlist (left out on phones, to keep the preview short, and while folded) */}
                    {!folded && (
                    <div className="card hidden flex-col gap-2 p-3 sm:flex">
                        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-pine/60 p-1 text-xs font-semibold">
                            <span role="tab" aria-selected="true" className="truncate rounded-lg bg-moss px-1 py-1.5 text-center text-pine">
                                {t.room.tabs.playlist(songs.length)}
                            </span>
                            <span role="tab" aria-selected="false" className="truncate px-1 py-1.5 text-center text-lime/70">
                                {t.room.tabs.search}
                            </span>
                            <span role="tab" aria-selected="false" className="truncate px-1 py-1.5 text-center text-lime/70">
                                {t.room.tabs.people(3)}
                            </span>
                        </div>
                        {hud && <span className="cyber-total self-end">TOTAL 14:32</span>}
                        {songs.map((title, i) => (
                            <div
                                key={title}
                                data-state={i === 0 ? 'current' : i === 2 ? 'hidden' : undefined}
                                className={`flex items-center gap-2 rounded-xl border p-1.5 ${
                                    i === 0
                                        ? 'border-moss/70 bg-leaf/40'
                                        : i === 2
                                          ? 'border-dashed border-lime/25 bg-pine/20'
                                          : 'border-transparent bg-pine/40'
                                }`}>
                                <GripIcon className="size-3.5 shrink-0 text-lime/40" />
                                <span className="h-6 w-10 shrink-0 rounded-md bg-black/30" />
                                <span data-song-title className="min-w-0 truncate text-xs font-medium">
                                    {title}
                                </span>
                            </div>
                        ))}
                    </div>
                    )}
                </div>
            </div>
        </div>
    );
}

const JUSTIFY: Record<FoldedPosition, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

function PreviewSlider({ value }: { value: number }) {
    return (
        <input
            type="range"
            className="slider min-w-0 flex-1"
            value={value}
            readOnly
            tabIndex={-1}
            style={{ '--fill': `${value}%` } as React.CSSProperties}
        />
    );
}
