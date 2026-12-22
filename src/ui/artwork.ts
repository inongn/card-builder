import { isUploadedPortrait, portraits } from '../app/portraits';

// Cleans the ID coming from the component to be alphanumeric-only
export function cleanId(id: unknown): string {
    if (!id) return '';
    return String(id)
        .replace(/^species-|^class-|^bg-|^background-/i, '')
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase();
}

/** The URL of an asset path or uploaded portrait; empty when there is none (an upload that is not on this device). */
export function getAssetUrl(path: string | null | undefined): string {
    if (!path) return '';
    if (isUploadedPortrait(path)) return portraits.get(path) ?? '';
    if (path.startsWith('data:') || path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }
    let base = '/';
    try {
        if (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) {
            base = import.meta.env.BASE_URL;
        }
    } catch {
        // import.meta is unavailable outside Vite: keep the root base
    }

    if (base !== '/' && path.startsWith(base)) {
        return path;
    }

    const cleanPath = path.replace(/^\//, '');
    const prefix = base.endsWith('/') ? base : base + '/';
    return prefix + cleanPath;
}

export function getSpeciesArtwork(speciesId: string | null | undefined): string | null {
    const s = cleanId(speciesId);
    return s ? getAssetUrl(`/species/${s}.webp`) : null;
}

export function getClassArtwork(classId: string | null | undefined): string | null {
    const c = cleanId(classId);
    return c ? getAssetUrl(`/class/${c}.webp`) : null;
}

export function getSubclassArtwork(subclassId: string | null | undefined): string | null {
    const sc = cleanId(subclassId);
    return sc ? getAssetUrl(`/subclass/${sc}.webp`) : null;
}

export function getBackgroundArtwork(backgroundId: string | null | undefined): string | null {
    const b = cleanId(backgroundId);
    return b ? getAssetUrl(`/background/${b}.webp`) : null;
}
