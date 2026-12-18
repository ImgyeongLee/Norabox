'use client';

import Link from '@/components/AppLink';
import { LuChevronRight, LuLock } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { useI18n } from '@/i18n/client';
import { SAMPLE_WALLPAPER } from '@/lib/custom-theme';
import { formatKst } from '@/lib/format';
import type { ThemeOption } from '@/lib/limited-themes';
import { THEME_PALETTES, THEME_VARIANT_OF, type RoomTheme } from '@/lib/room-themes';

// The theme picker's parts, shared by the room-making step (ThemeStep) and the room's theme
// dialog (RoomThemeDialog): the ready-made themes' cards, the switch between a theme's variants,
// and the "Customize my room theme" card.

/** Who may make a custom theme: members with a confirmed email. */
export type CustomAccess = 'ok' | 'guest' | 'unverified';

/** The card a theme belongs to: its own, or the one it is a variant of. */
export const familyOf = (id: RoomTheme) => THEME_VARIANT_OF[id] ?? id;

/** The themes split for the picker: one card per family, regular ones and limited ones apart. */
export function splitThemes(themes: ThemeOption[]) {
    const cards = themes.filter((o) => !THEME_VARIANT_OF[o.id]);
    return { regular: cards.filter((o) => !o.until), limited: cards.filter((o) => o.until) };
}

export function useUntilLabel() {
    const { t, locale } = useI18n();
    return (until: string | null) => (until ? t.roomForms.until(formatKst(new Date(until), locale)) : null);
}

/**
 * One ready-made theme's card: a row (name, mood, end date) or a small chip (phones). `chosen` is
 * the picked theme, or null while something else (the custom theme) is picked.
 */
export function PresetCard({
    option,
    chosen,
    layout,
    onPick,
}: {
    option: ThemeOption;
    chosen: RoomTheme | null;
    layout: 'row' | 'chip';
    onPick: (id: RoomTheme) => void;
}) {
    const { t } = useI18n();
    const untilLabel = useUntilLabel();
    const selected = chosen !== null && familyOf(chosen) === option.id;
    // The chosen variant shows on its family's card.
    const shown = selected ? chosen : option.id;
    const p = THEME_PALETTES[shown];
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={() => !selected && onPick(option.id)}
            className={`relative flex rounded-xl border text-left transition hover:bg-moss/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                selected ? 'border-2 border-moss bg-moss/15' : 'border-leaf/60 bg-pine/35'
            } ${
                layout === 'chip'
                    ? 'min-h-22 w-26 shrink-0 snap-start flex-col items-center justify-center gap-1.5 px-1.5 py-2 text-center'
                    : 'min-h-16 w-full items-center gap-2.5 px-3 py-2.5'
            }`}>
            {layout === 'chip' && option.until && (
                <span className="absolute right-1.5 top-1.5 rounded-full bg-moss px-1.5 text-[9px] font-extrabold text-pine">
                    {t.roomForms.limitedShort}
                </span>
            )}
            <span
                aria-hidden
                className="size-8 shrink-0 rounded-full ring-1 ring-white/15"
                style={{ background: `conic-gradient(${p.pine} 0 25%, ${p.fern} 0 50%, ${p.leaf} 0 75%, ${p.moss} 0)` }}
            />
            {layout === 'chip' ? (
                <span className="text-[13px] font-bold leading-tight">{t.roomForms.themes[shown]}</span>
            ) : (
                <span className="min-w-0">
                    <span className="block text-sm font-bold">{t.roomForms.themes[shown]}</span>
                    <span className="block truncate text-xs text-lime/70">{t.roomForms.themeMoods[shown]}</span>
                    {option.until && <span className="mt-0.5 block text-[11px] text-moss">{untilLabel(option.until)}</span>}
                </span>
            )}
        </button>
    );
}

