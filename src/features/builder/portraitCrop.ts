/** Side of a stored portrait in pixels, the size of the presets. */
const PORTRAIT_SIZE = 512;
const PORTRAIT_QUALITY = 0.85;
export const MAX_ZOOM = 4;

export interface ImageSize { width: number; height: number }
/** The square of the picture that is kept, in picture pixels. */
export interface Crop { x: number; y: number; side: number }

const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), Math.max(max, 0));

const place = ({ width, height }: ImageSize, x: number, y: number, side: number): Crop =>
    ({ x: clamp(x, width - side), y: clamp(y, height - side), side });

/** The largest square: centred, but at the top of a tall picture, where a standing figure has its face. */
export function initialCrop(size: ImageSize): Crop {
    const side = Math.min(size.width, size.height);
    return place(size, (size.width - side) / 2, 0, side);
}

/** Moves the crop, stopping at the edges. */
export const moveCrop = (size: ImageSize, crop: Crop, dx: number, dy: number): Crop =>
    place(size, crop.x + dx, crop.y + dy, crop.side);

/** Sets the zoom (1 is the largest square) around the centre of the crop. */
export function zoomCrop(size: ImageSize, crop: Crop, zoom: number): Crop {
    const side = Math.min(size.width, size.height) / zoom;
    const shift = (crop.side - side) / 2;
    return place(size, crop.x + shift, crop.y + shift, side);
}

/** Loads a picked file; rejects when the browser cannot read it as a picture. The caller revokes `src`. */
export async function loadPicture(file: File): Promise<HTMLImageElement> {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
        await img.decode();
        if (!img.naturalWidth || !img.naturalHeight) throw new Error('The picture has no size');
        return img;
    } catch (err) {
        URL.revokeObjectURL(img.src);
        throw err;
    }
}

/** The crop as a small data URL: WebP, or JPEG where the browser cannot write WebP (Safari). */
export function renderPortrait(img: HTMLImageElement, crop: Crop): string {
    const size = Math.max(1, Math.min(PORTRAIT_SIZE, Math.round(crop.side)));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.x, crop.y, crop.side, crop.side, 0, 0, size, size);
    const webp = canvas.toDataURL('image/webp', PORTRAIT_QUALITY);
    if (webp.startsWith('data:image/webp')) return webp;
    // JPEG has no transparency: without a backdrop it would turn black
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, size, size);
    return canvas.toDataURL('image/jpeg', PORTRAIT_QUALITY);
}
