'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n/client';
import type { Playback } from '@/lib/room-types';
import { loadYouTubeApi, YTState, type YTPlayer } from '@/lib/youtube-iframe';

type Props = {
    videoId: string | null;
    itemId: string | null;
    playback: Playback;
    /** Where the room's track is right now, in seconds (uses the server clock). */
    expectedPosition: () => number;
    /** Effective volume 0–100 (master × personal). */
    volume: number;
    onEnded: (itemId: string) => void;
    onDuration: (itemId: string, seconds: number) => void;
};

/**
 * Drift (seconds) tolerated while the room plays before seeking the local player. A player's own
 * clock runs a little off the wall clock and small stalls add up, so on a long track every player
 * slowly drifts; each seek cuts the sound while it buffers, so this is kept generous (a second or
 * so between listeners isn't noticeable).
 */
const DRIFT_TOLERANCE = 1.5;
/** While paused the player should sit right where the room paused. */
const PAUSED_TOLERANCE = 0.4;
/**
 * Drift is only measured once the player has played steadily this long (ms) since it loaded,
 * seeked or buffered: its time isn't meaningful while loading, and it lags right after those.
 */
const STEADY_MS = 2000;
/**
 * Wait between corrective seeks. It doubles (up to the max) whenever a seek doesn't bring the
 * player in line, so a slow connection can't fall into a seek → buffer → fall behind → seek loop
 * (heard as the sound cutting in and out), and goes back down once a seek lands.
 */
const SEEK_COOLDOWN_MS = 3000;
const SEEK_COOLDOWN_MAX_MS = 60_000;
/** Most a seek aims ahead of the room (seconds), to make up for the time spent buffering there. */
const MAX_SEEK_LEAD = 3;
/** Longest a freshly loaded track is left to start by itself before the sync loop steps in (ms). */
const LOAD_SETTLE_MAX_MS = 8000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * A YouTube player that follows the room's authoritative playback state.
 * Listeners never control it directly: controls are hidden, and a sync loop
 * nudges it (play / pause / seek) to match the server.
 */
