'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuArrowLeft, LuX } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { RoomPreview } from '@/components/home/RoomPreview';
import { CustomThemeEditor, PhonePreview, saveRoomTheme, type CustomDraft } from '@/components/theme/CustomThemeEditor';
import { CustomRoomPreview } from '@/components/theme/CustomRoomPreview';
import { SavedThemeList, SaveToMyThemes, useSavedThemes } from '@/components/theme/SavedThemes';
import { CustomThemeCard, PresetList, type CustomAccess } from '@/components/theme/ThemePicker';
import { useI18n } from '@/i18n/client';
import { DEFAULT_CUSTOM_THEME, type CustomTheme, type SavedThemeView } from '@/lib/custom-theme';
import type { ThemeOption } from '@/lib/limited-themes';
import type { RoomTheme } from '@/lib/room-themes';

/** What the admin has picked: a ready-made theme, one of their saved themes, or the room's own. */
type Pick = { kind: 'preset'; id: RoomTheme } | { kind: 'saved'; theme: SavedThemeView } | { kind: 'custom' };

/**
 * The room admin's theme picker, inside the room: the same choices as when making the room (the
 * custom theme, the member's saved themes, the ready-made themes, the limited-time ones), with a
 * preview. The custom theme opens its editor in place of the list, with a button under it that
 * saves the theme being edited to "My themes". Custom and saved themes need a member with a
 * confirmed email; any admin may switch between ready-made ones. "Apply this theme" stores the
 * pick; `onSaved` then has everyone in the room reload it.
 *
 * Rendered into <body>, outside the room's markup: a skinned theme (cottage, garden, cyberpunk) or
 * a custom one restyles everything under the room's wrapper, and the previews here must show the
 * theme being picked, not the room's current one.
 */
