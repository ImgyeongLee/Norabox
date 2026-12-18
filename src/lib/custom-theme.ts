import type { CSSProperties } from 'react';
import { z } from 'zod';
import type { Palette } from '@/lib/room-themes';

// A room owner's own theme: their image as the room's wallpaper (stored in Cloudflare R2, see
// src/lib/r2.ts), and the colors and opacity of the cards on top of it. Only members who have
// confirmed their email can make one. Shared by the server and the browser.

/** Lowest card opacity (%): fully see-through is allowed; the editor warns when text may get hard to read. */
export const MIN_CARD_OPACITY = 0;

const hex = z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'invalidInput')
    .transform((v) => v.toLowerCase());

const int = (min: number, max: number) => z.number().int().min(min).max(max);

/**
 * How the wallpaper is shown. The image itself is stored as uploaded; these are applied by the
 * browser (CSS), so they can be changed again at any time without a new upload.
 */
export const WALLPAPER_RANGES = {
    /** The point of the image kept in view (%, 0 = left / top). Phones show a narrow middle strip around it. */
    x: [0, 100],
    y: [0, 100],
    /**
     * Zoom (%), toward that point. 100 fills the screen (cropping what doesn't fit); below it the
     * image shrinks, down to where even a tall image shows whole, over a blurred copy of itself.
     */
    zoom: [30, 200],
    /** Blur (px at full-screen size). */
    blur: [0, 20],
    /** Filters (%): 100 = unchanged for brightness, contrast and saturation; 0 for the rest. */
    brightness: [40, 160],
    contrast: [50, 150],
    saturation: [0, 200],
    grayscale: [0, 100],
    warmth: [0, 100],
} as const satisfies Record<string, readonly [number, number]>;
export type WallpaperSetting = keyof typeof WALLPAPER_RANGES;

const range = (key: WallpaperSetting) => int(WALLPAPER_RANGES[key][0], WALLPAPER_RANGES[key][1]);
export const wallpaperSchema = z.object({
    x: range('x'),
    y: range('y'),
    zoom: range('zoom'),
    blur: range('blur'),
    brightness: range('brightness'),
    contrast: range('contrast'),
    saturation: range('saturation'),
    grayscale: range('grayscale'),
    warmth: range('warmth'),
});
export type Wallpaper = z.infer<typeof wallpaperSchema>;

export const DEFAULT_WALLPAPER: Wallpaper = {
    x: 50,
    y: 50,
    zoom: 100,
    blur: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    warmth: 0,
};

/** Where the player card sits while the room's side panel is folded away, and how big it is. */
export const FOLDED_POSITIONS = ['left', 'center', 'right'] as const;
export const FOLDED_SIZES = ['small', 'medium', 'large'] as const;
export type FoldedPosition = (typeof FOLDED_POSITIONS)[number];
export type FoldedSize = (typeof FOLDED_SIZES)[number];
export const foldedSchema = z.object({ position: z.enum(FOLDED_POSITIONS), size: z.enum(FOLDED_SIZES) });
export type FoldedLayout = z.infer<typeof foldedSchema>;
/** Ready-made themes, and custom ones saved before the setting existed. */
export const DEFAULT_FOLDED: FoldedLayout = { position: 'center', size: 'medium' };

/**
 * The folded player's width for each size, as a share of the player's width with the side panel
 * out: "large" keeps that width (globals.css, .room-compact; RoomPreview).
 */
export const FOLDED_SIZE: Record<FoldedSize, { scale: number }> = {
    small: { scale: 0.62 },
    medium: { scale: 0.8 },
    large: { scale: 1 },
};

/** The folded player's column, pushed to the theme's side (Tailwind margins; RoomClient, FullThemeEditor). */
export const FOLDED_POSITION_CLASS: Record<FoldedPosition, string> = { left: 'mr-auto', center: 'mx-auto', right: 'ml-auto' };

/** The frosted glass's blur (px at full-screen size): its range, and where new themes start. */
export const GLASS_BLUR_RANGE = [1, 20] as const;
export const DEFAULT_GLASS_BLUR = 6;

