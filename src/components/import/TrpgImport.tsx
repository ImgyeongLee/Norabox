'use client';

/* eslint-disable @next/next/no-img-element -- YouTube thumbnail */
import Link from '@/components/AppLink';
import { useEffect, useRef, useState } from 'react';
import { LuLock, LuMusic, LuX } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { CreateRoomForm } from '@/components/home/RoomForms';
import { ThemeStep, type CustomAccess } from '@/components/home/ThemeStep';
import { useI18n } from '@/i18n/client';
import { formatDuration } from '@/lib/format';
import type { ThemeOption } from '@/lib/limited-themes';
import {
    clearTrpgImport,
    decodeTrpgImport,
    loadTrpgImport,
    storeTrpgImport,
    TRPG_IMPORT_PATH,
    type ImportedSong,
} from '@/lib/trpg-import';
import type { Video } from '@/lib/validation';

type Phase = { kind: 'loading' } | { kind: 'invalid' } | { kind: 'ready'; songs: ImportedSong[] };

/**
 * The songs in the link TRPG Pasta opened (its `#` part), else the ones kept in this tab from
 * before logging in. The fragment comes off the address bar at once, so it isn't left in history.
 */
async function readImport(): Promise<ImportedSong[] | null> {
    const hash = window.location.hash;
    if (hash) {
        window.history.replaceState(window.history.state, '', window.location.pathname);
        const songs = await decodeTrpgImport(hash);
        if (songs) {
            storeTrpgImport(songs);
            return songs;
        }
    }
    return loadTrpgImport();
}

/**
 * The TRPG Pasta import page: the BGM a GM sent from the app, in scenario order with their memos,
 * then the usual room creation (name, then theme) with those songs. Members only; guests see the
 * songs and are asked to log in, and come back to the same songs (kept in sessionStorage).
 */
