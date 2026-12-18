'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuArrowLeftRight, LuPalette, LuPanelRightClose, LuPanelRightOpen, LuX } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { RoleBadge } from '@/components/room/MembersPanel';
import { PlayerControls } from '@/components/room/PlayerControls';
import { Playlist } from '@/components/room/Playlist';
import { VolumePanel } from '@/components/room/VolumePanel';
import { CustomThemeEditor, type CustomDraft } from '@/components/theme/CustomThemeEditor';
import { SaveToMyThemes } from '@/components/theme/SavedThemes';
import { Wallpaper } from '@/components/theme/Wallpaper';
import { useI18n } from '@/i18n/client';
import {
    customPalette,
    customThemeVars,
    DEFAULT_CUSTOM_THEME,
    FOLDED_POSITION_CLASS,
    FOLDED_SIZE,
    type CustomTheme,
    type SavedThemeView,
} from '@/lib/custom-theme';
import { MAX_THEME_NAME } from '@/lib/limits';
import { paletteVars } from '@/lib/room-themes';
import type { AckResult, Playback, PlaylistEntry } from '@/lib/room-types';

/**
 * The custom theme editor over the whole screen: behind it, a room drawn at its real size with the
 * room's own components and classes, in the theme being edited, so what shows is what the room
 * will look like. On top float the "Customize" panel (the theme's controls; it closes to a button
 * and moves to either side, or is a bottom sheet on phones) and a toolbar: close, the panel,
 * the theme's name (`name`, for My themes), side panel out or folded away, then `actions`.
 *
 * A modal <dialog> rendered into <body>: above the page and any other dialog (the room's theme
 * dialog opens it), and outside a room's skin, which would restyle it.
 */
