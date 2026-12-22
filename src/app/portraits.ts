import type { Recipe } from '../engine/recipe';
import type { SafeStorage } from './storage';
import { appStorage } from './storage';

/** All uploaded portraits, as one JSON object of id to data URL. Characters hold a reference (`upload:<id>`), never the picture. */
export const PORTRAITS_KEY = 'uploaded_portraits';
const REF_PREFIX = 'upload:';
type PortraitRef = `${typeof REF_PREFIX}${string}`;

/** Browsers give a site about 5M characters of storage: portraits stop here so saved characters always have room. */
export const MAX_PORTRAITS_LENGTH = 3_500_000;
/** An unreferenced upload this recent may belong to a character still being edited, here or in another tab. */
const UNSAVED_GRACE_MS = 24 * 60 * 60 * 1000;

type Pictures = Record<string, string>;

export const isUploadedPortrait = (image: unknown): image is PortraitRef => typeof image === 'string' && image.startsWith(REF_PREFIX);

/** The id behind a reference. */
export const portraitId = (ref: string): string => ref.slice(REF_PREFIX.length);

/** The recipe without its uploaded portrait, which a share code can't carry. */
export function withoutUploadedPortrait<R extends Pick<Recipe, 'inputs'>>(recipe: R): R {
    return { ...recipe, inputs: recipe.inputs.filter(i => !isUploadedPortrait(i.value)) };
}

function parse(raw: string | null): Pictures {
    if (!raw) return {};
    try {
        const data: unknown = JSON.parse(raw);
        if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
        return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/')));
    } catch {
        return {};
    }
}

export interface PortraitStore {
    /** The picture behind a reference; null when it is not on this device. */
    get(ref: string): string | null;
    /** Stores a picture and returns its reference; null when there is no room for it. */
    add(dataUrl: string, now?: number): string | null;
    /** Stores a picture from another device under the reference it has there; false when there is no room for it. */
    put(ref: string, dataUrl: string): boolean;
    remove(ref: string): void;
    /** Drops the pictures no character uses, except recent ones. */
    prune(usedRefs: Iterable<string>, now?: number): void;
    /** Re-reads storage (after a `storage` event from another tab). */
    refresh(): void;
}

export function createPortraitStore(storage: SafeStorage): PortraitStore {
    let cache: Pictures | null = null;
    const current = (): Pictures => (cache ??= parse(storage.get(PORTRAITS_KEY)));

    function write(next: Pictures): boolean {
        const raw = JSON.stringify(next);
        if (raw.length > MAX_PORTRAITS_LENGTH) return false;
        const previous = storage.get(PORTRAITS_KEY);
        if (!storage.set(PORTRAITS_KEY, raw)) {
            // Held in memory only, so it would be lost on reload: put back what was stored.
            storage.remove(PORTRAITS_KEY);
            if (previous !== null) storage.set(PORTRAITS_KEY, previous);
            return false;
        }
        cache = next;
        return true;
    }

    return {
        get: ref => current()[portraitId(ref)] ?? null,
        add(dataUrl, now = Date.now()) {
            const id = `${now}-${Math.random().toString(36).slice(2, 10)}`;
            return write({ ...current(), [id]: dataUrl }) ? REF_PREFIX + id : null;
        },
        put: (ref, dataUrl) => dataUrl.startsWith('data:image/') && write({ ...current(), [portraitId(ref)]: dataUrl }),
        remove(ref) {
            const { [portraitId(ref)]: removed, ...rest } = current();
            if (removed !== undefined) write(rest);
        },
        prune(usedRefs, now = Date.now()) {
            const used = new Set([...usedRefs].map(portraitId));
            const entries = Object.entries(current());
            const kept = entries.filter(([id]) => used.has(id) || now - parseInt(id, 10) < UNSAVED_GRACE_MS);
            if (kept.length < entries.length) write(Object.fromEntries(kept));
        },
        refresh() { cache = null; },
    };
}

/** The app-wide portraits over `localStorage`. */
export const portraits = createPortraitStore(appStorage);

// Another tab added or removed a portrait.
if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
        if (e.key === null || e.key === PORTRAITS_KEY) portraits.refresh();
    });
}
