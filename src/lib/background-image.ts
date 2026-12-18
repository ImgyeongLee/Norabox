import {
    BACKGROUND_MAX_SIZE,
    BACKGROUND_PICK_MAX_BYTES,
    BACKGROUND_TYPES,
    BACKGROUND_UPLOAD_MAX_BYTES,
} from '@/lib/custom-theme';

/** A wallpaper picked in this browser, shrunk and ready to upload. */
export type PreparedBackground = {
    blob: Blob;
    /** Object URL of `blob`, for previews. Revoke it when the image is dropped. */
    url: string;
    /** The picked file's size, before shrinking (what the size checks are about). */
    width: number;
    height: number;
    bytes: number;
    name: string;
};

/**
 * Shrinks a picked image to fit BACKGROUND_MAX_SIZE and re-encodes it (WebP, or JPEG where the
 * browser can't write WebP), so uploads stay small and quick to download for everyone in the
 * room. Rejects with an error code (src/i18n/messages) when the file can't be used.
 */
export async function prepareBackground(file: File): Promise<PreparedBackground> {
    if (!(BACKGROUND_TYPES as readonly string[]).includes(file.type)) throw new Error('backgroundType');
    if (file.size > BACKGROUND_PICK_MAX_BYTES) throw new Error('backgroundTooLarge');

    let bitmap: ImageBitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        throw new Error('imageInvalid');
    }
    const { width, height } = bitmap;
    const scale = Math.min(1, BACKGROUND_MAX_SIZE.width / width, BACKGROUND_MAX_SIZE.height / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const g = canvas.getContext('2d');
    if (!g) throw new Error('imageInvalid');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    let blob: Blob | null = null;
    for (const quality of [0.85, 0.72, 0.6]) {
        blob = await encode(canvas, 'image/webp', quality);
        // Safari can't write WebP and hands back a PNG instead: use JPEG there.
        if (blob?.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', quality);
        if (blob && blob.size <= BACKGROUND_UPLOAD_MAX_BYTES) break;
    }
    if (!blob || blob.size > BACKGROUND_UPLOAD_MAX_BYTES) throw new Error('backgroundTooLarge');
    return { blob, url: URL.createObjectURL(blob), width, height, bytes: file.size, name: file.name };
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
