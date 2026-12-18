'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LuArrowLeft, LuImagePlus } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { rememberMadeRoom } from '@/components/home/MyRoomsCard';
import { RoomPreview } from '@/components/home/RoomPreview';
import type { ImportingPlaylist } from '@/components/home/RoomForms';
import { CustomThemeEditor, PhonePreview, saveRoomTheme, type CustomDraft } from '@/components/theme/CustomThemeEditor';
import { CustomRoomPreview } from '@/components/theme/CustomRoomPreview';
import { savedImage, SavedThemeList, SaveToMyThemes, useSavedThemes } from '@/components/theme/SavedThemes';
import {
    CustomThemeCard,
    PresetCard,
    PresetList,
    splitThemes,
    useUntilLabel,
    VariantSwitch,
    type CustomAccess,
} from '@/components/theme/ThemePicker';
import { useI18n } from '@/i18n/client';
import { getClientId } from '@/lib/client-identity';
import { DEFAULT_CUSTOM_THEME, type SavedThemeView } from '@/lib/custom-theme';
import type { ThemeOption } from '@/lib/limited-themes';
import type { RoomTheme } from '@/lib/room-themes';

export type { CustomAccess };

/**
 * Step 2 of starting a room: pick its theme while a preview of the room shows it, then create
 * the room. Desktop: preview on the left, theme cards on the right (regular themes, then the
 * limited-time ones with their end dates). Phones: preview, a sideways-scrolling row of themes
 * (limited ones first), the chosen theme's description, and the create button held at the bottom.
 * A theme with variants (Black & white / White & black) has one card, and while it is chosen a
 * switch between the variants shows (THEME_VARIANT_OF).
 *
 * Above the themes, "Customize my room theme" opens the custom theme editor in place of the list
 * (members with a confirmed email; others see how to get there). A custom room is created with its
 * colors, then its wallpaper is uploaded; if that upload fails the room still exists, and the
 * button tries the upload again.
 */