export function RoomThemeDialog({
    code,
    current,
    preset,
    themes,
    customAccess,
    uploadsAvailable,
    onClose,
    onSaved,
}: {
    code: string;
    /** The room's custom theme now, or null while it uses a ready-made one. */
    current: { theme: CustomTheme; imageUrl: string | null } | null;
    /** The room's ready-made theme (the one it shows while it has no custom theme). */
    preset: RoomTheme;
    /** The ready-made themes on offer now (limited ones with their end dates). */
    themes: ThemeOption[];
    customAccess: CustomAccess;
    uploadsAvailable: boolean;
    onClose: () => void;
    onSaved: (message: string) => void;
}) {
    const { t, tError } = useI18n();
    const ct = t.customTheme;
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const [pick, setPick] = useState<Pick>(current ? { kind: 'custom' } : { kind: 'preset', id: preset });
    const [saved, setSaved] = useSavedThemes(customAccess === 'ok');
    /** The theme list, or the custom theme's editor in its place. */
    const [panel, setPanel] = useState<'list' | 'custom'>('list');
    const [draft, setDraft] = useState<CustomDraft>(() => ({
        theme: current?.theme ?? DEFAULT_CUSTOM_THEME,
        image: current?.imageUrl ? { url: current.imageUrl, from: `room:${code}` } : null,
    }));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const d = dialog.current;
        if (d && !d.open) d.showModal();
    }, []);

    // A picked image's preview URL is freed when the dialog closes.
    const picked = draft.image?.picked;
    useEffect(() => () => picked && URL.revokeObjectURL(picked.url), [picked]);

    const chosenPreset = pick.kind === 'preset' ? pick.id : null;
    const chosenName =
        pick.kind === 'preset' ? t.roomForms.themes[pick.id] : pick.kind === 'saved' ? pick.theme.name : ct.name;

    function openCustom() {
        if (customAccess !== 'ok') return;
        setPick({ kind: 'custom' });
        setPanel('custom');
    }

    async function apply() {
        // Nothing changed: the room keeps its ready-made theme.
        if (!current && pick.kind === 'preset' && pick.id === preset) return onClose();
        setBusy(true);
        setError(null);
        const res = await saveRoomTheme(
            code,
            pick.kind === 'preset'
                ? { preset: pick.id }
                : pick.kind === 'saved'
                  ? // The saved theme's wallpaper (or none) is copied for the room.
                    { custom: pick.theme.theme, imageFrom: `theme:${pick.theme.id}` }
                  : {
                        custom: draft.theme,
                        image: draft.image?.picked?.blob,
                        imageFrom: draft.image?.from?.startsWith('theme:') ? draft.image.from : undefined,
                        clearImage: !!current?.imageUrl && !draft.image,
                    },
        );
        setBusy(false);
        if (!res.ok) return setError(tError(res.error));
        onSaved(ct.saved);
    }

    // What the previews show for a saved or custom pick.
    const previewCustom =
        pick.kind === 'saved'
            ? { theme: pick.theme.theme, imageUrl: pick.theme.imageUrl }
            : { theme: draft.theme, imageUrl: draft.image?.url ?? null };

    return createPortal(
        <dialog
            ref={dialog}
            aria-labelledby={titleId}
            onCancel={(e) => {
                e.preventDefault();
                if (!busy) onClose();
            }}
            className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(64rem,calc(100%-2rem))] overflow-hidden rounded-2xl border border-leaf/60 bg-pine p-0 text-lime shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm">
            <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
                <div className="flex items-center justify-between gap-3 border-b border-leaf/40 px-5 py-3">
                    <h2 id={titleId} className="text-lg font-extrabold">
                        {ct.dialogTitle(code)}
                    </h2>
                    <button type="button" onClick={onClose} disabled={busy} aria-label={ct.cancel} className="icon-btn size-9">
                        <Icon as={LuX} className="size-4" />
                    </button>
                </div>

                <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                    <div className="space-y-3 lg:sticky lg:top-0 lg:self-start">
                        {pick.kind === 'preset' ? (
                            <RoomPreview theme={pick.id} code={code} />
                        ) : (
                            <>
                                <CustomRoomPreview code={code} theme={previewCustom.theme} imageUrl={previewCustom.imageUrl} />
                                <PhonePreview theme={previewCustom.theme} imageUrl={previewCustom.imageUrl} />
                            </>
                        )}
                    </div>
                    <div className="space-y-4">
                        {panel === 'custom' && pick.kind === 'custom' ? (
                            <>
                                <div className="flex items-center justify-between gap-2">
                                    <button type="button" onClick={() => setPanel('list')} className="btn-ghost -ml-3 px-3">
                                        <Icon as={LuArrowLeft} className="size-4" />
                                        {ct.back}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDraft({ theme: DEFAULT_CUSTOM_THEME, image: draft.image })}
                                        className="btn-ghost px-3">
                                        {ct.reset}
                                    </button>
                                </div>
                                <p className="text-sm text-lime/70">{ct.lead}</p>
                                <CustomThemeEditor draft={draft} onChange={setDraft} uploadsAvailable={uploadsAvailable} />
                                <SaveToMyThemes
                                    draft={draft}
                                    roomCode={code}
                                    onSaved={(theme) => setSaved((list) => [theme, ...(list ?? [])])}
                                />
                            </>
                        ) : (
                            <>
                                <CustomThemeCard
                                    access={customAccess}
                                    active={pick.kind === 'custom'}
                                    imageUrl={draft.image?.url ?? null}
                                    onOpen={openCustom}
                                />
                                <SavedThemeList
                                    themes={saved}
                                    chosenId={pick.kind === 'saved' ? pick.theme.id : null}
                                    onPick={(theme) => setPick({ kind: 'saved', theme })}
                                />
                                <div className="flex items-center gap-2 text-xs text-lime/70">
                                    <span className="h-px flex-1 bg-leaf/45" />
                                    {ct.orPick}
                                    <span className="h-px flex-1 bg-leaf/45" />
                                </div>
                                <PresetList themes={themes} chosen={chosenPreset} onPick={(id) => setPick({ kind: 'preset', id })} />
                                {current && pick.kind === 'preset' && (
                                    <p className="text-xs text-lime/60">{ct.presetDropsCustom}</p>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-leaf/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
                    {error ? (
                        <p className="field-error mt-0 sm:mr-auto">{error}</p>
                    ) : (
                        <p className="text-xs text-lime/70 sm:mr-auto">{t.roomForms.chosenTheme(chosenName)}</p>
                    )}
                    <button type="button" onClick={onClose} disabled={busy} className="btn-ghost">
                        {ct.cancel}
                    </button>
                    <button type="button" disabled={busy} onClick={apply} className="btn-primary">
                        {busy ? ct.applying : ct.apply}
                    </button>
                </div>
            </div>
        </dialog>,
        document.body,
    );
}
