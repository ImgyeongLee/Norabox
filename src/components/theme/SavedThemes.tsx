'use client';

import { useEffect, useState } from 'react';
import { LuBookmarkPlus } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import type { CustomDraft, WallpaperImage } from '@/components/theme/CustomThemeEditor';
import { useI18n } from '@/i18n/client';
import { getClientId } from '@/lib/client-identity';
import { customPalette, type SavedThemeView } from '@/lib/custom-theme';
import { MAX_THEME_NAME } from '@/lib/limits';

// The member's saved themes where a theme is picked (making a room, a room's theme dialog): a list
// to pick one from, and, under the custom theme editor, a button that saves the theme being edited.

/** The member's saved themes, newest first; null while loading. Not fetched while `enabled` is false. */
export function useSavedThemes(enabled: boolean) {
    const [themes, setThemes] = useState<SavedThemeView[] | null>(null);
    useEffect(() => {
        if (!enabled) return;
        let live = true;
        fetch('/api/me/themes', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : { themes: [] }))
            .then((data) => live && setThemes(data.themes ?? []))
            .catch(() => live && setThemes([]));
        return () => {
            live = false;
        };
    }, [enabled]);
    return [themes, setThemes] as const;
}

/** A saved theme's image for a room made with it: its wallpaper, copied for the room. */
export const savedImage = (theme: SavedThemeView): WallpaperImage | null =>
    theme.imageUrl ? { url: theme.imageUrl, from: `theme:${theme.id}` } : null;

/** "My themes" as small cards to pick from; nothing while there are none. */
export function SavedThemeList({
    themes,
    chosenId,
    onPick,
}: {
    themes: SavedThemeView[] | null;
    chosenId: string | null;
    onPick: (theme: SavedThemeView) => void;
}) {
    const { t } = useI18n();
    if (!themes?.length) return null;
    return (
        <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-extrabold">{t.myThemes.title}</h3>
                <span className="text-xs text-lime/60">{t.customTheme.savedPickHint}</span>
            </div>
            <div role="group" aria-label={t.myThemes.title} className="grid grid-cols-2 gap-2">
                {themes.map((theme) => {
                    const p = customPalette(theme.theme);
                    const on = theme.id === chosenId;
                    return (
                        <button
                            key={theme.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => !on && onPick(theme)}
                            className={`flex min-h-14 w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition hover:bg-moss/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                                on ? 'border-2 border-moss bg-moss/15' : 'border-leaf/60 bg-pine/35'
                            }`}>
                            <span
                                aria-hidden
                                className="relative h-9 w-14 shrink-0 overflow-hidden rounded-lg bg-cover bg-center ring-1 ring-white/15"
                                style={{ backgroundColor: p.pine, backgroundImage: theme.imageUrl ? `url("${theme.imageUrl}")` : undefined }}>
                                <span
                                    className="absolute bottom-1 left-1 h-3 w-6 rounded-sm"
                                    style={{ background: `color-mix(in srgb, ${p.fern} ${theme.theme.opacity}%, transparent)` }}
                                />
                                <span className="absolute bottom-1 right-1 size-2.5 rounded-full ring-1 ring-black/30" style={{ background: p.moss }} />
                            </span>
                            <span className="min-w-0 truncate text-sm font-bold">{theme.name}</span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

/**
 * Saves the theme being edited to "My themes": a button that opens a name field. The wallpaper is
 * the one picked in the editor, a saved theme's, or the room's (`roomCode`), copied for the theme.
 */
export function SaveToMyThemes({
    draft,
    roomCode,
    onSaved,
    startNaming = false,
    onCancel,
}: {
    draft: CustomDraft;
    roomCode?: string;
    onSaved?: (theme: SavedThemeView) => void;
    /** Opens on the name field (the full-screen editor's toolbar has the button). */
    startNaming?: boolean;
    /** The name field's cancel, when the caller holds the button. */
    onCancel?: () => void;
}) {
    const { t, tError } = useI18n();
    const ct = t.customTheme;
    const [naming, setNaming] = useState(startNaming);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    async function save() {
        const n = name.trim();
        if (!n) return setMessage({ text: tError('themeNameRequired'), error: true });
        setBusy(true);
        setMessage(null);
        const form = new FormData();
        form.set('name', n);
        form.set('custom', JSON.stringify(draft.theme));
        form.set('clientId', getClientId());
        const img = draft.image;
        if (img?.picked) form.set('image', img.picked.blob, 'wallpaper');
        else if (img?.from) form.set('imageFrom', img.from);
        else if (img && roomCode) form.set('imageFrom', `room:${roomCode}`);
        try {
            const res = await fetch('/api/me/themes', { method: 'POST', body: form });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error ?? 'generic');
            onSaved?.(data.theme as SavedThemeView);
            setNaming(false);
            setName('');
            setMessage({ text: ct.savedToLibrary(n), error: false });
        } catch (e) {
            setMessage({ text: tError(e instanceof Error ? e.message : 'generic'), error: true });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-2 rounded-xl border border-leaf/50 bg-pine/30 p-3">
            {naming ? (
                <div className="flex gap-1.5">
                    <input
                        className="input py-2 text-sm"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            // Inside the room-making page: never submit anything else.
                            e.preventDefault();
                            if (!busy) save();
                        }}
                        maxLength={MAX_THEME_NAME}
                        placeholder={ct.saveNamePlaceholder}
                        aria-label={ct.saveName}
                        autoFocus
                    />
                    <button type="button" onClick={save} disabled={busy} className="btn-primary shrink-0 px-3 py-2 text-sm">
                        {busy ? '…' : ct.saveConfirm}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setNaming(false);
                            onCancel?.();
                        }}
                        disabled={busy}
                        className="btn-ghost shrink-0 px-2.5 py-2 text-sm">
                        {ct.cancel}
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => {
                        setMessage(null);
                        setNaming(true);
                    }}
                    className="btn-secondary w-full py-2 text-sm">
                    <Icon as={LuBookmarkPlus} className="size-4" />
                    {ct.saveDraft}
                </button>
            )}
            {message && (
                <p role="status" className={`text-xs font-semibold ${message.error ? 'text-danger' : 'text-moss'}`}>
                    {message.text}
                </p>
            )}
        </div>
    );
}
