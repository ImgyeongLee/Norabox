'use client';

/* eslint-disable @next/next/no-img-element -- wallpaper thumbnails are local blobs or R2 images */
import { useRef, useState } from 'react';
import { LuImagePlus, LuRotateCcw } from 'react-icons/lu';
import { Icon } from '@/components/icons';
import { Wallpaper as WallpaperLayer } from '@/components/theme/Wallpaper';
import { useI18n } from '@/i18n/client';
import { prepareBackground, type PreparedBackground } from '@/lib/background-image';
import { getClientId } from '@/lib/client-identity';
import {
    ACCENT_SWATCHES,
    BACKGROUND_MIN,
    BACKGROUND_RECOMMENDED,
    CARD_SWATCHES,
    checkBackgroundSize,
    customPalette,
    customThemeVars,
    DEFAULT_WALLPAPER,
    FOLDED_POSITIONS,
    GLASS_BLUR_RANGE,
    FOLDED_SIZES,
    MIN_CARD_OPACITY,
    readability,
    TEXT_SWATCHES,
    WALLPAPER_RANGES,
    type CustomTheme,
    type Wallpaper,
    type WallpaperSetting,
} from '@/lib/custom-theme';
import { paletteVars, type RoomTheme } from '@/lib/room-themes';

/**
 * The wallpaper being edited: one just picked here (`picked`), or one already stored, with where
 * it is (`from`: "room:<code>" or "theme:<id>", a saved theme) so the server can copy it.
 */
export type WallpaperImage = { url: string; picked?: PreparedBackground; from?: string };
export type CustomDraft = { theme: CustomTheme; image: WallpaperImage | null };

/**
 * The custom theme's controls: the wallpaper image (with its position and filters), the
 * components' colors, and their opacity. Used by the room's theme step and by the room's theme
 * dialog; the preview beside it is RoomPreview with `custom`.
 */