export function SyncedPlayer(props: Props) {
    const { t } = useI18n();
    const host = useRef<HTMLDivElement>(null);
    const player = useRef<YTPlayer | null>(null);
    const [ready, setReady] = useState(false);
    const [blocked, setBlocked] = useState(false);
    const [errorFor, setErrorFor] = useState<string | null>(null);
    const latest = useRef(props);
    const loadedItem = useRef<string | null>(null);
    const lastSeek = useRef(0);
    /** When the player last started playing steadily (null while not playing). */
    const playingSince = useRef<number | null>(null);
    /** Current wait between corrective seeks (see SEEK_COOLDOWN_MS). */
    const cooldown = useRef(SEEK_COOLDOWN_MS);
    /** How far ahead seeks aim, learned from where the player ends up after each one (seconds). */
    const seekLead = useRef(0);
    /** A seek was made while playing and its result hasn't been checked yet. */
    const checkSeek = useRef(false);
    const stuckTicks = useRef(0);
    const reportedDuration = useRef<string | null>(null);
    /**
     * Set while a track just loaded is starting. Until the new video reports its own states, the
     * player still answers with the previous one's (its time near the old track's end, ENDED or
     * PLAYING), which the sync loop would read as being far off and "fix" with a seek, so the new
     * track restarted its buffering in its first seconds. The load already starts it at the room's
     * position, so no seeks until it plays (or cues), unless the room changes again (`seq`).
     * `own`: the new video's first state change has come.
     */
    const loading = useRef<{ seq: number; at: number; own: boolean } | null>(null);

    useEffect(() => {
        latest.current = props;
    });

    // Create the player once.
    useEffect(() => {
        let cancelled = false;
        const mount = document.createElement('div');
        host.current?.appendChild(mount);
        loadYouTubeApi().then((YT) => {
            if (cancelled) return;
            player.current = new YT.Player(mount, {
                width: '100%',
                height: '100%',
                playerVars: {
                    autoplay: 0,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                    iv_load_policy: 3,
                    modestbranding: 1,
                    playsinline: 1,
                    rel: 0,
                },
                events: {
                    onReady: () => setReady(true),
                    onStateChange: (e) => {
                        const p = latest.current;
                        const l = loading.current;
                        if (l) {
                            if (l.own && (e.data === YTState.PLAYING || e.data === YTState.CUED)) loading.current = null;
                            else if (e.data !== YTState.PLAYING && e.data !== YTState.ENDED) l.own = true;
                        }
                        playingSince.current = e.data === YTState.PLAYING ? Date.now() : null;
                        if (e.data === YTState.ENDED && loadedItem.current && p.playback.isPlaying) {
                            p.onEnded(loadedItem.current);
                        }
                        if (e.data === YTState.PLAYING) {
                            stuckTicks.current = 0;
                            setErrorFor(null);
                            setBlocked(false);
                            const d = e.target.getDuration();
                            const id = loadedItem.current;
                            if (id && d > 0 && reportedDuration.current !== id) {
                                reportedDuration.current = id;
                                p.onDuration(id, d);
                            }
                        }
                    },
                    // 2: bad id, 5: HTML5 error, 100: removed, 101/150: embedding disabled.
                    onError: () => setErrorFor(loadedItem.current),
                },
            });
        });
        return () => {
            cancelled = true;
            player.current?.destroy();
            player.current = null;
            mount.remove();
        };
    }, []);

    // Load the current track when it changes.
    useEffect(() => {
        const p = player.current;
        if (!ready || !p) return;
        if (!props.videoId || !props.itemId) {
            loadedItem.current = null;
            loading.current = null;
            p.stopVideo();
            return;
        }
        if (loadedItem.current === props.itemId) return;
        loadedItem.current = props.itemId;
        loading.current = { seq: latest.current.playback.seq, at: Date.now(), own: false };
        lastSeek.current = Date.now();
        cooldown.current = SEEK_COOLDOWN_MS;
        checkSeek.current = false;
        const start = latest.current.expectedPosition();
        if (latest.current.playback.isPlaying) p.loadVideoById({ videoId: props.videoId, startSeconds: start });
        else p.cueVideoById({ videoId: props.videoId, startSeconds: start });
    }, [ready, props.videoId, props.itemId]);

    // Volume.
    useEffect(() => {
        const p = player.current;
        if (!ready || !p) return;
        p.setVolume(props.volume);
        if (props.volume === 0) p.mute();
        else p.unMute();
    }, [ready, props.volume]);

    // Sync loop: runs on every playback change and once a second.
    useEffect(() => {
        if (!ready) return;
        const sync = (force: boolean) => {
            const p = player.current;
            const { playback, expectedPosition } = latest.current;
            if (!p || !loadedItem.current || loadedItem.current !== playback.itemId) return;
            const state = p.getPlayerState();
            const expected = expectedPosition();
            const drift = p.getCurrentTime() - expected;
            const now = Date.now();
            // A track still starting is left alone (see `loading`), unless the room changed since.
            const l = loading.current;
            if (l && (now - l.at > LOAD_SETTLE_MAX_MS || playback.seq !== l.seq)) loading.current = null;
            const settling = loading.current !== null;

            if (playback.isPlaying) {
                const duration = p.getDuration();
                if (state === YTState.ENDED && (!duration || expected >= duration - 1)) return;
                const steady =
                    state === YTState.PLAYING && playingSince.current !== null && now - playingSince.current >= STEADY_MS;
                // Where the last seek landed: aim further ahead next time if it fell behind (or less
                // far if it overshot), and back off while seeks keep missing.
                if (steady && checkSeek.current) {
                    checkSeek.current = false;
                    seekLead.current = clamp(seekLead.current - drift, 0, MAX_SEEK_LEAD);
                    cooldown.current =
                        Math.abs(drift) > DRIFT_TOLERANCE
                            ? Math.min(cooldown.current * 2, SEEK_COOLDOWN_MAX_MS)
                            : SEEK_COOLDOWN_MS;
                }
                // A room change (force: someone seeked, played, …) is followed right away; otherwise
                // only steady playback is corrected, and not before the cooldown is over.
                const canCorrect = !settling && (force || (steady && now - lastSeek.current > cooldown.current));
                if (Math.abs(drift) > DRIFT_TOLERANCE && canCorrect) {
                    p.seekTo(Math.max(0, expected + seekLead.current), true);
                    lastSeek.current = now;
                    // The player may not report a state change for a seek inside what it has buffered.
                    if (playingSince.current !== null) playingSince.current = now;
                    checkSeek.current = true;
                }
                if (state !== YTState.PLAYING && state !== YTState.BUFFERING) {
                    p.playVideo();
                    // If play keeps failing, the browser is blocking autoplay: ask for a tap.
                    if (++stuckTicks.current >= 3) setBlocked(true);
                }
            } else {
                stuckTicks.current = 0;
                checkSeek.current = false;
                if (state === YTState.PLAYING || state === YTState.BUFFERING) p.pauseVideo();
                if (!settling && Math.abs(drift) > PAUSED_TOLERANCE && (force || now - lastSeek.current > SEEK_COOLDOWN_MS)) {
                    p.seekTo(playback.position, true);
                    lastSeek.current = now;
                }
            }
        };
        sync(true);
        const t = setInterval(() => sync(false), 1000);
        return () => clearInterval(t);
    }, [ready, props.playback.seq, props.itemId]);

    function resume() {
        const p = player.current;
        if (!p) return;
        p.seekTo(latest.current.expectedPosition(), true);
        p.playVideo();
        setBlocked(false);
        stuckTicks.current = 0;
    }

    return (
        // At least 200x200px (YouTube's minimum player size): on narrow phones 16:9 would be shorter.
        <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-xl bg-black">
            {/* The iframe is display-only; the room controls playback. */}
            <div ref={host} className="pointer-events-none absolute inset-0 [&>iframe]:size-full" />
            {!props.videoId && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-pine/90 p-6 text-center">
                    <p className="text-lg font-semibold">{t.player.nothingPlaying}</p>
                    <p className="text-sm muted">{t.player.nothingPlayingHint}</p>
                </div>
            )}
            {errorFor && errorFor === props.itemId && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-pine/90 p-6 text-center">
                    <p className="font-semibold">{t.player.cantPlay}</p>
                    <p className="text-sm muted">{t.player.cantPlayHint}</p>
                </div>
            )}
            {blocked && props.videoId && !errorFor && (
                <button
                    onClick={resume}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-pine/80 text-center">
                    <span className="btn-primary">{t.player.tapToListen}</span>
                    <span className="text-xs muted">{t.player.autoplayPaused}</span>
                </button>
            )}
        </div>
    );
}