export const customThemeSchema = z.object({
    /** Cards: the player, playlist and other panels. */
    card: hex,
    /** Accent: main buttons, progress bar, selected tab. */
    accent: hex,
    /** Text color; null picks a light or dark one that reads on the card color. */
    text: hex.nullable(),
    /** Card opacity in percent. */
    opacity: int(MIN_CARD_OPACITY, 100),
    /** Frosted glass: the wallpaper shows blurred through see-through cards. Off for older themes. */
    glass: z.boolean().default(false),
    /** How much the frosted glass blurs (px at full-screen size). */
    glassBlur: int(GLASS_BLUR_RANGE[0], GLASS_BLUR_RANGE[1]).default(DEFAULT_GLASS_BLUR),
    wallpaper: wallpaperSchema.default(DEFAULT_WALLPAPER),
    /** The player while the side panel is folded away. */
    folded: foldedSchema.default(DEFAULT_FOLDED),
});
export type CustomTheme = z.infer<typeof customThemeSchema>;

export const DEFAULT_CUSTOM_THEME: CustomTheme = {
    card: '#14161c',
    accent: '#e6b84f',
    text: null,
    opacity: 70,
    glass: false,
    glassBlur: DEFAULT_GLASS_BLUR,
    wallpaper: DEFAULT_WALLPAPER,
    folded: DEFAULT_FOLDED,
};

/**
 * Inline style for the wallpaper layer, an element filling the screen (or the preview) with the
 * image as its background. `blurScale` shrinks the blur for a small preview so it looks as it
 * will full-size. The layer reaches past its box by twice the blur, so the soft edges blur makes
 * fall outside the screen.
 */
export function wallpaperStyle(imageUrl: string | null, w: Wallpaper, blurScale = 1): CSSProperties {
    const blur = Math.round(w.blur * blurScale * 10) / 10;
    const filters = wallpaperFilters(w, blur, w.brightness);
    return {
        backgroundImage: imageUrl ? `url("${imageUrl}")` : SAMPLE_WALLPAPER,
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: `${w.x}% ${w.y}%`,
        transform: w.zoom !== 100 ? `scale(${w.zoom / 100})` : undefined,
        transformOrigin: `${w.x}% ${w.y}%`,
        filter: filters.length ? filters.join(' ') : undefined,
        inset: blur > 0 ? `${-2 * blur}px` : 0,
    };
}

/** The CSS filters for the wallpaper's settings, with `blur` (px) and `brightness` (%) given. */
function wallpaperFilters(w: Wallpaper, blur: number, brightness: number) {
    return [
        blur > 0 && `blur(${blur}px)`,
        brightness !== 100 && `brightness(${brightness}%)`,
        w.contrast !== 100 && `contrast(${w.contrast}%)`,
        w.saturation !== 100 && `saturate(${w.saturation}%)`,
        w.grayscale > 0 && `grayscale(${w.grayscale}%)`,
        w.warmth > 0 && `sepia(${w.warmth}%)`,
    ].filter(Boolean);
}

/** Blur (px at full-screen size) of the copy that fills the screen around a zoomed-out wallpaper. */
const FILL_BLUR = 40;

/**
 * Inline style for the layer behind a zoomed-out wallpaper (zoom under 100): the same image filling
 * the screen, heavily blurred and a little darker, so the space around the shrunken image isn't
 * empty. Null when the wallpaper fills the screen itself.
 */
export function wallpaperFillStyle(imageUrl: string | null, w: Wallpaper, blurScale = 1): CSSProperties | null {
    if (w.zoom >= 100) return null;
    const blur = Math.round(FILL_BLUR * blurScale * 10) / 10;
    return {
        backgroundImage: imageUrl ? `url("${imageUrl}")` : SAMPLE_WALLPAPER,
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
        filter: wallpaperFilters(w, blur, Math.round(w.brightness * 0.75)).join(' '),
        inset: `${-2 * blur}px`,
    };
}

/** One of a member's saved themes, as GET /api/me/themes lists it. */
export type SavedThemeView = { id: string; name: string; theme: CustomTheme; imageUrl: string | null };

/** The stored theme, or null when there is none (or it can't be read). */
export function parseCustomTheme(value: unknown): CustomTheme | null {
    const parsed = customThemeSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
}

/** Ready-made choices in the editor; any other color can be picked too. */
export const CARD_SWATCHES = ['#14161c', '#1f3d2c', '#2b2140', '#f7f3ea', '#ffffff'];
export const ACCENT_SWATCHES = ['#e6b84f', '#ff8fab', '#7cc6fe', '#9fe870', '#ff7a45'];
export const TEXT_SWATCHES = ['#ffffff', '#f5efe0', '#1d1b16'];

const LIGHT_TEXT = '#f7f4ee';
const DARK_TEXT = '#1d1b16';