export function TrpgImport({
    member,
    themes,
    customAccess,
    uploadsAvailable,
}: {
    member: boolean;
    themes: ThemeOption[];
    customAccess: CustomAccess;
    uploadsAvailable: boolean;
}) {
    const { t } = useI18n();
    const it = t.trpgImport;
    const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
    /** The songs' videos once looked up (missing ones can't be played); null until then. */
    const [videos, setVideos] = useState<Map<string, Video> | null>(null);
    const [themeStepFor, setThemeStepFor] = useState<string | null>(null);
    const [returned, setReturned] = useState<{ name: string; error: string | null }>({ name: '', error: null });
    // Read once, even when development mode runs the effect twice.
    const reading = useRef<Promise<ImportedSong[] | null> | null>(null);
    /** Videos are looked up once: removing songs later only shrinks the list. */
    const lookedUp = useRef(false);

    useEffect(() => {
        let live = true;
        reading.current ??= readImport();
        reading.current.then((songs) => {
            if (live) setPhase(songs ? { kind: 'ready', songs } : { kind: 'invalid' });
        });
        return () => {
            live = false;
        };
    }, []);

    const songs = phase.kind === 'ready' ? phase.songs : null;
    const ids = songs ? [...new Set(songs.map((s) => s.videoId))].join(',') : '';
    useEffect(() => {
        if (!ids || lookedUp.current) return;
        lookedUp.current = true;
        fetch(`/api/youtube/videos?ids=${ids}`)
            .then((res) => (res.ok ? (res.json() as Promise<{ videos: Video[] }>) : null))
            .then((data) => {
                if (data) setVideos(new Map(data.videos.map((v) => [v.videoId, v])));
            })
            .catch(() => {
                // Titles stay unknown; creating the room looks the songs up again anyway.
            });
    }, [ids]);

    function remove(index: number) {
        if (!songs) return;
        const next = songs.filter((_, i) => i !== index);
        if (next.length) storeTrpgImport(next);
        else clearTrpgImport();
        setPhase({ kind: 'ready', songs: next });
    }

    /** What the room starts with: the songs, less any the lookup found unplayable. */
    const playable = songs?.filter((s) => !videos || videos.has(s.videoId)) ?? [];

    if (themeStepFor && songs) {
        return (
            <ThemeStep
                name={themeStepFor}
                themes={themes}
                trpgSongs={playable}
                customAccess={customAccess}
                uploadsAvailable={uploadsAvailable}
                onBack={(error) => {
                    setReturned({ name: themeStepFor, error: error ?? null });
                    setThemeStepFor(null);
                }}
            />
        );
    }

    if (phase.kind === 'loading') {
        return <p className="py-24 text-center muted">{it.loading}</p>;
    }

    if (phase.kind === 'invalid') {
        return (
            <section className="card mx-auto max-w-lg space-y-3 p-6 text-center sm:p-8">
                <h1 className="text-xl font-bold">{it.invalidTitle}</h1>
                <p className="muted">{it.invalidLead}</p>
                <Link href="/" className="btn-secondary inline-flex">
                    {t.common.backHome}
                </Link>
            </section>
        );
    }

    const list = songs ?? [];
    const loginNext = `?next=${encodeURIComponent(TRPG_IMPORT_PATH)}`;

    return (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <section aria-labelledby="trpg-import-title" className="card min-w-0 space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-moss/15 text-moss">
                        <Icon as={LuMusic} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-moss">{it.source}</p>
                        <h1 id="trpg-import-title" className="text-xl font-bold">
                            {it.title(list.length)}
                        </h1>
                    </div>
                    <span className="w-full text-xs text-lime/60 sm:w-auto">{it.order}</span>
                </div>

                {list.length > 0 ? (
                    <ol className="space-y-1.5">
                        {list.map((song, i) => {
                            const video = videos?.get(song.videoId);
                            const missing = videos !== null && !video;
                            return (
                                <li
                                    key={`${i}:${song.videoId}`}
                                    className={`flex items-center gap-3 rounded-xl border border-leaf/30 bg-pine/40 p-2 ${missing ? 'opacity-55' : ''}`}
                                >
                                    <span className="w-5 shrink-0 text-right font-mono text-xs text-lime/50">{i + 1}</span>
                                    <img
                                        src={video?.thumbnail ?? `https://i.ytimg.com/vi/${song.videoId}/mqdefault.jpg`}
                                        alt=""
                                        loading="lazy"
                                        className="aspect-video w-16 shrink-0 rounded-md bg-leaf/20 object-cover sm:w-20"
                                    />
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                        <p className="truncate text-sm font-semibold">
                                            {video?.title ?? (missing ? song.videoId : it.loading)}
                                        </p>
                                        <p className="truncate text-xs text-lime/60">
                                            {missing
                                                ? it.unavailable
                                                : video
                                                  ? `${video.channel} · ${formatDuration(video.durationSec)}`
                                                  : '\u00a0'}
                                        </p>
                                        {song.memo && (
                                            <p className="w-fit max-w-full truncate rounded-md bg-moss/10 px-2 py-0.5 text-xs text-lime/85">
                                                {song.memo}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-btn shrink-0"
                                        onClick={() => remove(i)}
                                        aria-label={it.remove(video?.title ?? song.videoId)}
                                        title={it.removeShort}
                                    >
                                        <Icon as={LuX} className="size-4" />
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className="rounded-xl border border-dashed border-leaf/50 p-5 text-center text-sm muted">{it.allRemoved}</p>
                )}

                <p className="flex gap-2 text-xs leading-relaxed text-lime/60">
                    <Icon as={LuLock} className="mt-0.5 size-3.5 shrink-0" />
                    {it.privacy}
                </p>
            </section>

            <section className="card min-w-0 space-y-4 p-5 sm:p-7">
                {member ? (
                    <>
                        <h2 className="text-xl font-bold">{it.createTitle}</h2>
                        {playable.length > 0 ? (
                            <CreateRoomForm
                                key={`${returned.name}:${returned.error ?? ''}`}
                                initialName={returned.name}
                                initialError={returned.error}
                                nextHint={it.nameHint}
                                onNext={(name) => {
                                    setThemeStepFor(name);
                                    window.scrollTo({ top: 0 });
                                }}
                            />
                        ) : (
                            // All removed is said by the list; this is for songs that can't be played.
                            list.length > 0 && <p className="field-error">{t.errors.importNoSongs}</p>
                        )}
                        <div className="flex justify-end">
                            <Link href="/" onClick={clearTrpgImport} className="btn-ghost px-2.5 py-1.5 text-xs">
                                {it.cancel}
                            </Link>
                        </div>
                    </>
                ) : (
                    <>
                        <h2 className="text-xl font-bold">{it.guestTitle}</h2>
                        <p className="text-sm leading-relaxed muted">{it.guestLead(playable.length)}</p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Link href={`/login${loginNext}`} className="btn-primary flex-1">
                                {it.login}
                            </Link>
                            <Link href={`/signup${loginNext}`} className="btn-secondary flex-1">
                                {it.signup}
                            </Link>
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