export function CustomThemeEditor({
    draft,
    onChange,
    uploadsAvailable,
}: {
    draft: CustomDraft;
    onChange: (draft: CustomDraft) => void;
    /** False while R2 isn't configured: colors only. */
    uploadsAvailable: boolean;
}) {
    const { t, tError } = useI18n();
    const ct = t.customTheme;
    const [preparing, setPreparing] = useState(false);
    const [imageError, setImageError] = useState<string | null>(null);
    const { theme, image } = draft;
    const setTheme = (patch: Partial<CustomTheme>) => onChange({ ...draft, theme: { ...theme, ...patch } });
    const setWallpaper = (patch: Partial<Wallpaper>) => setTheme({ wallpaper: { ...theme.wallpaper, ...patch } });

    function setImage(next: WallpaperImage | null) {
        // A picked image's preview URL is ours to free once it's replaced.
        if (image?.picked && image.picked.url !== next?.url) URL.revokeObjectURL(image.picked.url);
        onChange({ theme: { ...theme, wallpaper: next ? theme.wallpaper : DEFAULT_WALLPAPER }, image: next });
    }

    async function pick(file: File | undefined) {
        if (!file) return;
        setImageError(null);
        setPreparing(true);
        try {
            const picked = await prepareBackground(file);
            if (image?.picked) URL.revokeObjectURL(image.picked.url);
            // A new image starts from the middle, unadjusted.
            onChange({ theme: { ...theme, wallpaper: DEFAULT_WALLPAPER }, image: { url: picked.url, picked } });
        } catch (e) {
            setImageError(e instanceof Error ? e.message : 'imageInvalid');
        } finally {
            setPreparing(false);
        }
    }

    const fit = readability(theme);
    const picked = image?.picked;
    const check = picked ? checkBackgroundSize(picked.width, picked.height) : null;

    return (
        <div className="space-y-5">
            {/* 1. Wallpaper */}
            <section className="space-y-3">
                <SectionTitle n={1}>{ct.imageTitle}</SectionTitle>
                {!uploadsAvailable ? (
                    <p className="rounded-xl border border-leaf/50 bg-pine/40 px-3 py-2.5 text-sm text-lime/75">{ct.imageUnavailable}</p>
                ) : image ? (
                    <div className="flex items-center gap-3 rounded-xl border border-leaf/60 bg-pine/40 p-2.5">
                        <img src={image.url} alt="" className="aspect-video w-20 shrink-0 rounded-lg object-cover" />
                        <div className="min-w-0 flex-1 text-xs">
                            <p className="truncate text-sm font-semibold">{picked?.name ?? ct.imageCurrent}</p>
                            {picked && (
                                <p className="text-lime/70">
                                    {ct.imageInfo(picked.width, picked.height, (picked.bytes / 1048576).toFixed(1))}
                                </p>
                            )}
                            {check && (
                                <p className={`font-semibold ${check === 'good' ? 'text-moss' : 'text-danger'}`}>{ct.check[check]}</p>
                            )}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                            <FilePick onPick={pick} className="btn-ghost px-2.5 py-1.5 text-xs text-moss" disabled={preparing}>
                                {preparing ? ct.imagePreparing : ct.imageChange}
                            </FilePick>
                            <button type="button" onClick={() => setImage(null)} className="btn-ghost px-2.5 py-1.5 text-xs">
                                {ct.imageRemove}
                            </button>
                        </div>
                    </div>
                ) : (
                    <FilePick
                        onPick={pick}
                        disabled={preparing}
                        className="flex min-h-28 w-full flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-moss/60 bg-moss/5 p-4 text-center transition hover:bg-moss/10">
                        <Icon as={LuImagePlus} className="size-6 text-moss" />
                        <span className="text-sm font-bold">{preparing ? ct.imagePreparing : ct.imagePick}</span>
                        <span className="text-xs text-lime/70">{ct.imageTypes}</span>
                    </FilePick>
                )}
                {imageError && <p className="field-error">{tError(imageError)}</p>}

                {uploadsAvailable && (
                    <>
                        <div className="grid grid-cols-3 gap-1.5">
                            <SizeCard
                                label={ct.sizeRecommended}
                                size={`${BACKGROUND_RECOMMENDED.width}×${BACKGROUND_RECOMMENDED.height}`}
                                note={ct.sizeLandscape}
                                strong
                            />
                            <SizeCard label={ct.sizeSharper} size="2560×1440" note={ct.sizeBigScreens} />
                            <SizeCard label={ct.sizeMinimum} size={`${BACKGROUND_MIN.width}×${BACKGROUND_MIN.height}`} note={ct.sizeBlurry} />
                        </div>
                        <p className="text-xs leading-relaxed text-lime/70">{ct.imageTips}</p>
                    </>
                )}

                {image && <WallpaperAdjust imageUrl={image.url} wallpaper={theme.wallpaper} onChange={setWallpaper} />}
            </section>

            {/* 2. Colors */}
            <section className="space-y-3 border-t border-leaf/40 pt-4">
                <SectionTitle n={2}>{ct.colorsTitle}</SectionTitle>
                <ColorRow
                    label={ct.card}
                    hint={ct.cardColorHint}
                    swatches={CARD_SWATCHES}
                    value={theme.card}
                    onChange={(card) => card && setTheme({ card })}
                />
                <ColorRow
                    label={ct.accent}
                    hint={ct.accentHint}
                    swatches={ACCENT_SWATCHES}
                    value={theme.accent}
                    onChange={(accent) => accent && setTheme({ accent })}
                />
                <ColorRow
                    label={ct.text}
                    hint={ct.textHint}
                    swatches={TEXT_SWATCHES}
                    value={theme.text}
                    onChange={(text) => setTheme({ text })}
                    auto={customPalette(theme).lime}
                />
                <p role="status" className={`text-xs font-semibold ${fit.textOk && fit.buttonsOk ? 'text-moss' : 'text-danger'}`}>
                    {!fit.textOk
                        ? ct.textPoor(fit.text.toFixed(1))
                        : !fit.buttonsOk
                          ? ct.buttonsPoor
                          : ct.textGood(fit.text.toFixed(1))}
                </p>
            </section>

            {/* 3. Opacity */}
            <section className="space-y-2 border-t border-leaf/40 pt-4">
                <Slider
                    label={<SectionTitle n={3}>{ct.opacityTitle}</SectionTitle>}
                    ariaLabel={ct.opacityTitle}
                    value={theme.opacity}
                    min={MIN_CARD_OPACITY}
                    max={100}
                    step={5}
                    unit="%"
                    onChange={(opacity) => setTheme({ opacity })}
                />
                <div className="flex justify-between text-[11px] text-lime/60">
                    <span>{ct.opacityLess}</span>
                    <span>{ct.opacityMore}</span>
                </div>
                {theme.opacity < 45 && <p className="text-xs text-danger">{ct.opacityWarn}</p>}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-leaf/50 bg-pine/30 p-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">{ct.glassTitle}</p>
                        <p className="text-xs text-lime/65">{ct.glassHint}</p>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={theme.glass}
                        aria-label={ct.glassTitle}
                        onClick={() => setTheme({ glass: !theme.glass })}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                            theme.glass ? 'bg-moss' : 'bg-leaf/60'
                        }`}>
                        <span
                            className={`absolute left-0 top-0.5 size-5 rounded-full bg-pine shadow transition-transform ${
                                theme.glass ? 'translate-x-5.5' : 'translate-x-0.5'
                            }`}
                        />
                    </button>
                    {theme.glass && (
                        <div className="basis-full">
                            <Slider
                                label={ct.glassBlur}
                                ariaLabel={ct.glassBlur}
                                value={theme.glassBlur}
                                min={GLASS_BLUR_RANGE[0]}
                                max={GLASS_BLUR_RANGE[1]}
                                unit="px"
                                onChange={(glassBlur) => setTheme({ glassBlur })}
                            />
                        </div>
                    )}
                </div>
            </section>

            {/* 4. The player while the side panel is folded */}
            <section className="space-y-3 border-t border-leaf/40 pt-4">
                <div>
                    <SectionTitle n={4}>{ct.foldedTitle}</SectionTitle>
                    <p className="mt-1 text-xs text-lime/65">{ct.foldedHint}</p>
                </div>
                <Segmented
                    label={ct.foldedPosition}
                    options={FOLDED_POSITIONS.map((id) => ({ id, label: ct.positions[id] }))}
                    value={theme.folded.position}
                    onChange={(position) => setTheme({ folded: { ...theme.folded, position } })}
                />
                <Segmented
                    label={ct.foldedSize}
                    options={FOLDED_SIZES.map((id) => ({ id, label: ct.sizes[id] }))}
                    value={theme.folded.size}
                    onChange={(size) => setTheme({ folded: { ...theme.folded, size } })}
                />
            </section>
        </div>
    );
}

/** A labelled row of choices, one of which is on. */
function Segmented<T extends string>({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: { id: T; label: string }[];
    value: T;
    onChange: (id: T) => void;
}) {
    return (
        <div className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-xs font-bold text-lime/80">{label}</span>
            <div role="radiogroup" aria-label={label} className="grid flex-1 grid-flow-col gap-1 rounded-xl border border-leaf/60 bg-pine/40 p-1">
                {options.map((o) => (
                    <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={o.id === value}
                        onClick={() => onChange(o.id)}
                        className={`rounded-lg px-2 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
                            o.id === value ? 'bg-moss text-pine' : 'text-lime/75 hover:bg-fern/60'
                        }`}>
                        {o.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function SectionTitle({ n, children }: { n: number; children: React.ReactNode }) {
    return (
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-moss text-[11px] text-pine">{n}</span>
            {children}
        </h3>
    );
}

function SizeCard({ label, size, note, strong }: { label: string; size: string; note: string; strong?: boolean }) {
    return (
        <div className={`rounded-xl border px-2.5 py-2 ${strong ? 'border-moss/50 bg-moss/10' : 'border-leaf/50 bg-pine/40'}`}>
            <p className={`text-[11px] font-bold ${strong ? 'text-moss' : 'text-lime/70'}`}>{label}</p>
            <p className="font-mono text-[13px] font-bold">{size}</p>
            <p className="text-[11px] leading-tight text-lime/65">{note}</p>
        </div>
    );
}

/** A file input dressed as whatever `children` is; images can also be dropped on it. */
function FilePick({
    onPick,
    className,
    disabled,
    children,
}: {
    onPick: (file: File | undefined) => void;
    className: string;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    const { t } = useI18n();
    return (
        <label
            className={`relative cursor-pointer ${className} ${disabled ? 'pointer-events-none opacity-60' : ''}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
                e.preventDefault();
                onPick(e.dataTransfer.files[0]);
            }}>
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={t.customTheme.imageTitle}
                disabled={disabled}
                onChange={(e) => {
                    onPick(e.target.files?.[0]);
                    // Picking the same file again still counts.
                    e.target.value = '';
                }}
            />
            {children}
        </label>
    );
}

