import { wallpaperFillStyle, wallpaperStyle, type Wallpaper as WallpaperSettings } from '@/lib/custom-theme';

/**
 * A custom theme's wallpaper (globals.css, .room-wallpaper): the image with its position, zoom and
 * filters, and while it is zoomed out, a blurred copy of it filling the space around. Fixed behind
 * the whole room, or `contained` in a preview (its box must be `relative` and clip its overflow).
 * `blurScale` shrinks the blur for previews smaller than the screen; `as="span"` inside buttons.
 * No hooks: the room page renders it on the server.
 */
export function Wallpaper({
    imageUrl,
    wallpaper,
    blurScale = 1,
    contained = false,
    as: Tag = 'div',
}: {
    imageUrl: string | null;
    wallpaper: WallpaperSettings;
    blurScale?: number;
    contained?: boolean;
    as?: 'div' | 'span';
}) {
    const className = contained ? 'room-wallpaper room-wallpaper-contained' : 'room-wallpaper';
    const fill = wallpaperFillStyle(imageUrl, wallpaper, blurScale);
    return (
        <>
            {fill && <Tag aria-hidden className={className} style={fill} />}
            <Tag aria-hidden className={className} style={wallpaperStyle(imageUrl, wallpaper, blurScale)} />
        </>
    );
}