export function FullThemeEditor({
    code,
    draft,
    onChange,
    uploadsAvailable,
    onClose,
    actions,
    status,
    name,
    saveMine,
    busy = false,
    label,
}: {
    /** The room code shown in the room's header. */
    code: string;
    draft: CustomDraft;
    onChange: (draft: CustomDraft) => void;
    uploadsAvailable: boolean;
    onClose: () => void;
    /** The toolbar's main buttons (save, apply, done). */
    actions: React.ReactNode;
    /** What just happened (saved, an error), shown above the toolbar. */
    status?: { text: string; error: boolean } | null;
    /** The theme's name, edited in the toolbar (My themes). */
    name?: { value: string; onChange: (value: string) => void };
    /** Offers "Save to My themes" in the toolbar: the room the wallpaper may come from, and what to do once saved. */
    saveMine?: { roomCode?: string; onSaved: (theme: SavedThemeView) => void };
    busy?: boolean;
    /** The dialog's name for screen readers (default: "Theme editor"). */
    label?: string;
}) {
    const { t } = useI18n();
    const ct = t.customTheme;
    const dialog = useRef<HTMLDialogElement>(null);
    const [panelOpen, setPanelOpen] = useState(true);
    const [side, setSide] = useState<'left' | 'right'>('right');
    const [saving, setSaving] = useState(false);
    const [folded, setFolded] = useState(false);
    // The folded settings last seen: when they change, show the room folded so the change shows.
    const [seen, setSeen] = useState(draft.theme.folded);
    if (seen.position !== draft.theme.folded.position || seen.size !== draft.theme.folded.size) {
        setSeen(draft.theme.folded);
        setFolded(true);
    }

    useEffect(() => {
        const d = dialog.current;
        if (d && !d.open) d.showModal();
    }, []);

    const nameField = (className: string) =>
        name && (
            <label className={className}>
                <span className="shrink-0 text-xs font-semibold text-lime/70">{ct.saveName}</span>
                <input
                    className="input min-w-0 py-1.5 text-sm"
                    value={name.value}
                    onChange={(e) => name.onChange(e.target.value)}
                    maxLength={MAX_THEME_NAME}
                    placeholder={ct.saveNamePlaceholder}
                />
            </label>
        );

    return createPortal(
        <dialog
            ref={dialog}
            aria-label={label ?? ct.studioLabel}
            onCancel={(e) => {
                e.preventDefault();
                // Not also the dialog this one was opened from (React passes the event up the tree).
                e.stopPropagation();
                if (!busy) onClose();
            }}
            className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-pine p-0 text-lime backdrop:bg-black">
            <RoomStage code={code} theme={draft.theme} imageUrl={draft.image?.url ?? null} folded={folded} />

            {/* The toolbar: at the top on phones (the panel is a bottom sheet there), else at the bottom. */}
            <div className="absolute inset-x-2 top-2 z-20 flex flex-wrap items-center gap-1.5 rounded-2xl border border-moss/40 bg-pine/95 p-1.5 shadow-2xl backdrop-blur-md md:inset-x-auto md:bottom-4 md:left-1/2 md:top-auto md:max-w-[calc(100%-2rem)] md:-translate-x-1/2 md:flex-nowrap md:gap-2 md:p-2">
                <button type="button" onClick={onClose} disabled={busy} className="btn-ghost px-2.5 py-2 text-sm">
                    <Icon as={LuX} className="size-4" />
                    <span className="hidden sm:inline">{ct.studioClose}</span>
                </button>
                <span aria-hidden className="hidden h-6 w-px bg-leaf/60 md:block" />
                <button
                    type="button"
                    aria-pressed={panelOpen}
                    onClick={() => setPanelOpen(!panelOpen)}
                    className={`btn-ghost px-2.5 py-2 text-sm ${panelOpen ? 'bg-moss/20 text-moss' : ''}`}>
                    <Icon as={LuPalette} className="size-4" />
                    {ct.studioPanel}
                </button>
                {nameField('hidden items-center gap-1.5 md:flex [&>input]:w-36')}
                <div role="radiogroup" aria-label={ct.studioView} className="flex gap-1 rounded-xl border border-leaf/60 bg-pine/40 p-1">
                    {[false, true].map((f) => (
                        <button
                            key={String(f)}
                            type="button"
                            role="radio"
                            aria-checked={folded === f}
                            onClick={() => setFolded(f)}
                            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                                folded === f ? 'bg-moss text-pine' : 'text-lime/75 hover:bg-fern/60'
                            }`}>
                            {f ? ct.previewFolded : ct.previewOpen}
                        </button>
                    ))}
                </div>
                <span aria-hidden className="hidden h-6 w-px bg-leaf/60 md:block" />
                <div className="ml-auto flex items-center gap-1.5 md:ml-0">
                    {saveMine && (
                        <button
                            type="button"
                            aria-expanded={saving}
                            onClick={() => setSaving(!saving)}
                            className="btn-secondary whitespace-nowrap px-3 py-2 text-sm">
                            {ct.studioSaveMine}
                        </button>
                    )}
                    {actions}
                </div>
            </div>

            {/* "Save to My themes": its name field, by the toolbar. */}
            {saveMine && saving && (
                <div className="absolute inset-x-2 top-28 z-30 rounded-2xl border border-moss/40 bg-pine/95 p-2 shadow-2xl backdrop-blur-md sm:top-16 md:inset-x-auto md:bottom-[5.25rem] md:left-1/2 md:top-auto md:w-[26rem] md:-translate-x-1/2">
                    <SaveToMyThemes
                        draft={draft}
                        roomCode={saveMine.roomCode}
                        onSaved={saveMine.onSaved}
                        startNaming
                        onCancel={() => setSaving(false)}
                    />
                </div>
            )}

            {status && (
                <p
                    role="status"
                    className={`absolute left-1/2 top-28 z-20 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-full border border-moss/40 bg-pine/95 px-4 py-2 text-sm font-semibold shadow-xl sm:top-16 md:bottom-[5.25rem] md:top-auto ${
                        status.error ? 'text-danger' : 'text-moss'
                    }`}>
                    {status.text}
                </p>
            )}

            {/* The Customize panel: a bottom sheet on phones, else floating on one side. */}
            {panelOpen && (
                <section
                    aria-label={ct.studioPanel}
                    className={`absolute inset-x-0 bottom-0 z-10 flex max-h-[55dvh] flex-col rounded-t-2xl border border-moss/40 bg-pine/95 shadow-2xl backdrop-blur-md md:inset-x-auto md:bottom-[5.25rem] md:top-20 md:max-h-none md:w-[22rem] md:rounded-2xl ${
                        side === 'right' ? 'md:right-4' : 'md:left-4'
                    }`}>
                    <div className="flex items-center gap-1 border-b border-leaf/40 py-2 pl-4 pr-2">
                        <h2 className="flex-1 font-extrabold">{ct.studioPanel}</h2>
                        <button
                            type="button"
                            onClick={() => onChange({ theme: DEFAULT_CUSTOM_THEME, image: draft.image })}
                            className="btn-ghost px-2.5 py-1.5 text-xs">
                            {ct.reset}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSide(side === 'right' ? 'left' : 'right')}
                            title={side === 'right' ? ct.studioMoveLeft : ct.studioMoveRight}
                            aria-label={side === 'right' ? ct.studioMoveLeft : ct.studioMoveRight}
                            className="icon-btn hidden size-9 md:inline-flex">
                            <Icon as={LuArrowLeftRight} className="size-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setPanelOpen(false)}
                            title={ct.studioPanelClose}
                            aria-label={ct.studioPanelClose}
                            className="icon-btn size-9">
                            <Icon as={LuX} className="size-4" />
                        </button>
                    </div>
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
                        {nameField('flex items-center gap-2 md:hidden [&>input]:flex-1')}
                        <CustomThemeEditor draft={draft} onChange={onChange} uploadsAvailable={uploadsAvailable} />
                    </div>
                </section>
            )}
            {!panelOpen && (
                <button
                    type="button"
                    onClick={() => setPanelOpen(true)}
                    className={`btn-secondary absolute bottom-4 right-4 z-10 bg-pine/95 shadow-xl md:bottom-auto md:right-auto md:top-20 ${
                        side === 'right' ? 'md:right-4' : 'md:left-4'
                    }`}>
                    <Icon as={LuPalette} className="size-4" />
                    {ct.studioPanelOpen}
                </button>
            )}
        </dialog>,
        document.body,
    );
}

const PREVIEW_PLAYBACK: Playback = { itemId: 'preview-0', isPlaying: false, position: 92, updatedAt: 0, seq: 0 };
const previewPosition = () => PREVIEW_PLAYBACK.position;
const previewAct = async (): Promise<AckResult> => ({ ok: true });
const noop = () => {};
const PREVIEW_DURATIONS = [241, 198, 305];
// A dark frame where a song's YouTube thumbnail would be.
const PREVIEW_THUMB = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#262626"/></svg>',
)}`;

/**
 * A room as it looks in `theme`, at full size: the site's header, the room's header, the player,
 * the volume and the side panel, made of the room's own components and classes (RoomClient), with
 * example songs. Looked at, not used: it takes no input, and the page scrolls past it.
 */
function RoomStage({
    code,
    theme,
    imageUrl,
    folded,
}: {
    code: string;
    theme: CustomTheme;
    imageUrl: string | null;
    folded: boolean;
}) {
    const { t } = useI18n();
    const p = customPalette(theme);
    const items: PlaylistEntry[] = t.roomForms.previewSongs.map((title, i) => ({
        id: `preview-${i}`,
        videoId: 'aaaaaaaaaaa',
        title,
        channel: t.roomForms.previewChannel,
        thumbnail: PREVIEW_THUMB,
        durationSec: PREVIEW_DURATIONS[i % PREVIEW_DURATIONS.length],
        addedBy: '',
    }));
    const volume = {
        personal: 70,
        muted: false,
        onPersonal: noop,
        onToggleMute: noop,
        master: 100,
        isAdmin: true,
        onMaster: noop,
    };
    const panelOpen = !folded;
    const tabs = [t.room.tabs.playlist(items.length), t.room.tabs.search, t.room.tabs.library, t.room.tabs.settings];
    return (
        // As the room page sets them on :root: the theme's colors and card variables, and the
        // wallpaper fixed behind everything (isolate: it stays above this box's background).
        <div
            data-room-custom=""
            className="relative isolate size-full overflow-y-auto overscroll-contain pb-28 md:pb-24"
            style={
                {
                    ...paletteVars(p),
                    ...customThemeVars(theme),
                    background: p.pageBackground,
                    color: 'var(--color-lime)',
                } as React.CSSProperties
            }>
            {imageUrl && <Wallpaper imageUrl={imageUrl} wallpaper={theme.wallpaper} />}
            <div inert className="select-none">
                {/* The site's header (Header) */}
                <header className="sticky top-0 z-40 border-b border-leaf/30 bg-pine/80 backdrop-blur">
                    <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3">
                        <Logo />
                        <nav className="flex items-center gap-1 sm:ml-6">
                            <span className="btn-ghost hidden px-3 py-2 sm:inline-flex">{t.nav.announcements}</span>
                            <span className="btn-ghost px-3 py-2">{t.nav.forum}</span>
                            <span className="btn-ghost hidden px-3 py-2 sm:inline-flex">{t.nav.explore}</span>
                            <span className="btn-ghost hidden px-3 py-2 sm:inline-flex">{t.nav.myPlaylists}</span>
                            <span className="btn-ghost hidden px-3 py-2 sm:inline-flex">{t.nav.myThemes}</span>
                        </nav>
                    </div>
                </header>

                {/* The room (RoomClient's markup) */}
                <div className="mx-auto max-w-6xl px-4 py-6">
                    <div
                        data-room-header
                        data-folded={panelOpen ? undefined : ''}
                        className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                        <div data-room-title className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span data-status="connected" className="inline-flex items-center gap-1.5 text-xs muted">
                                    <span data-status-dot className="size-2 rounded-full bg-moss" />
                                    {t.room.status.connected}
                                </span>
                                <RoleBadge role="admin" />
                            </div>
                            <h2 data-text={code} className="room-code mt-1 break-all font-mono text-2xl font-bold sm:text-3xl">
                                {code}
                            </h2>
                        </div>
                        <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
                            <span className="btn-primary flex-1 sm:flex-none">{t.room.copyCode}</span>
                            <span className="btn-secondary flex-1 sm:flex-none">{t.room.copyLink}</span>
                            {!panelOpen && (
                                <span className="btn-secondary px-3">
                                    <Icon as={LuPanelRightOpen} className="size-4" />
                                    <span className="hidden sm:inline">{t.room.panelShow}</span>
                                </span>
                            )}
                            <span className="btn-ghost">{t.room.leave}</span>
                        </div>
                    </div>

                    <div className={`grid gap-5 ${panelOpen ? 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]' : ''}`}>
                        <div
                            className={panelOpen ? 'space-y-5' : `room-compact w-full ${FOLDED_POSITION_CLASS[theme.folded.position]}`}
                            style={
                                panelOpen
                                    ? undefined
                                    : ({ '--fold-scale': FOLDED_SIZE[theme.folded.size].scale } as React.CSSProperties)
                            }>
                            <div className={`card ${panelOpen ? 'space-y-5 p-3 sm:p-5' : 'space-y-3 p-3 sm:p-4'}`}>
                                {/* Where the YouTube player sits (SyncedPlayer's box) */}
                                <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-xl bg-black" />
                                <div className="px-1 sm:px-0">
                                    <PlayerControls
                                        current={items[0]}
                                        playback={PREVIEW_PLAYBACK}
                                        loopMode="none"
                                        canControl
                                        hasItems
                                        positionOf={previewPosition}
                                        act={previewAct}
                                        compact={!panelOpen}
                                    />
                                </div>
                                {!panelOpen && (
                                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-leaf/25 px-1 pt-3 sm:px-0">
                                        <div className="min-w-0 flex-1 basis-80">
                                            <VolumePanel compact {...volume} />
                                        </div>
                                    </div>
                                )}
                            </div>
                            {panelOpen && (
                                <div className="card p-4 sm:p-5">
                                    <VolumePanel {...volume} />
                                </div>
                            )}
                        </div>

                        {panelOpen && (
                            <div className="card flex min-h-[24rem] flex-col p-3 sm:p-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-10rem)]">
                                <div className="mb-3 flex items-center gap-1.5">
                                    <div role="tablist" className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-pine/60 p-1">
                                        {tabs.map((label, i) => (
                                            <span
                                                key={label}
                                                role="tab"
                                                aria-selected={i === 0}
                                                className={`truncate rounded-lg px-2 py-2 text-center text-xs font-semibold sm:text-sm ${
                                                    i === 0 ? 'bg-moss text-pine' : 'text-lime/70'
                                                }`}>
                                                {label}
                                            </span>
                                        ))}
                                    </div>
                                    <span className="icon-btn size-9 shrink-0">
                                        <Icon as={LuPanelRightClose} className="size-4" />
                                    </span>
                                </div>
                                <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
                                    <p className="mb-2 text-xs text-lime/45">{t.room.dragHint}</p>
                                    <Playlist
                                        items={items}
                                        editable
                                        currentId={PREVIEW_PLAYBACK.itemId}
                                        isPlaying={PREVIEW_PLAYBACK.isPlaying}
                                        onReorder={noop}
                                        onRemove={noop}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
