'use client';

import { useState } from 'react';
import { RoomPreview } from '@/components/home/RoomPreview';
import { useI18n } from '@/i18n/client';
import type { CustomTheme } from '@/lib/custom-theme';

/**
 * The editor's room preview of a custom theme, with a switch between the room as it opens (side
 * panel out) and with the side panel folded away (the player alone, placed and sized by the
 * theme). Changing those folded settings switches to the folded view, so the change shows.
 */
export function CustomRoomPreview({ code, theme, imageUrl }: { code: string; theme: CustomTheme; imageUrl: string | null }) {
    const { t } = useI18n();
    const ct = t.customTheme;
    const [folded, setFolded] = useState(false);
    // The folded settings last seen: when they change, show them.
    const [seen, setSeen] = useState(theme.folded);
    if (seen.position !== theme.folded.position || seen.size !== theme.folded.size) {
        setSeen(theme.folded);
        setFolded(true);
    }
    return (
        <div className="space-y-2">
            <div role="radiogroup" aria-label={ct.foldedTitle} className="inline-flex rounded-xl border border-leaf/60 bg-pine/40 p-1">
                {[false, true].map((f) => (
                    <button
                        key={String(f)}
                        type="button"
                        role="radio"
                        aria-checked={folded === f}
                        onClick={() => setFolded(f)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                            folded === f ? 'bg-moss text-pine' : 'text-lime/75 hover:bg-fern/60'
                        }`}>
                        {f ? ct.previewFolded : ct.previewOpen}
                    </button>
                ))}
            </div>
            <RoomPreview theme="default" code={code} custom={{ theme, imageUrl }} folded={folded} />
        </div>
    );
}
