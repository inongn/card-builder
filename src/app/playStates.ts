import type { CharacterId, CharacterSummary } from './characterRepository';
import type { SafeStorage } from './storage';
import { createStore } from './store';

/** All play states, as one JSON object of character id to state. */
export const PLAY_STATES_KEY = 'play_states';
/** Play states used to be saved one key per character name, so characters with the same name shared them. */
const LEGACY_PREFIX = 'play_state_';
const LEGACY_UNNAMED = 'character';

/** What a player tracks on the sheet: HP fields hold the typed text, `usedResources` the spent uses by resource key. */
export interface PlayState { currentHp: string; tempHp: string; usedResources: Record<string, number> }
/** `updatedAt` is when the player last changed it. */
export interface StoredPlayState extends PlayState { updatedAt: string }

export const EMPTY_PLAY_STATE: Readonly<PlayState> = Object.freeze({ currentHp: '', tempHp: '', usedResources: {} });

type States = Readonly<Record<string, StoredPlayState>>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseJson(raw: string | null): unknown {
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function normalize(raw: unknown): StoredPlayState | null {
    if (!isObject(raw)) return null;
    const text = (v: unknown): string => (typeof v === 'string' ? v : '');
    const used = isObject(raw.usedResources) ? Object.entries(raw.usedResources).filter((e): e is [string, number] => typeof e[1] === 'number') : [];
    return { currentHp: text(raw.currentHp), tempHp: text(raw.tempHp), usedResources: Object.fromEntries(used), updatedAt: text(raw.updatedAt) };
}

function parseStates(raw: string | null): States {
    const data = parseJson(raw);
    if (!isObject(data)) return {};
    return Object.fromEntries(Object.entries(data).flatMap(([id, v]) => {
        const state = normalize(v);
        return state ? [[id, state]] : [];
    }));
}

export interface PlayStateStore {
    /** Same reference until this character's state changes (usable as a store snapshot). */
    get(id: CharacterId | null): Readonly<PlayState> | StoredPlayState;
    update(id: CharacterId, updater: (prev: Readonly<PlayState>) => PlayState, now?: string): void;
    /** Gives `to` the state of `from`, when there is one. */
    copy(from: CharacterId, to: CharacterId): void;
    remove(id: CharacterId): void;
    /** Moves the states saved by character name to the characters that have that name. */
    adoptLegacy(characters: readonly Pick<CharacterSummary, 'id' | 'name' | 'recipe'>[], now?: string): void;
    /** Re-reads storage (after a `storage` event from another tab). */
    refresh(): void;
    subscribe(listener: () => void): () => void;
}

export function createPlayStateStore(storage: SafeStorage): PlayStateStore {
    const read = () => parseStates(storage.get(PLAY_STATES_KEY));
    const store = createStore<States>(read());

    function write(next: States): void {
        storage.set(PLAY_STATES_KEY, JSON.stringify(next));
        store.setState(next);
    }

    return {
        get: id => (id === null ? EMPTY_PLAY_STATE : store.getState()[String(id)] ?? EMPTY_PLAY_STATE),
        update(id, updater, now = new Date().toISOString()) {
            const states = store.getState();
            write({ ...states, [String(id)]: { ...updater(states[String(id)] ?? EMPTY_PLAY_STATE), updatedAt: now } });
        },
        copy(from, to) {
            const states = store.getState();
            const state = states[String(from)];
            if (state) write({ ...states, [String(to)]: state });
        },
        remove(id) {
            const { [String(id)]: removed, ...rest } = store.getState();
            if (removed) write(rest);
        },
        adoptLegacy(characters, now = new Date().toISOString()) {
            const adopted: Record<string, StoredPlayState> = {};
            const keys = new Set<string>();
            for (const { id, name, recipe } of characters) {
                // The old key used the typed name, which an unnamed character does not have (its summary shows a default).
                const typed = recipe.inputs.some(i => i.path.at(-1)?.id === 'name' && i.value);
                const key = LEGACY_PREFIX + (typed ? name : LEGACY_UNNAMED);
                const state = normalize(parseJson(storage.get(key)));
                if (!state) continue;
                keys.add(key);
                adopted[String(id)] = { ...state, updatedAt: now };
            }
            if (keys.size === 0) return;
            write({ ...adopted, ...store.getState() });
            keys.forEach(storage.remove);
        },
        refresh() { store.setState(read()); },
        subscribe: store.subscribe,
    };
}