export function ThemeStep({
    name,
    themes,
    importing,
    customAccess,
    uploadsAvailable,
    onBack,
}: {
    /** The room name from step 1 (already checked to be free). */
    name: string;
    themes: ThemeOption[];
    importing?: ImportingPlaylist | null;
    customAccess: CustomAccess;
    /** Whether wallpaper uploads are set up (R2). */
    uploadsAvailable: boolean;
    /** Back to step 1, with `error` when the name turned out to be taken after all. */
    onBack: (error?: string) => void;
}) {
    const router = useRouter();
    const { t, tError } = useI18n();
    const untilLabel = useUntilLabel();
    const ct = t.customTheme;
    const [theme, setTheme] = useState<RoomTheme>('default');
    const [useCustom, setUseCustom] = useState(false);
    /** One of the member's saved themes, picked from "My themes" (instead of a ready-made or custom one). */
    const [savedPick, setSavedPick] = useState<SavedThemeView | null>(null);
    const [saved, setSaved] = useSavedThemes(customAccess === 'ok');
    /** Desktop: the theme list, or the custom theme editor in its place. */
    const [panel, setPanel] = useState<'list' | 'custom'>('list');
    const [draft, setDraft] = useState<CustomDraft>({ theme: DEFAULT_CUSTOM_THEME, image: null });
    /** The room's code once it exists but its wallpaper upload failed. */
    const [created, setCreated] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const { regular, limited } = splitThemes(themes);
    const chosen = themes.find((o) => o.id === theme) ?? themes[0];
    const chosenName = savedPick ? savedPick.name : useCustom ? ct.name : t.roomForms.themes[chosen.id];
    /** The custom theme the room starts with: a saved one, the one being made, or none. */
    const startCustom = savedPick ? savedPick.theme : useCustom ? draft.theme : null;
    // What the previews show for a saved or custom pick.
    const previewCustom = savedPick
        ? { theme: savedPick.theme, imageUrl: savedPick.imageUrl }
        : { theme: draft.theme, imageUrl: draft.image?.url ?? null };

    function pickPreset(id: RoomTheme) {
        setTheme(id);
        setUseCustom(false);
        setSavedPick(null);
    }

    function pickSaved(theme: SavedThemeView) {
        setSavedPick(theme);
        setUseCustom(false);
    }

    function openCustom() {
        if (customAccess !== 'ok') return;
        setUseCustom(true);
        setSavedPick(null);
        setPanel('custom');
    }

    async function create() {
        setBusy(true);
        setError(null);
        try {
            let code = created;
            if (!code) {
                const res = await fetch('/api/rooms', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name,
                        clientId: getClientId(),
                        theme: startCustom ? 'default' : theme,
                        ...(startCustom ? { custom: startCustom } : {}),
                        ...(importing ? { importPostId: importing.id } : {}),
                        ...(importing?.shareToken ? { importShareToken: importing.shareToken } : {}),
                    }),
                });
                const data = await res.json();
                // Someone took the name since step 1: pick another one there.
                if (data.error === 'roomNameTaken') return onBack(tError('roomNameTaken'));
                if (!res.ok) throw new Error(data.error ?? 'createRoomFailed');
                code = data.code as string;
                // So the home page can offer this room again later (MyRoomsCard).
                rememberMadeRoom();
            }
            // The wallpaper: one picked here is uploaded; a saved theme's is copied for the room.
            const image = savedPick ? savedImage(savedPick) : useCustom ? draft.image : null;
            if (startCustom && (image?.picked || image?.from)) {
                const saved = await saveRoomTheme(code, {
                    custom: startCustom,
                    image: image.picked?.blob,
                    imageFrom: image.from,
                });
                if (!saved.ok) {
                    setCreated(code);
                    setError(`${ct.uploadFailed} ${tError(saved.error)}`);
                    setBusy(false);
                    return;
                }
            }
            return router.push(`/room/${code}`);
        } catch (err) {
            setError(tError(err instanceof Error ? err.message : 'createRoomFailed'));
            setBusy(false);
        }
    }

    // The picked ready-made theme; null while a custom or saved one is picked.
    const chosenPreset = startCustom ? null : theme;

    const customCard = (
        <>
            <CustomThemeCard access={customAccess} active={useCustom} imageUrl={draft.image?.url ?? null} onOpen={openCustom} />
            <SavedThemeList themes={saved} chosenId={savedPick?.id ?? null} onPick={pickSaved} />
        </>
    );

    const editor = (
        <div className="space-y-4">
            <CustomThemeEditor draft={draft} onChange={setDraft} uploadsAvailable={uploadsAvailable} />
            <SaveToMyThemes draft={draft} onSaved={(theme) => setSaved((list) => [theme, ...(list ?? [])])} />
        </div>
    );

    const variantSwitch = <VariantSwitch themes={themes} chosen={chosenPreset} onPick={setTheme} />;

    const createButton = (
        <div className="space-y-2">
            <button type="button" onClick={create} disabled={busy} className="btn-primary w-full py-3 text-base">
                {busy ? t.roomForms.creating : created ? ct.retry : t.roomForms.createWith(name)}
            </button>
            {created && !busy && (
                <button type="button" onClick={() => router.push(`/room/${created}`)} className="btn-ghost w-full">
                    {ct.skip}
                </button>
            )}
        </div>
    );

    return (
        // The home page's top padding suits its big intro; pulled up here so the theme step starts
        // about as high as a regular page.
        <section className="-mt-6 space-y-4 sm:-mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => onBack()} className="btn-ghost -ml-3 px-3" disabled={!!created}>
                    <Icon as={LuArrowLeft} className="size-4" />
                    {t.roomForms.changeName}
                </button>
                <span className="text-sm text-lime/70">
                    <b className="text-moss">2</b> / 2 · {t.roomForms.stepTheme}
                </span>
            </div>

            <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.roomForms.pickTitle(name)}</h1>
                <p className="mt-2 muted">{t.roomForms.pickLead}</p>
                {importing && (
                    <p className="mt-2 text-sm text-lime/80">
                        <span className="font-semibold text-moss">{t.home.importing}</span> · {importing.title}
                    </p>
                )}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <div className="space-y-3 lg:sticky lg:top-20">
                    {startCustom ? (
                        <>
                            <CustomRoomPreview code={name} theme={previewCustom.theme} imageUrl={previewCustom.imageUrl} />
                            <PhonePreview theme={previewCustom.theme} imageUrl={previewCustom.imageUrl} />
                        </>
                    ) : (
                        <RoomPreview theme={theme} code={name} />
                    )}
                    <p className="text-xs text-lime/60">{t.roomForms.previewNote}</p>
                </div>

                {/* Phones and tablets: the custom card, a sideways-scrolling row of themes (limited
                    first), then the custom editor or the chosen theme's description. */}
                <div className="space-y-3 lg:hidden">
                    {customCard}
                    <p className="text-center text-xs text-lime/60">{ct.orPick}</p>
                    <div role="group" aria-label={t.roomForms.theme} className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
                        {[...limited, ...regular].map((o) => (
                            <PresetCard key={o.id} option={o} chosen={chosenPreset} layout="chip" onPick={pickPreset} />
                        ))}
                    </div>
                    {useCustom ? (
                        <div className="card p-4">{editor}</div>
                    ) : savedPick ? (
                        <div className="card px-4 py-3">
                            <p className="font-extrabold">{savedPick.name}</p>
                        </div>
                    ) : (
                        <div className="card space-y-0.5 px-4 py-3">
                            <div className="mb-2 empty:hidden">{variantSwitch}</div>
                            <p className="font-extrabold">{t.roomForms.themes[chosen.id]}</p>
                            <p className="text-sm text-lime/75">{t.roomForms.themeMoods[chosen.id]}</p>
                            {chosen.until && (
                                <p className="text-xs text-moss">
                                    {t.roomForms.limited} · {untilLabel(chosen.until)}
                                </p>
                            )}
                        </div>
                    )}
                    {error && <p className="field-error">{error}</p>}
                    {/* Held at the bottom of the screen while the themes scroll by. */}
                    <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-pine from-70% to-transparent px-4 pb-5 pt-3">
                        {createButton}
                    </div>
                </div>

                {/* Desktop: the theme cards (or the custom editor) beside the preview. */}
                <div className="card hidden space-y-4 p-5 lg:block">
                    {panel === 'custom' && useCustom ? (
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
                            <div>
                                <h2 className="flex items-center gap-2 text-xl font-extrabold">
                                    <Icon as={LuImagePlus} className="size-5 text-moss" />
                                    {ct.title}
                                </h2>
                                <p className="mt-1 text-sm text-lime/70">{ct.lead}</p>
                            </div>
                            {editor}
                        </>
                    ) : (
                        <>
                            {customCard}
                            <div className="flex items-center gap-2 text-xs text-lime/70">
                                <span className="h-px flex-1 bg-leaf/45" />
                                {ct.orPick}
                                <span className="h-px flex-1 bg-leaf/45" />
                            </div>
                            <PresetList themes={themes} chosen={chosenPreset} onPick={pickPreset} />
                        </>
                    )}
                    <div className="space-y-2 border-t border-leaf/45 pt-4">
                        {createButton}
                        {error && <p className="field-error text-center">{error}</p>}
                        <p className="text-center text-xs text-lime/70">{t.roomForms.chosenTheme(chosenName)}</p>
                    </div>
                </div>
            </div>
        </section>
    );
}
