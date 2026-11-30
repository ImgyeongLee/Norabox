import { Chakra_Petch, Cinzel, Fredoka, Gowun_Batang, Jua, Orbitron } from 'next/font/google';
import type { RoomTheme } from '@/lib/room-themes';

// Fonts of the skinned room themes (globals.css: --font-cyber-*, --font-garden-*, --font-cottage-*), shared by the
// room page and the theme preview on the home page. Not preloaded: Next.js serves them from this
// site, and a browser downloads one only when text in it is on screen, i.e. in a room (or a
// preview) with that theme.

const cyberDisplay = Orbitron({
    subsets: ['latin'],
    weight: ['700', '800'],
    variable: '--font-cyber-display',
    preload: false,
    display: 'swap',
});
const cyberLabel = Chakra_Petch({
    subsets: ['latin'],
    weight: ['600'],
    variable: '--font-cyber-label',
    preload: false,
    display: 'swap',
});
// Classical capitals for the room code, a Korean serif for song titles.
const gardenDisplay = Cinzel({
    subsets: ['latin'],
    weight: ['700'],
    variable: '--font-garden-display',
    preload: false,
    display: 'swap',
});
const gardenSerif = Gowun_Batang({
    weight: ['700'],
    variable: '--font-garden-serif',
    preload: false,
    display: 'swap',
});

// Round, puffy letters for the gingerbread cottage: Fredoka for the room code, Jua (Korean) for
// buttons, tabs and the playing song's title.
const cottageDisplay = Fredoka({
    subsets: ['latin'],
    weight: ['700'],
    variable: '--font-cottage-display',
    preload: false,
    display: 'swap',
});
const cottageRound = Jua({
    weight: ['400'],
    variable: '--font-cottage-round',
    preload: false,
    display: 'swap',
});
const cottageFonts = `${cottageDisplay.variable} ${cottageRound.variable}`;

/** Class names that define a skinned theme's font variables, for the element carrying its skin. */
export const SKIN_FONTS: Partial<Record<RoomTheme, string>> = {
    cyberpunk: `${cyberDisplay.variable} ${cyberLabel.variable}`,
    garden: `${gardenDisplay.variable} ${gardenSerif.variable}`,
    cottage: cottageFonts,
    nightcottage: cottageFonts,
};