function ColorRow({
    label,
    hint,
    swatches,
    value,
    onChange,
    auto,
}: {
    label: string;
    hint: string;
    swatches: string[];
    value: string | null;
    onChange: (color: string | null) => void;
    /** Offers "Auto" (null), which currently means this color. */
    auto?: string;
}) {
    const { t } = useI18n();
    const ct = t.customTheme;
    const shown = value ?? auto ?? '#000000';
    return (
        <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold">{label}</span>
                <span className="truncate text-[11px] text-lime/60">{hint}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                {auto && (
                    <button
                        type="button"
                        aria-pressed={value === null}
                        onClick={() => onChange(null)}
                        className={`h-8 rounded-full px-3 text-xs font-bold transition ${
                            value === null ? 'border-2 border-moss bg-moss/15 text-moss' : 'border border-lime/35 text-lime/80 hover:bg-fern/60'
                        }`}>
                        {ct.auto}
                    </button>
                )}
                {swatches.map((color) => (
                    <button
                        key={color}
                        type="button"
                        aria-label={ct.swatch(color)}
                        aria-pressed={value === color}
                        onClick={() => onChange(color)}
                        className="size-8 shrink-0 rounded-full transition"
                        style={{
                            background: color,
                            boxShadow:
                                value === color
                                    ? '0 0 0 2px var(--color-pine), 0 0 0 4px var(--color-moss)'
                                    : '0 0 0 1px rgb(255 255 255 / 0.25)',
                        }}
                    />
                ))}
                <label
                    className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-full ring-1 ring-white/25"
                    style={{ background: 'conic-gradient(#ff6b6b, #ffd166, #06d6a0, #4cc9f0, #9b5de5, #ff6b6b)' }}>
                    <input
                        type="color"
                        value={shown}
                        aria-label={ct.anyColor(label)}
                        onChange={(e) => onChange(e.target.value.toLowerCase())}
                        className="absolute -inset-2 size-12 cursor-pointer opacity-0"
                    />
                </label>
                <span className="font-mono text-xs text-lime/65">{shown}</span>
            </div>
        </div>
    );
}

