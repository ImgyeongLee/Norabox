'use client';

import { useEffect, useState } from 'react';
import { LuArrowLeft, LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu';
import { useConfirm } from '@/components/ConfirmDialog';
import { Icon } from '@/components/icons';
import { CustomRoomPreview } from '@/components/theme/CustomRoomPreview';
import { CustomThemeEditor, PhonePreview, type CustomDraft } from '@/components/theme/CustomThemeEditor';
import { useI18n } from '@/i18n/client';
import { customPalette, DEFAULT_CUSTOM_THEME, wallpaperStyle, type SavedThemeView } from '@/lib/custom-theme';
import { MAX_SAVED_THEMES, MAX_THEME_NAME } from '@/lib/limits';

/** What the page shows: the saved themes as cards, or the editor for a new theme or one of them. */
type View = { kind: 'list' } | { kind: 'edit'; theme: SavedThemeView | null };

/**
 * The "My themes" page: the member's saved themes as cards (edit, delete) and a button for a new
 * one. Making or editing a theme opens the editor in place of the cards: previews on the left; the
 * name, wallpaper, colors and opacity on the right.
 */
export function ThemeStudio({ uploadsAvailable }: { uploadsAvailable: boolean }) {
    const { t, tError } = useI18n();
    const mt = t.myThemes;
    const ct = t.customTheme;
    const confirm = useConfirm();
    const [themes, setThemes] = useState<SavedThemeView[] | null>(null);
    const [view, setView] = useState<View>({ kind: 'list' });
    const [draft, setDraft] = useState<CustomDraft>({ theme: DEFAULT_CUSTOM_THEME, image: null });
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    useEffect(() => {
        let live = true;
        fetch('/api/me/themes', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : { themes: [] }))
            .then((data) => live && setThemes(data.themes ?? []))
            .catch(() => live && setThemes([]));
        return () => {
            live = false;
        };
    }, []);

    // A picked image's preview URL is freed once it is replaced or the page closes.
    const picked = draft.image?.picked;
    useEffect(() => () => picked && URL.revokeObjectURL(picked.url), [picked]);

    const full = (themes?.length ?? 0) >= MAX_SAVED_THEMES;

    function open(theme: SavedThemeView | null) {
        setMessage(null);
        setName(theme?.name ?? '');
        setDraft(
            theme
                ? { theme: theme.theme, image: theme.imageUrl ? { url: theme.imageUrl, from: `theme:${theme.id}` } : null }
                : { theme: DEFAULT_CUSTOM_THEME, image: null },
        );
        setView({ kind: 'edit', theme });
        window.scrollTo({ top: 0 });
    }

    function backToList(next: { text: string; error: boolean } | null = null) {
        setView({ kind: 'list' });
        setMessage(next);
    }

    async function save() {
        if (view.kind !== 'edit') return;
        const n = name.trim();
        if (!n) return setMessage({ text: tError('themeNameRequired'), error: true });
        setBusy(true);
        setMessage(null);
        const editing = view.theme;
        const form = new FormData();
        form.set('name', n);
        form.set('custom', JSON.stringify(draft.theme));
        if (draft.image?.picked) form.set('image', draft.image.picked.blob, 'wallpaper');
        else if (editing?.imageUrl && !draft.image) form.set('clearImage', '1');
        try {
            const res = await fetch(editing ? `/api/me/themes/${editing.id}` : '/api/me/themes', {
                method: editing ? 'PATCH' : 'POST',
                body: form,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error ?? 'generic');
            const saved = data.theme as SavedThemeView;
            setThemes((list) =>
                editing ? (list ?? []).map((x) => (x.id === saved.id ? saved : x)) : [saved, ...(list ?? [])],
            );
            backToList({ text: mt.saved(n), error: false });
        } catch (e) {
            setMessage({ text: tError(e instanceof Error ? e.message : 'generic'), error: true });
        } finally {
            setBusy(false);
        }
    }

    async function remove(theme: SavedThemeView) {
        const ok = await confirm({
            title: ct.deleteTitle(theme.name),
            body: ct.deleteBody,
            confirmLabel: ct.deleteConfirm,
            danger: true,
        });
        if (!ok) return;
        setMessage(null);
        try {
            const res = await fetch(`/api/me/themes/${theme.id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'generic');
            setThemes((list) => (list ?? []).filter((x) => x.id !== theme.id));
            setMessage({ text: mt.deleted(theme.name), error: false });
        } catch (e) {
            setMessage({ text: tError(e instanceof Error ? e.message : 'generic'), error: true });
        }
    }

    const status = message && (
        <p role="status" className={`text-sm font-semibold ${message.error ? 'text-danger' : 'text-moss'}`}>
            {message.text}
        </p>
    );

    if (view.kind === 'edit') {
        const imageUrl = draft.image?.url ?? null;
        return (
            <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={() => backToList()} disabled={busy} className="btn-ghost -ml-3 px-3">
                        <Icon as={LuArrowLeft} className="size-4" />
                        {mt.back}
                    </button>
                    <h2 className="text-xl font-extrabold">{view.theme ? mt.editTitle : mt.newTitle}</h2>
                </div>
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <div className="space-y-3 lg:sticky lg:top-20">
                        <CustomRoomPreview code={name.trim() || 'NORABOX'} theme={draft.theme} imageUrl={imageUrl} />
                        <PhonePreview theme={draft.theme} imageUrl={imageUrl} />
                    </div>
                    <div className="card space-y-4 p-5">
                        <label className="block space-y-1.5">
                            <span className="text-sm font-extrabold">{ct.saveName}</span>
                            <input
                                className="input"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={MAX_THEME_NAME}
                                placeholder={ct.saveNamePlaceholder}
                            />
                        </label>
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => setDraft({ theme: DEFAULT_CUSTOM_THEME, image: draft.image })}
                                className="btn-ghost px-3">
                                {ct.reset}
                            </button>
                        </div>
                        <CustomThemeEditor draft={draft} onChange={setDraft} uploadsAvailable={uploadsAvailable} />
                        <div className="space-y-2 border-t border-leaf/45 pt-4">
                            {status}
                            <div className="flex gap-2">
                                <button type="button" onClick={() => backToList()} disabled={busy} className="btn-ghost flex-1">
                                    {ct.cancel}
                                </button>
                                <button type="button" onClick={save} disabled={busy} className="btn-primary flex-[2]">
                                    {busy ? ct.saving : ct.save}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
                {themes && <span className="font-mono text-sm text-lime/70">{ct.libraryCount(themes.length, MAX_SAVED_THEMES)}</span>}
                <button
                    type="button"
                    onClick={() => (full ? setMessage({ text: ct.libraryFull(MAX_SAVED_THEMES), error: true }) : open(null))}
                    aria-disabled={full}
                    className={`btn-primary ml-auto ${full ? 'opacity-50' : ''}`}>
                    <Icon as={LuPlus} />
                    {mt.create}
                </button>
            </div>
            {status}

            {themes === null ? (
                <p className="muted">…</p>
            ) : themes.length === 0 ? (
                <div className="card p-10 text-center">
                    <p className="text-lg font-semibold">{mt.empty}</p>
                    <button type="button" onClick={() => open(null)} className="btn-primary mt-4">
                        <Icon as={LuPlus} />
                        {mt.create}
                    </button>
                </div>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {themes.map((theme) => (
                        <ThemeCard key={theme.id} theme={theme} onEdit={() => open(theme)} onDelete={() => remove(theme)} />
                    ))}
                </ul>
            )}
        </div>
    );
}

/** A saved theme as a card: a small picture of a room in it, its name, and edit and delete. */
function ThemeCard({ theme, onEdit, onDelete }: { theme: SavedThemeView; onEdit: () => void; onDelete: () => void }) {
    const { t } = useI18n();
    const mt = t.myThemes;
    const p = customPalette(theme.theme);
    const panel = `color-mix(in srgb, ${p.fern} ${theme.theme.opacity}%, transparent)`;
    return (
        <li className="card overflow-hidden p-0">
            <button
                type="button"
                onClick={onEdit}
                aria-label={`${mt.edit}: ${theme.name}`}
                className="relative block aspect-[16/10] w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime/70"
                style={{ backgroundColor: p.pine }}>
                {/* The wallpaper with its adjustments; the thumbnail is small, so its blur is too. */}
                {theme.imageUrl && (
                    <span
                        aria-hidden
                        className="room-wallpaper room-wallpaper-contained"
                        style={wallpaperStyle(theme.imageUrl, theme.theme.wallpaper, 0.25)}
                    />
                )}
                {/* The player and the side panel in the theme's card color and opacity. */}
                <span aria-hidden className="absolute left-[6%] top-[12%] z-10 h-[76%] w-[56%] rounded-lg" style={{ background: panel }}>
                    <span className="absolute inset-x-[8%] top-[10%] h-[48%] rounded-md bg-black/45" />
                    <span className="absolute inset-x-[8%] bottom-[18%] h-1 rounded-full" style={{ background: p.moss }} />
                </span>
                <span aria-hidden className="absolute right-[6%] top-[12%] z-10 h-[76%] w-[28%] rounded-lg" style={{ background: panel }}>
                    {[0, 1, 2].map((i) => (
                        <span
                            key={i}
                            className="absolute inset-x-[12%] h-[12%] rounded"
                            style={{ top: `${12 + i * 20}%`, background: i === 0 ? p.moss : p.lime, opacity: i === 0 ? 0.55 : 0.18 }}
                        />
                    ))}
                </span>
                {!theme.imageUrl && (
                    <span className="absolute bottom-2 left-2 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">
                        {mt.noImage}
                    </span>
                )}
            </button>
            <div className="flex items-center gap-2 p-3">
                <span aria-hidden className="flex shrink-0 -space-x-1">
                    {[p.fern, p.moss, p.lime].map((c, i) => (
                        <span key={i} className="size-3.5 rounded-full ring-1 ring-black/25" style={{ background: c }} />
                    ))}
                </span>
                <p className="min-w-0 flex-1 truncate font-semibold">{theme.name}</p>
                <button type="button" onClick={onEdit} className="btn-secondary px-2.5 py-1.5 text-xs">
                    <Icon as={LuPencil} className="size-3.5" />
                    {mt.edit}
                </button>
                <button
                    type="button"
                    onClick={onDelete}
                    aria-label={t.customTheme.libraryDelete(theme.name)}
                    title={mt.delete}
                    className="icon-btn size-8 text-lime/70 hover:text-danger">
                    <Icon as={LuTrash2} className="size-4" />
                </button>
            </div>
        </li>
    );
}