/** A switch between the chosen theme's variants (Black & white / White & black); nothing without any. */
export function VariantSwitch({
    themes,
    chosen,
    onPick,
}: {
    themes: ThemeOption[];
    chosen: RoomTheme | null;
    onPick: (id: RoomTheme) => void;
}) {
    const { t } = useI18n();
    if (chosen === null) return null;
    const variants = themes.filter((o) => familyOf(o.id) === familyOf(chosen));
    if (variants.length < 2) return null;
    return (
        <div role="radiogroup" aria-label={t.roomForms.variant} className="inline-flex rounded-xl border border-leaf/60 bg-pine/40 p-1">
            {variants.map((o) => {
                const on = o.id === chosen;
                return (
                    <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onPick(o.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                            on ? 'bg-moss text-pine' : 'text-lime/75 hover:bg-fern/60'
                        }`}>
                        <span aria-hidden className="size-3 rounded-full ring-1 ring-white/25" style={{ background: THEME_PALETTES[o.id].pine }} />
                        {t.roomForms.themes[o.id]}
                    </button>
                );
            })}
        </div>
    );
}

/**
 * The ready-made themes as two-column rows: the regular ones, the variant switch, then the
 * limited-time ones with their end dates.
 */
export function PresetList({
    themes,
    chosen,
    onPick,
}: {
    themes: ThemeOption[];
    chosen: RoomTheme | null;
    onPick: (id: RoomTheme) => void;
}) {
    const { t } = useI18n();
    const { regular, limited } = splitThemes(themes);
    return (
        <>
            <div role="group" aria-label={t.roomForms.theme} className="grid grid-cols-2 gap-2">
                {regular.map((o) => (
                    <PresetCard key={o.id} option={o} chosen={chosen} layout="row" onPick={onPick} />
                ))}
            </div>
            <VariantSwitch themes={themes} chosen={chosen} onPick={onPick} />
            {limited.length > 0 && (
                <>
                    <div className="flex items-center gap-2 border-t border-leaf/45 pt-3">
                        <span className="rounded-full bg-moss px-2 py-0.5 text-[11px] font-extrabold text-pine">
                            {t.roomForms.limited}
                        </span>
                        <span className="text-xs text-lime/70">{t.roomForms.limitedHint}</span>
                    </div>
                    <div role="group" aria-label={t.roomForms.limited} className="grid grid-cols-2 gap-2">
                        {limited.map((o) => (
                            <PresetCard key={o.id} option={o} chosen={chosen} layout="row" onPick={onPick} />
                        ))}
                    </div>
                </>
            )}
        </>
    );
}

/**
 * "Customize my room theme": opens the editor (`onOpen`), or, for guests and members who haven't
 * confirmed their email, says how to unlock it.
 */
export function CustomThemeCard({
    access,
    active,
    imageUrl,
    onOpen,
}: {
    access: CustomAccess;
    /** Whether the custom theme is the one picked. */
    active: boolean;
    /** The wallpaper for the thumbnail; the sample one without. */
    imageUrl: string | null;
    onOpen: () => void;
}) {
    const { t } = useI18n();
    const ct = t.customTheme;
    if (access !== 'ok') {
        return (
            <div className="flex min-h-19 w-full items-center gap-3 rounded-xl border-[1.5px] border-dashed border-leaf/60 bg-pine/30 px-3 py-2.5">
                <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-pine/60 text-lime/60">
                    <Icon as={LuLock} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-extrabold">{ct.cardTitle}</span>
                    <span className="block text-xs text-lime/75">{access === 'guest' ? ct.lockedGuest : ct.lockedUnverified}</span>
                </span>
                <Link
                    href={access === 'guest' ? '/login' : '/verify-email/pending'}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs">
                    {access === 'guest' ? ct.logIn : ct.verify}
                </Link>
            </div>
        );
    }
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onOpen}
            className={`flex min-h-19 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-moss/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                active ? 'border-2 border-moss bg-moss/15' : 'border-[1.5px] border-dashed border-moss/60 bg-moss/5'
            }`}>
            <span
                aria-hidden
                className="size-11 shrink-0 rounded-lg bg-cover bg-center ring-1 ring-white/20"
                style={{ backgroundImage: imageUrl ? `url("${imageUrl}")` : SAMPLE_WALLPAPER }}
            />
            <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold">{ct.cardTitle}</span>
                <span className="block text-xs text-lime/75">{ct.cardHint}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-moss">
                {active ? ct.edit : ct.make}
                <Icon as={LuChevronRight} className="size-3.5" />
            </span>
        </button>
    );
}
