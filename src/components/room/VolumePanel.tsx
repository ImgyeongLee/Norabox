'use client';

import { useEffect, useRef, useState } from 'react';
import { VolumeIcon } from '@/components/icons';
import { useI18n } from '@/i18n/client';

function Slider({
    label,
    value,
    onChange,
    disabled,
}: {
    label: string;
    value: number;
    onChange: (v: number) => void;
    disabled?: boolean;
}) {
    return (
        <input
            type="range"
            className="slider w-full"
            min={0}
            max={100}
            value={value}
            style={{ '--fill': `${value}%` } as React.CSSProperties}
            onChange={(e) => onChange(Number(e.target.value))}
            disabled={disabled}
            aria-label={label}
        />
    );
}

type Props = {
    personal: number;
    muted: boolean;
    onPersonal: (v: number) => void;
    onToggleMute: () => void;
    master: number;
    isAdmin: boolean;
    onMaster: (v: number) => void;
    /** One row (my volume, then the room's), the hints moved into tooltips: the folded room's card. */
    compact?: boolean;
};

export function VolumePanel({ personal, muted, onPersonal, onToggleMute, master, isAdmin, onMaster, compact = false }: Props) {
    const { t } = useI18n();
    // Keep the admin's slider responsive while throttling what we send to the server.
    const [localMaster, setLocalMaster] = useState(master);
    const dragging = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pending = useRef<number | null>(null);

    useEffect(() => {
        if (!dragging.current) setLocalMaster(master);
    }, [master]);

    function changeMaster(v: number) {
        setLocalMaster(v);
        dragging.current = true;
        pending.current = v;
        if (timer.current) return;
        timer.current = setTimeout(() => {
            timer.current = null;
            dragging.current = false;
            if (pending.current != null) onMaster(pending.current);
        }, 120);
    }

    const muteButton = (
        <button
            className="icon-btn size-8 shrink-0"
            onClick={onToggleMute}
            aria-label={muted ? t.volume.unmute : t.volume.mute}>
            <VolumeIcon muted={muted || personal === 0} />
        </button>
    );
    const roomValue = isAdmin ? localMaster : master;
    const roomHint = isAdmin ? t.volume.roomHintAdmin : t.volume.roomHint;

    if (compact) {
        return (
            <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
                <div className="flex min-w-0 items-center gap-2" title={t.volume.mineHint}>
                    {muteButton}
                    <span className="shrink-0 whitespace-nowrap text-xs font-medium">{t.volume.mine}</span>
                    <Slider label={t.volume.mine} value={muted ? 0 : personal} onChange={onPersonal} />
                    <span className="w-9 shrink-0 text-right font-mono text-xs text-lime/55">
                        {muted ? t.volume.muted : `${personal}%`}
                    </span>
                </div>
                <div className="flex h-8 min-w-0 items-center gap-2" title={roomHint}>
                    <span className="shrink-0 whitespace-nowrap text-xs font-medium">{t.volume.room}</span>
                    <Slider label={t.volume.roomLabel} value={roomValue} onChange={changeMaster} disabled={!isAdmin} />
                    <span className="w-9 shrink-0 text-right font-mono text-xs text-lime/55">{roomValue}%</span>
                </div>
            </div>
        );
    }

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">{t.volume.mine}</span>
                    <span className="font-mono text-xs text-lime/55">{muted ? t.volume.muted : `${personal}%`}</span>
                </div>
                <div className="flex items-center gap-2">
                    {muteButton}
                    <Slider label={t.volume.mine} value={muted ? 0 : personal} onChange={onPersonal} />
                </div>
                <p className="mt-1 text-xs text-lime/45">{t.volume.mineHint}</p>
            </div>
            <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">{t.volume.room}</span>
                    <span className="font-mono text-xs text-lime/55">{roomValue}%</span>
                </div>
                <div className="flex h-8 items-center">
                    <Slider
                        label={t.volume.roomLabel}
                        value={roomValue}
                        onChange={changeMaster}
                        disabled={!isAdmin}
                    />
                </div>
                <p className="mt-1 text-xs text-lime/45">{roomHint}</p>
            </div>
        </div>
    );
}