const channels = (color: string) => {
    const n = parseInt(color.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(color: string) {
    const [r, g, b] = channels(color).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string) {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `a` moved toward `b` by `t` (0–1). */
function mix(a: string, b: string, t: number) {
    const [ca, cb] = [channels(a), channels(b)];
    return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The text color the theme uses: the chosen one, or whichever of light and dark reads better on the cards. */
export const textColorOf = (theme: CustomTheme) =>
    theme.text ?? (contrast(LIGHT_TEXT, theme.card) >= contrast(DARK_TEXT, theme.card) ? LIGHT_TEXT : DARK_TEXT);

/**
 * The five palette colors every component uses, from the theme's three. Light text means a dark
 * theme: the page color (pine) is the card color deepened, and it is also the text on accent buttons.
 */
export function customPalette(theme: CustomTheme): Palette {
    const lime = textColorOf(theme);
    const dark = luminance(lime) > luminance(theme.card);
    const pine = dark ? mix(theme.card, '#000000', 0.45) : mix(theme.card, '#000000', 0.08);
    return {
        pine,
        fern: theme.card,
        leaf: mix(theme.card, lime, 0.3),
        moss: theme.accent,
        lime,
        scheme: dark ? 'dark' : 'light',
        danger: dark ? '#ff8a80' : '#b42335',
        pageBackground: pine,
    };
}

/**
 * CSS variables the custom-theme rules in globals.css read (card opacity, frosted glass, the title's
 * shadow). `blurScale` shrinks the glass's blur for previews smaller than the screen.
 */
export function customThemeVars(theme: CustomTheme, blurScale = 1): Record<string, string> {
    const lightText = customPalette(theme).scheme === 'dark';
    return {
        '--card-opacity': `${theme.opacity}%`,
        '--card-backdrop': theme.glass ? `blur(${Math.round(theme.glassBlur * blurScale * 10) / 10}px)` : 'none',
        // Keeps the room's name readable straight on the wallpaper, whatever the image.
        '--wall-shadow': lightText
            ? '0 1px 3px rgb(0 0 0 / 0.75), 0 0 14px rgb(0 0 0 / 0.45)'
            : '0 0 3px rgb(255 255 255 / 0.9), 0 0 14px rgb(255 255 255 / 0.6)',
    };
}

/** How readable the theme is: text on the cards, and the text on accent buttons. */
export function readability(theme: CustomTheme) {
    const p = customPalette(theme);
    const text = contrast(p.lime, p.fern);
    return { text, textOk: text >= 4.5, buttonsOk: contrast(p.pine, p.moss) >= 3 };
}

/** Shown in previews until an image is picked. */
export const SAMPLE_WALLPAPER =
    'radial-gradient(260px 160px at 72% 30%, rgb(255 214 150 / 0.85), transparent 70%), radial-gradient(900px 220px at 50% 108%, #1b1530 40%, transparent 41%), radial-gradient(700px 200px at 15% 100%, #2a1f45 45%, transparent 46%), linear-gradient(180deg, #2b1d4f 0%, #6a2f63 38%, #d9736a 68%, #f2c48d 100%)';

// ── Wallpaper images ────────────────────────────────────────────────────────────────────────

export const BACKGROUND_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Largest image someone can pick; the browser shrinks it before uploading. */
export const BACKGROUND_PICK_MAX_BYTES = 10 * 1024 * 1024;
/** Largest upload the server takes (under Vercel's 4.5 MB request limit). */
export const BACKGROUND_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
/** Images are shrunk to fit inside this before uploading. */
export const BACKGROUND_MAX_SIZE = { width: 2560, height: 1440 };
export const BACKGROUND_RECOMMENDED = { width: 1920, height: 1080 };
export const BACKGROUND_MIN = { width: 1280, height: 720 };

export type BackgroundCheck = 'good' | 'okay' | 'small' | 'portrait';

/** How well a picked image of this size will fill a room. */
export function checkBackgroundSize(width: number, height: number): BackgroundCheck {
    if (height > width) return 'portrait';
    if (width < BACKGROUND_MIN.width || height < BACKGROUND_MIN.height) return 'small';
    if (width < BACKGROUND_RECOMMENDED.width || height < BACKGROUND_RECOMMENDED.height) return 'okay';
    return 'good';
}

/** The image type the file's first bytes show, or null when it's none we take. */
export function sniffImageType(bytes: Uint8Array): (typeof BACKGROUND_TYPES)[number] | null {
    const at = (i: number, ...values: number[]) => values.every((v, k) => bytes[i + k] === v);
    if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
    if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
    if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
    return null;
}
