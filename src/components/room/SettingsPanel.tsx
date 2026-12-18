'use client';

import type { ReactNode } from 'react';
import { LuLock, LuLockOpen } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { useI18n } from '@/i18n/client';
import { customPalette, type CustomTheme } from '@/lib/custom-theme';
import { THEME_PALETTES, type RoomTheme } from '@/lib/room-themes';
import type { AckResult } from '@/lib/room-types';

/** One titled block of the settings tab. */
function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lime/60">{title}</h3>
            {children}
        </section>
    );
}

const box = 'flex flex-wrap items-center gap-3 rounded-xl border border-leaf/40 bg-pine/40 p-3';

/**
 * The room's settings tab: whether newcomers may join, the room's theme, then the people in the
 * room (`members`). The admin changes the first two here; everyone else sees how they are set.
 */
export function SettingsPanel({
    isAdmin,
    locked,
    setLocked,
    preset,
    custom,
    onEditTheme,
    memberCount,
    members,
}: {
    isAdmin: boolean;
    locked: boolean;
    /** Admin only: closes the room to newcomers, or opens it again. */
    setLocked: (locked: boolean) => Promise<AckResult>;
    /** The room's ready-made theme (shown while it has no custom one). */
    preset: RoomTheme;
    /** The room's own theme, if it has one. */
    custom: { theme: CustomTheme; imageUrl: string | null } | null;
    /** Admin only: opens the theme picker. */
    onEditTheme: () => void;
    memberCount: number;
    /** The member list (MembersPanel). */
    members: ReactNode;
}) {
    const { t } = useI18n();
    const p = custom ? customPalette(custom.theme) : THEME_PALETTES[preset];
    const themeName = custom ? t.customTheme.name : t.roomForms.themes[preset];

    return (
        <div className="space-y-5">
            <Section title={t.access.title}>
                <div className={box}>
                    <Icon as={locked ? LuLock : LuLockOpen} className={`size-5 shrink-0 ${locked ? 'text-moss' : 'text-lime/50'}`} />
                    <p className="min-w-0 flex-1 text-xs text-lime/75">{locked ? t.access.closed : t.access.open}</p>
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => setLocked(!locked)}
                            aria-pressed={locked}
                            className={`${locked ? 'btn-secondary' : 'btn-primary'} shrink-0 px-3 py-1.5 text-xs`}>
                            {locked ? t.access.reopen : t.access.close}
                        </button>
                    )}
                </div>
            </Section>

            <Section title={t.customTheme.roomButton}>
                <div className={box}>
                    <span
                        aria-hidden
                        className="size-10 shrink-0 rounded-lg bg-cover bg-center ring-1 ring-white/20"
                        style={
                            custom?.imageUrl
                                ? { backgroundImage: `url("${custom.imageUrl}")` }
                                : { background: `conic-gradient(${p.pine} 0 25%, ${p.fern} 0 50%, ${p.leaf} 0 75%, ${p.moss} 0)` }
                        }
                    />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{themeName}</p>
                        <p className="text-xs text-lime/55">{isAdmin ? t.room.settings.themeHint : t.room.settings.themeAdminOnly}</p>
                    </div>
                    {isAdmin && (
                        <button type="button" onClick={onEditTheme} className="btn-secondary shrink-0 px-3 py-1.5 text-xs">
                            {t.room.settings.themeChange}
                        </button>
                    )}
                </div>
            </Section>

            <Section title={t.room.tabs.people(memberCount)}>{members}</Section>
        </div>
    );
}
