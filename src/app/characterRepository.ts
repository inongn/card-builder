import type { Recipe } from '../engine/recipe';
import type { SafeStorage } from './storage';

export const SAVED_CHARACTERS_KEY = 'saved_characters';
export const SAVED_CHARACTERS_BACKUP_KEY = 'saved_characters_backup';
/** When each deleted character was deleted, by id, so that a copy elsewhere does not bring it back. */
export const DELETED_CHARACTERS_KEY = 'deleted_characters';
export const SAMPLE_ID_PREFIX = 'sample_';

export type CharacterId = string | number;

/** What the dashboard and storage know about a character. `recipe` is the source of truth. */
export interface CharacterSummary {
    id: CharacterId;
    name: string;
    class: string;
    classId: string;
    sub: string;
    subId: string;
    species: string;
    speciesId: string;
    background: string;
    backgroundId: string;
    level: number;
    image: string;
    recipe: Recipe;
    /** When the character was last saved. Playing it only moves `lastPlayed`. */
    timestamp: string;
    lastPlayed?: string;
}

export const isSampleId = (id: unknown): boolean => String(id).startsWith(SAMPLE_ID_PREFIX);

/** Newest first: `lastPlayed`, else `timestamp`. The one comparator. */
export function compareSummaries(a: Pick<CharacterSummary, 'lastPlayed' | 'timestamp'>, b: Pick<CharacterSummary, 'lastPlayed' | 'timestamp'>): number {
    const timeA = a.lastPlayed || a.timestamp || '';
    const timeB = b.lastPlayed || b.timestamp || '';
    return timeB.localeCompare(timeA);
}

type Meta = Record<string, unknown>;