function Slider({
    label,
    ariaLabel,
    value,
    min,
    max,
    step = 1,
    unit,
    onChange,
}: {
    label: React.ReactNode;
    ariaLabel: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    unit: string;
    onChange: (value: number) => void;
}) {
    const fill = `${((value - min) / (max - min)) * 100}%`;
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
                {label}
                <span className="font-mono font-bold text-moss">
                    {value}
                    {unit}
                </span>
            </div>
            <input
                type="range"
                className="slider w-full"
                aria-label={ariaLabel}
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                style={{ '--fill': fill } as React.CSSProperties}
            />
        </div>
    );
}

const UNITS: Record<WallpaperSetting, string> = {
    x: '%',
    y: '%',
    zoom: '%',
    blur: 'px',
    brightness: '%',
    contrast: '%',
    saturation: '%',
    grayscale: '%',
    warmth: '%',
};

/**
 * The wallpaper's position (a point picked on the image, plus zoom toward it) and filters. The
 * point can also be set with the two position sliders, for keyboards.
 */
function WallpaperAdjust({
    imageUrl,
    wallpaper,
    onChange,
}: {
    imageUrl: string;
    wallpaper: Wallpaper;
    onChange: (patch: Partial<Wallpaper>) => void;
}) {
    const { t } = useI18n();
    const ct = t.customTheme;
    const box = useRef<HTMLDivElement>(null);
    const dragging = useRef(false);

    function pointAt(e: React.PointerEvent) {
        const r = box.current?.getBoundingClientRect();
        if (!r) return;
        const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
        onChange({ x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) });
    }

    const slider = (key: WallpaperSetting) => (
        <Slider
            key={key}
            label={<span className="font-semibold">{ct.adjust[key]}</span>}
            ariaLabel={ct.adjust[key]}
            value={wallpaper[key]}
            min={WALLPAPER_RANGES[key][0]}
            max={WALLPAPER_RANGES[key][1]}
            unit={UNITS[key]}
            onChange={(v) => onChange({ [key]: v })}
        />
    );
    const changed = (Object.keys(DEFAULT_WALLPAPER) as WallpaperSetting[]).some((k) => wallpaper[k] !== DEFAULT_WALLPAPER[k]);

    return (
        <div className="space-y-3 rounded-xl border border-leaf/50 bg-pine/30 p-3">
            <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{ct.adjustTitle}</p>
                {changed && (
                    <button type="button" onClick={() => onChange(DEFAULT_WALLPAPER)} className="btn-ghost gap-1 px-2 py-1 text-xs">
                        <Icon as={LuRotateCcw} className="size-3.5" />
                        {ct.adjustReset}
                    </button>
                )}
            </div>
            <p className="text-xs text-lime/65">{ct.adjustHint}</p>
            {/* The whole image, unfiltered, with the point that stays in view. */}
            <div
                ref={box}
                aria-hidden
                className="relative aspect-video w-full cursor-crosshair touch-none overflow-hidden rounded-lg bg-black/40"
                onPointerDown={(e) => {
                    dragging.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pointAt(e);
                }}
                onPointerMove={(e) => dragging.current && pointAt(e)}
                onPointerUp={() => (dragging.current = false)}
                onPointerCancel={() => (dragging.current = false)}>
                <img src={imageUrl} alt="" draggable={false} className="size-full object-contain" />
                <span
                    className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgb(0_0_0/0.5)]"
                    style={{ left: `${wallpaper.x}%`, top: `${wallpaper.y}%` }}
                />
            </div>
            <fieldset className="space-y-2">
                <legend className="mb-1 text-xs font-bold text-lime/80">{ct.adjustPlace}</legend>
                {slider('x')}
                {slider('y')}
                {slider('zoom')}
            </fieldset>
            <fieldset className="space-y-2">
                <legend className="mb-1 text-xs font-bold text-lime/80">{ct.adjustLook}</legend>
                {slider('blur')}
                {slider('brightness')}
                {slider('contrast')}
                {slider('saturation')}
                {slider('grayscale')}
                {slider('warmth')}
            </fieldset>
        </div>
    );
}

