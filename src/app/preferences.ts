import type { SafeStorage } from './storage';
import { appStorage } from './storage';
import { createStore, useStoreSelector } from './store';

export const KEYS = {
    sampleCharactersEnabled: 'sample_characters_enabled',
    useActivitySheet: 'use_activity_sheet',
    printLayoutMode: 'print_layout_mode',
    sampleState: 'sample_state',
    extractedColorPrefix: 'extracted_color_',
} as const;

export type PrintLayoutMode = 'compact' | 'ultra-compact';

export interface Preferences {
    sampleCharactersEnabled: boolean;
    /** Default true; only the literal string 'false' turns it off. */
    useActivitySheet: boolean;
    printLayoutMode: PrintLayoutMode;
}

/** Per-sample state that used to be written into the persisted sample copies. Samples themselves are not stored. */
export interface SampleState {
    /** Timestamp samples sort by until they are played. */
    since: string;
    lastPlayed: Record<string, string>;
    /** Samples deleted by the user since samples were last enabled. */
    removed: string[];
}

export interface PreferencesStore {
    get(): Preferences;
    subscribe(listener: () => void): () => void;
    setSampleCharactersEnabled(value: boolean): void;
    setUseActivitySheet(value: boolean): void;
    setPrintLayoutMode(value: PrintLayoutMode): void;
    getSampleState(): SampleState | null;
    setSampleState(state: SampleState): void;
    getExtractedColor(url: string): string | null;
    setExtractedColor(url: string, color: string): void;
}

function readSampleState(raw: string | null): SampleState | null {
    if (!raw) return null;
    try {
        const v = JSON.parse(raw) as Partial<SampleState> | null;
        if (!v || typeof v !== 'object' || typeof v.since !== 'string') return null;
        const lastPlayed: Record<string, string> = {};
        if (v.lastPlayed && typeof v.lastPlayed === 'object') {
            for (const [k, t] of Object.entries(v.lastPlayed)) if (typeof t === 'string') lastPlayed[k] = t;
        }
        const removed = Array.isArray(v.removed) ? v.removed.filter((x): x is string => typeof x === 'string') : [];
        return { since: v.since, lastPlayed, removed };
    } catch {
        return null;
    }
}

export function createPreferences(storage: SafeStorage): PreferencesStore {
    const read = (): Preferences => ({
        sampleCharactersEnabled: storage.get(KEYS.sampleCharactersEnabled) === 'true',
        useActivitySheet: storage.get(KEYS.useActivitySheet) !== 'false',
        printLayoutMode: storage.get(KEYS.printLayoutMode) === 'ultra-compact' ? 'ultra-compact' : 'compact',
    });
    const store = createStore<Preferences>(read());
    const colors = new Map<string, string>();

    const patch = (key: string, value: string, next: Partial<Preferences>) => {
        storage.set(key, value);
        store.setState(prev => ({ ...prev, ...next }));
    };

    return {
        get: store.getState,
        subscribe: store.subscribe,
        setSampleCharactersEnabled: v => patch(KEYS.sampleCharactersEnabled, String(v), { sampleCharactersEnabled: v }),
        setUseActivitySheet: v => patch(KEYS.useActivitySheet, String(v), { useActivitySheet: v }),
        setPrintLayoutMode: v => patch(KEYS.printLayoutMode, v, { printLayoutMode: v }),
        getSampleState: () => readSampleState(storage.get(KEYS.sampleState)),
        setSampleState: state => { storage.set(KEYS.sampleState, JSON.stringify(state)); },
        getExtractedColor(url) {
            return colors.get(url) ?? storage.get(KEYS.extractedColorPrefix + url) ?? null;
        },
        setExtractedColor(url, color) {
            colors.set(url, color);
            storage.set(KEYS.extractedColorPrefix + url, color);
        },
    };
}

export const preferences = createPreferences(appStorage);

export function usePreference<S>(selector: (p: Preferences) => S): S {
    return useStoreSelector({ getState: preferences.get, subscribe: preferences.subscribe }, selector);
}