/** The one summary builder (save, import). `character` is the built character (`meta` is read). */
export function toSummary(
    character: { meta?: Meta } | null | undefined,
    recipe: Recipe,
    opts: { id: CharacterId; now?: string; fallbackName?: string },
): CharacterSummary {
    const meta = (character?.meta ?? {}) as Meta;
    const text = (v: unknown, fallback = ''): string => (typeof v === 'string' && v ? v : fallback);
    const now = opts.now ?? new Date().toISOString();
    return {
        id: opts.id,
        name: text(meta.name, opts.fallbackName ?? 'Unnamed Character'),
        class: text(meta.class, 'Unknown Class'),
        classId: text(meta.classId),
        sub: text(meta.sub),
        subId: text(meta.subId),
        species: text(meta.species),
        speciesId: text(meta.speciesId),
        background: text(meta.background),
        backgroundId: text(meta.backgroundId),
        level: Number(meta.level) || 1,
        image: text(meta.image),
        recipe,
        timestamp: now,
        lastPlayed: now,
    };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function validRecipe(raw: unknown): Recipe | null {
    if (!isObject(raw) || !Array.isArray(raw.inputs) || !Array.isArray(raw.slots)) return null;
    const pathOk = (p: unknown) => Array.isArray(p) && p.every(s => isObject(s) && typeof s.id === 'string');
    return {
        inputs: raw.inputs.filter(i => isObject(i) && pathOk(i.path)) as Recipe['inputs'],
        slots: raw.slots.filter(s => isObject(s) && pathOk(s.path) && typeof s.propertyId === 'string') as Recipe['slots'],
    };
}

/** Normalises one stored entry (today's shapes lack `classId`, `subId`, ... in places); null when unusable. */
export function normalizeSummary(raw: unknown): CharacterSummary | null {
    if (!isObject(raw)) return null;
    const id = raw.id;
    if (!((typeof id === 'string' && id !== '') || (typeof id === 'number' && Number.isFinite(id)))) return null;
    const recipe = validRecipe(raw.recipe);
    if (!recipe) return null;
    const text = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
    const out: CharacterSummary = {
        id,
        name: text(raw.name, 'Unnamed Character'),
        class: text(raw.class, 'Unknown Class'),
        classId: text(raw.classId),
        sub: text(raw.sub),
        subId: text(raw.subId),
        species: text(raw.species),
        speciesId: text(raw.speciesId),
        background: text(raw.background),
        backgroundId: text(raw.backgroundId),
        level: Number(raw.level) || 1,
        image: text(raw.image),
        recipe,
        timestamp: text(raw.timestamp),
    };
    if (typeof raw.lastPlayed === 'string' && raw.lastPlayed) out.lastPlayed = raw.lastPlayed;
    return out;
}

/** Parses the stored blob. `corrupt` is true when the text is not a JSON array. */
export function parseSummaries(raw: string | null): { list: CharacterSummary[]; corrupt: boolean } {
    if (raw === null || raw === '') return { list: [], corrupt: false };
    let data: unknown;
    try {
        data = JSON.parse(raw);
    } catch {
        return { list: [], corrupt: true };
    }
    if (!Array.isArray(data)) return { list: [], corrupt: true };
    const seen = new Set<CharacterId>();
    const list: CharacterSummary[] = [];
    for (const entry of data) {
        const s = normalizeSummary(entry);
        if (!s || seen.has(s.id)) continue;
        seen.add(s.id);
        list.push(s);
    }
    return { list, corrupt: false };
}

function parseDeletions(raw: string | null): Record<string, string> {
    if (!raw) return {};
    try {
        const data: unknown = JSON.parse(raw);
        return isObject(data) ? Object.fromEntries(Object.entries(data).filter((e): e is [string, string] => typeof e[1] === 'string')) : {};
    } catch {
        return {};
    }
}

export interface CharacterRepository {
    /** Sorted, validated, immutable list. Same reference until something changes (usable as a store snapshot). */
    list(): readonly CharacterSummary[];
    get(id: CharacterId): CharacterSummary | undefined;
    upsert(summary: CharacterSummary): void;
    remove(id: CharacterId, now?: string): void;
    /** Sets `lastPlayed` to now; false when the id is unknown. */
    touchLastPlayed(id: CharacterId, now?: string): boolean;
    /** Removes every stored character. */
    clear(now?: string): void;
    /** Deleted characters: id to deletion time. A character saved again under its id leaves the list. */
    deletions(): Readonly<Record<string, string>>;
    /** Re-reads storage (e.g. after a `storage` event from another tab). */
    refresh(): void;
    subscribe(listener: () => void): () => void;
}

export function createCharacterRepository(storage: SafeStorage): CharacterRepository {
    let cache: readonly CharacterSummary[] | null = null;
    const listeners = new Set<() => void>();

    const emit = () => { for (const l of [...listeners]) l(); };

    const persist = (list: readonly CharacterSummary[]) => { storage.set(SAVED_CHARACTERS_KEY, JSON.stringify(list)); };

    function load(): readonly CharacterSummary[] {
        const raw = storage.get(SAVED_CHARACTERS_KEY);
        const { list, corrupt } = parseSummaries(raw);
        if (corrupt && raw !== null && storage.get(SAVED_CHARACTERS_BACKUP_KEY) === null) storage.set(SAVED_CHARACTERS_BACKUP_KEY, raw);
        return Object.freeze([...list].sort(compareSummaries));
    }

    const current = (): readonly CharacterSummary[] => (cache ??= load());

    function write(next: CharacterSummary[]): void {
        cache = Object.freeze([...next].sort(compareSummaries));
        persist(cache);
        emit();
    }

    const deletions = () => parseDeletions(storage.get(DELETED_CHARACTERS_KEY));

    function markDeleted(ids: readonly CharacterId[], now: string): void {
        if (ids.length === 0) return;
        storage.set(DELETED_CHARACTERS_KEY, JSON.stringify({ ...deletions(), ...Object.fromEntries(ids.map(id => [String(id), now])) }));
    }

    function unmarkDeleted(id: CharacterId): void {
        const { [String(id)]: marked, ...rest } = deletions();
        if (marked !== undefined) storage.set(DELETED_CHARACTERS_KEY, JSON.stringify(rest));
    }

    return {
        list: current,
        get: id => current().find(c => c.id === id),
        upsert(summary) {
            const s = normalizeSummary(summary);
            if (!s || isSampleId(s.id)) return;
            unmarkDeleted(s.id);
            write([...current().filter(c => c.id !== s.id), s]);
        },
        remove(id, now = new Date().toISOString()) {
            if (!current().some(c => c.id === id)) return;
            markDeleted([id], now);
            write(current().filter(c => c.id !== id));
        },
        touchLastPlayed(id, now = new Date().toISOString()) {
            const found = current().find(c => c.id === id);
            if (!found) return false;
            write(current().map(c => (c.id === id ? { ...c, lastPlayed: now } : c)));
            return true;
        },
        clear(now = new Date().toISOString()) {
            markDeleted(current().map(c => c.id), now);
            write([]);
        },
        deletions,
        refresh() { cache = null; emit(); },
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
    };
}