/** How a phone shows the room: a tall strip of the wallpaper around the chosen point. */
export function PhonePreview({ theme, imageUrl }: { theme: CustomTheme; imageUrl: string | null }) {
    const { t } = useI18n();
    const p = customPalette(theme);
    // The phone is small, so the frosted glass blurs less to look the same.
    const backdrop = theme.glass ? `blur(${Math.round((theme.glassBlur / 3) * 10) / 10}px)` : undefined;
    const card = {
        background: `color-mix(in srgb, ${p.fern} ${theme.opacity}%, transparent)`,
        borderColor: `color-mix(in srgb, ${p.lime} 16%, transparent)`,
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
    };
    return (
        <div className="flex items-center gap-4 rounded-2xl border border-leaf/50 bg-fern/30 p-3">
            <div
                aria-hidden
                className="relative h-48 w-24 shrink-0 overflow-hidden rounded-[18px] border-[3px] border-[#2a2f2b]"
                style={{ ...paletteVars(p), ...customThemeVars(theme), background: p.pine } as React.CSSProperties}>
                <WallpaperLayer imageUrl={imageUrl} wallpaper={theme.wallpaper} blurScale={0.25} contained />
                <div className="relative z-10 flex h-full flex-col gap-1.5 px-2 pb-2 pt-6">
                    <div className="h-14 rounded-lg border" style={card} />
                    <div className="flex-1 rounded-lg border" style={card} />
                </div>
            </div>
            <div className="space-y-1">
                <p className="text-sm font-bold">{t.customTheme.phoneTitle}</p>
                <p className="text-xs leading-relaxed text-lime/70">{t.customTheme.phoneBody}</p>
            </div>
        </div>
    );
}

/**
 * Changes a room's theme (PUT /api/rooms/[code]/theme): a ready-made one (`preset`), or its own
 * theme with a new wallpaper, a saved theme's, or none. Resolves with an error code on failure.
 */
export async function saveRoomTheme(
    code: string,
    change:
        | { preset: RoomTheme }
        | { custom: CustomTheme; image?: Blob; imageFrom?: string; clearImage?: boolean },
): Promise<{ ok: true } | { ok: false; error: string }> {
    const form = new FormData();
    form.set('clientId', getClientId());
    if ('preset' in change) form.set('theme', change.preset);
    else {
        form.set('custom', JSON.stringify(change.custom));
        if (change.image) form.set('image', change.image, 'wallpaper');
        else if (change.imageFrom) form.set('imageFrom', change.imageFrom);
        if (change.clearImage) form.set('clearImage', '1');
    }
    try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/theme`, { method: 'PUT', body: form });
        if (res.ok) return { ok: true };
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error ?? 'generic' };
    } catch {
        return { ok: false, error: 'network' };
    }
}
