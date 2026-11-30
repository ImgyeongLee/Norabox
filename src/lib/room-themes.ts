// Room color themes. The room owner picks one when creating the room; everyone in
// the room sees it. A theme swaps the five palette colors every component uses
// (see @theme in globals.css), plus the page background.

export const ROOM_THEMES = [
  "default",
  "mono",
  "white",
  "starry",
  "candy",
  "cosmos",
  "roach",
  "cyberpunk",
  "garden",
  "cottage",
  "nightcottage",
] as const;
export type RoomTheme = (typeof ROOM_THEMES)[number];

export const isRoomTheme = (v: unknown): v is RoomTheme => ROOM_THEMES.includes(v as RoomTheme);

/**
 * Themes that are a variant of another and share its card in the theme picker, which then offers
 * a switch between them: White & black is Black & white with the colors turned around, and the
 * gingerbread cottage comes by day and in the forest at night.
 */
export const THEME_VARIANT_OF: Partial<Record<RoomTheme, RoomTheme>> = { white: "mono", nightcottage: "cottage" };

/** Themes with a moving background (src/components/room/ThemeBackdrop.tsx). */
const ANIMATED_THEMES: readonly RoomTheme[] = ["starry", "candy", "cosmos", "cyberpunk", "garden", "cottage", "nightcottage"];
export const hasAnimatedBackdrop = (theme: RoomTheme) => ANIMATED_THEMES.includes(theme);

/**
 * Themes that change more than colors: the room page marks its content with
 * data-room-skin="<theme>", and globals.css restyles shapes, type and effects under it
 * (the layout stays the same).
 */
const SKINNED_THEMES: readonly RoomTheme[] = ["cyberpunk", "garden", "cottage", "nightcottage"];
export const hasSkin = (theme: RoomTheme) => SKINNED_THEMES.includes(theme);

/** Set to "off" when someone turns room background animations off; read by the room page. */
export const MOTION_COOKIE = "norabox_motion";

export type Palette = {
  /** Page background (darkest). */
  pine: string;
  /** Cards and surfaces. */
  fern: string;
  /** Borders and secondary buttons. */
  leaf: string;
  /** Accent: primary buttons, links, highlights. */
  moss: string;
  /** Text. */
  lime: string;
  /** Full `background` value for the page. */
  pageBackground: string;
  /** "light" for themes with a light background (form controls, scrollbars). Default "dark". */
  scheme?: "light" | "dark";
  /** Red for errors and delete buttons, when the default coral doesn't contrast enough. */
  danger?: string;
};

export const THEME_PALETTES: Record<RoomTheme, Palette> = {
  default: {
    pine: "#132a13",
    fern: "#31572c",
    leaf: "#4f772d",
    moss: "#90a955",
    lime: "#ecf39e",
    pageBackground:
      "radial-gradient(1200px 600px at 10% -10%, rgb(79 119 45 / 0.35), transparent 60%), radial-gradient(900px 500px at 110% 10%, rgb(144 169 85 / 0.18), transparent 60%), #132a13",
  },
  mono: {
    pine: "#0a0a0a",
    fern: "#262626",
    leaf: "#525252",
    moss: "#e5e5e5",
    lime: "#fafafa",
    pageBackground:
      "radial-gradient(1200px 600px at 10% -10%, rgb(255 255 255 / 0.08), transparent 60%), radial-gradient(900px 500px at 110% 10%, rgb(255 255 255 / 0.05), transparent 60%), #0a0a0a",
  },
  white: {
    // Black & white turned around, like the site's white & black look: a soft paper gray instead of
    // glaring white, lighter cards, off-black text and buttons.
    pine: "#e7e5e0",
    fern: "#f7f6f3",
    leaf: "#a8a49b",
    moss: "#262626",
    lime: "#262626",
    scheme: "light",
    danger: "#b42335",
    pageBackground:
      "radial-gradient(1200px 600px at 10% -10%, rgb(0 0 0 / 0.05), transparent 60%), radial-gradient(900px 500px at 110% 10%, rgb(0 0 0 / 0.035), transparent 60%), #e7e5e0",
  },
  starry: {
    // A calm night sky: low-saturation navy, warm moonlight text, gold only as the accent.
    // (Derived from #041463 / #0d024f / #e5b902 / #f9de3f, toned down because bright
    // yellow text on saturated indigo strained the eyes.)
    pine: "#0f1530",
    fern: "#1a2347",
    leaf: "#33406e",
    moss: "#e0bf5a",
    lime: "#ece6d6",
    pageBackground: [
      // A few dim stars, a faint warm glow, then the night sky.
      "radial-gradient(1.5px 1.5px at 12% 18%, rgb(236 230 214 / 0.45), transparent)",
      "radial-gradient(1px 1px at 28% 72%, rgb(236 230 214 / 0.35), transparent)",
      "radial-gradient(1px 1px at 47% 33%, rgb(236 230 214 / 0.4), transparent)",
      "radial-gradient(1.5px 1.5px at 78% 58%, rgb(224 191 90 / 0.35), transparent)",
      "radial-gradient(1px 1px at 88% 26%, rgb(236 230 214 / 0.35), transparent)",
      "radial-gradient(1px 1px at 35% 90%, rgb(236 230 214 / 0.3), transparent)",
      "radial-gradient(1000px 520px at 85% -10%, rgb(224 191 90 / 0.07), transparent 60%)",
      "radial-gradient(1100px 600px at 0% 110%, rgb(26 35 71 / 0.8), transparent 70%)",
      "#0f1530",
    ].join(", "),
  },
  // Shown as "Pink Couple"; the id stays "candy" so rooms already using it keep working.
  candy: {
    // Cute and light: pink is the main color, butter yellow tints the cards, bright green
    // draws the borders, and yellow + green polka dots float in the background.
    // Text and buttons keep at least 4.5:1 contrast so it stays easy to read.
    pine: "#fff0f6",
    fern: "#ffe169",
    leaf: "#5cc93a",
    moss: "#d0216f",
    lime: "#5b2140",
    scheme: "light",
    danger: "#c81e3a",
    pageBackground: [
      // Polka dots: yellow on one grid, green on an offset grid.
      "radial-gradient(circle, rgb(255 205 40 / 0.45) 2.5px, transparent 3px) 0 0 / 44px 44px",
      "radial-gradient(circle, rgb(92 201 58 / 0.35) 2px, transparent 2.5px) 22px 22px / 44px 44px",
      // Soft pink and yellow glows.
      "radial-gradient(1100px 560px at 10% -10%, rgb(255 143 186 / 0.35), transparent 60%)",
      "radial-gradient(900px 500px at 110% 10%, rgb(255 225 105 / 0.3), transparent 60%)",
      "#fff0f6",
    ].join(", "),
  },
  cosmos: {
    // Black, light green, red and yellow, tuned to be easy on the eyes: a soft near-black
    // (not #000), pale low-saturation green text (~16:1), a calm, lower-saturation red
    // accent (~6:1; saturated reds glare on dark backgrounds), and yellow kept for
    // subtle borders and a few small stars. Errors use orange, so they don't look like
    // the red buttons and links.
    pine: "#0e0e14",
    fern: "#1a1a24",
    leaf: "#7a6a34",
    moss: "#d77575",
    lime: "#d9f0d9",
    danger: "#f5a05a",
    pageBackground: [
      // A few small stars (soft yellow and white), faint red and green nebulae, then deep space.
      "radial-gradient(1.5px 1.5px at 14% 22%, rgb(243 215 122 / 0.55), transparent)",
      "radial-gradient(1px 1px at 31% 68%, rgb(217 240 217 / 0.4), transparent)",
      "radial-gradient(1px 1px at 52% 16%, rgb(243 215 122 / 0.45), transparent)",
      "radial-gradient(1.5px 1.5px at 71% 44%, rgb(217 240 217 / 0.35), transparent)",
      "radial-gradient(1px 1px at 86% 78%, rgb(243 215 122 / 0.4), transparent)",
      "radial-gradient(1px 1px at 9% 88%, rgb(215 117 117 / 0.4), transparent)",
      "radial-gradient(1000px 560px at 90% -10%, rgb(215 117 117 / 0.07), transparent 60%)",
      "radial-gradient(900px 520px at -5% 105%, rgb(217 240 217 / 0.05), transparent 60%)",
      "#0e0e14",
    ].join(", "),
  },
  roach: {
    // Cockroach: a red-tinted near-black floor, glossy red-brown shell cards, bright red borders
    // like the wings, and a sickly green accent (~10:1 on the background). Errors use orange,
    // so they don't blend into the red borders.
    pine: "#170a08",
    fern: "#45160f",
    leaf: "#c0392b",
    moss: "#9fc65a",
    lime: "#f3e2d6",
    danger: "#f4a259",
    pageBackground: [
      // A strong red glow, a red-brown sheen, a faint green one, then the dark floor.
      "radial-gradient(1100px 600px at 12% -10%, rgb(192 57 43 / 0.4), transparent 60%)",
      "radial-gradient(900px 520px at 50% 115%, rgb(120 30 20 / 0.45), transparent 65%)",
      "radial-gradient(900px 500px at 105% 15%, rgb(159 198 90 / 0.1), transparent 60%)",
      "#170a08",
    ].join(", "),
  },
  cyberpunk: {
    // Neon SF, offered for a limited time (src/lib/limited-themes.ts). Near-black blue floor,
    // cyan accent (~13:1 on the floor), pale cyan text (~17:1). Magenta marks the admin's own
    // things (memos, hidden songs, the admin badge) through the skin in globals.css. Errors use a
    // soft pink-red that stays apart from the cyan.
    pine: "#05060b",
    fern: "#0b1020",
    leaf: "#1d5f73",
    moss: "#00e5ff",
    lime: "#dff7ff",
    danger: "#ff6b8b",
    pageBackground: [
      "radial-gradient(1200px 500px at 85% -10%, rgb(255 43 214 / 0.12), transparent 60%)",
      "radial-gradient(1000px 520px at 0% 110%, rgb(0 229 255 / 0.08), transparent 65%)",
      "#05060b",
    ].join(", "),
  },
  garden: {
    // Spring garden, offered for a limited time (src/lib/limited-themes.ts). Bright and old-world
    // without losing readability: cream paper, ivory cards, antique-gold borders, deep ink text
    // (~14:1), and a leaf green accent (~5.4:1, cream on green too). Rose marks the main buttons
    // and the admin's own things through the skin in globals.css.
    pine: "#f6efdf",
    fern: "#fffaf0",
    leaf: "#cdbb8f",
    moss: "#3f6b3a",
    lime: "#23221a",
    scheme: "light",
    danger: "#b3261e",
    pageBackground: [
      // A faint garden trellis over cream paper.
      "repeating-linear-gradient(45deg, rgb(63 107 58 / 0.06) 0 1px, transparent 1px 28px)",
      "repeating-linear-gradient(-45deg, rgb(63 107 58 / 0.06) 0 1px, transparent 1px 28px)",
      "#f6efdf",
    ].join(", "),
  },
  cottage: {
    // Hansel and Gretel's gingerbread cottage by day, offered for a limited time
    // (src/lib/limited-themes.ts). Soft and puffy: caramel cream floor, marshmallow cards,
    // biscuit borders, cocoa text (~14:1 on the cards) and a gingerbread brown accent (~7.9:1).
    // Raspberry jam marks the main buttons through the skin in globals.css.
    pine: "#f8ead6",
    fern: "#fffaf3",
    leaf: "#d6a26a",
    moss: "#7a3f22",
    lime: "#3a2318",
    scheme: "light",
    danger: "#b3261e",
    pageBackground: [
      // Powdered sugar and crumbs over caramel cream.
      "radial-gradient(circle, rgb(255 255 255 / 0.75) 2px, transparent 2.5px) 0 0 / 46px 46px",
      "radial-gradient(circle, rgb(214 162 106 / 0.22) 2.5px, transparent 3px) 23px 31px / 62px 62px",
      "radial-gradient(1100px 560px at 50% -10%, rgb(255 250 243 / 0.7), transparent 60%)",
      "#f8ead6",
    ].join(", "),
  },
  nightcottage: {
    // The same cottage in the forest at night (a variant of "cottage"): forest navy floor,
    // chocolate cards lit from inside like the cottage windows, cream text (~12:1 on the cards)
    // and a honey accent (~7.7:1). Strawberry jam marks the main buttons through the skin.
    pine: "#141f2b",
    fern: "#3a2a22",
    leaf: "#a8743f",
    moss: "#f2b86a",
    lime: "#fbeedd",
    danger: "#ff9a8a",
    pageBackground: [
      // Moonlight from the top right, the forest's green at the bottom, then the night.
      "radial-gradient(520px 420px at 88% 4%, rgb(255 236 190 / 0.16), transparent 70%)",
      "radial-gradient(900px 600px at 50% 110%, rgb(46 74 62 / 0.55), transparent 70%)",
      "#141f2b",
    ].join(", "),
  },
};

/**
 * The theme's colors as CSS variables for one element's inline style, so a part of the page (the
 * theme preview on the home page) can show a theme without changing the rest.
 */
export function paletteVars(p: Palette): Record<string, string> {
  return {
    "--color-pine": p.pine,
    "--color-fern": p.fern,
    "--color-leaf": p.leaf,
    "--color-moss": p.moss,
    "--color-lime": p.lime,
    ...(p.danger ? { "--color-danger": p.danger } : {}),
    colorScheme: p.scheme ?? "dark",
  };
}

/** CSS that applies a theme to the whole page (used inside a <style> tag). */
export function themeCss(theme: RoomTheme) {
  return paletteCss(THEME_PALETTES[theme]);
}

export function paletteCss(p: Palette) {
  const danger = p.danger ? `--color-danger:${p.danger};` : "";
  return `:root{color-scheme:${p.scheme ?? "dark"};--color-pine:${p.pine};--color-fern:${p.fern};--color-leaf:${p.leaf};--color-moss:${p.moss};--color-lime:${p.lime};${danger}--page-bg:${p.pageBackground};}`;
}
