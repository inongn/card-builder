import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Recipe } from '../engine/recipe';
import type { CharacterRepository, CharacterSummary } from './characterRepository';
import { compareSummaries, isSampleId } from './characterRepository';
import type { PreferencesStore, SampleState } from './preferences';
import { preferences } from './preferences';
import { characterRepository } from './repositories';
import { createStore } from './store';

/** A sample as shipped in `data/sampleCharacters.js`. */
export interface SampleSource {
    id: string;
    name: string;
    class: string;
    sub?: string;
    subId?: string;
    species: string;
    background?: string;
    level: number;
    image?: string;
    recipe: Recipe;
}

/** Summaries for the dashboard. Pure: same inputs, same list. */
export function sampleSummaries(samples: readonly SampleSource[], state: SampleState): CharacterSummary[] {
    const removed = new Set(state.removed);
    return samples
        .filter(sc => !removed.has(sc.id))
        .map(sc => ({
            id: sc.id,
            name: sc.name,
            class: sc.class,
            classId: '',
            sub: sc.sub || '',
            subId: sc.subId || '',
            species: sc.species,
            speciesId: '',
            background: sc.background || '',
            backgroundId: '',
            level: sc.level,
            image: sc.image || '',
            recipe: sc.recipe,
            timestamp: state.since,
            ...(state.lastPlayed[sc.id] ? { lastPlayed: state.lastPlayed[sc.id] } : {}),
        }));
}

/** User characters first, then samples, newest first (stable: ties keep user characters ahead). */
export function mergeCharacterLists(user: readonly CharacterSummary[], samples: readonly CharacterSummary[]): CharacterSummary[] {
    return [...user, ...samples].sort(compareSummaries);
}

/** Current sample state; created on first use, seeded from entries earlier versions persisted in `saved_characters`. */
export function ensureSampleState(prefs: Pick<PreferencesStore, 'getSampleState' | 'setSampleState'>, repo: Pick<CharacterRepository, 'takeLegacySamples'>, now = new Date().toISOString()): SampleState {
    const legacy = repo.takeLegacySamples();
    const existing = prefs.getSampleState();
    if (existing && legacy.length === 0) return existing;
    const state: SampleState = existing ?? { since: now, lastPlayed: {}, removed: [] };
    if (legacy.length > 0) {
        if (!existing) {
            const stamps = legacy.map(c => c.timestamp).filter(Boolean).sort();
            if (stamps[0]) state.since = stamps[0];
        }
        for (const c of legacy) if (c.lastPlayed && !state.lastPlayed[String(c.id)]) state.lastPlayed[String(c.id)] = c.lastPlayed;
    }
    prefs.setSampleState(state);
    return state;
}

// ---- Runtime wiring (lazy sample data, state in preferences)

const loaded = createStore<{ samples: readonly SampleSource[] | null; state: SampleState | null }>({ samples: null, state: null });
let loading: Promise<void> | null = null;

function loadSamples(): Promise<void> {
    loading ??= import('../data/sampleCharacters.js').then(({ SAMPLE_CHARACTERS }) => {
        loaded.setState({ samples: SAMPLE_CHARACTERS as SampleSource[], state: ensureSampleState(preferences, characterRepository) });
    });
    return loading;
}

function updateState(fn: (s: SampleState) => SampleState): void {
    const state = fn(loaded.getState().state ?? ensureSampleState(preferences, characterRepository));
    preferences.setSampleState(state);
    loaded.setState(prev => ({ ...prev, state }));
}

export const samples = {
    /** Enables samples (fresh: none removed). */
    async enable(): Promise<void> {
        await loadSamples();
        updateState(s => ({ ...s, removed: [] }));
        preferences.setSampleCharactersEnabled(true);
    },
    disable(): void {
        preferences.setSampleCharactersEnabled(false);
    },
    touch(id: string, now = new Date().toISOString()): void {
        updateState(s => ({ ...s, lastPlayed: { ...s.lastPlayed, [id]: now } }));
    },
    remove(id: string): void {
        updateState(s => (s.removed.includes(id) ? s : { ...s, removed: [...s.removed, id] }));
    },
    getSource(): readonly SampleSource[] {
        return loaded.getState().samples ?? [];
    },
};

/** The dashboard list: stored characters plus, when enabled, the samples. */
export function useCharacterList(): CharacterSummary[] {
    const stored = useSyncExternalStore(characterRepository.subscribe, characterRepository.list, characterRepository.list);
    const enabled = useSyncExternalStore(preferences.subscribe, () => preferences.get().sampleCharactersEnabled);
    const { samples: source, state } = useSyncExternalStore(loaded.subscribe, loaded.getState);
    useEffect(() => { if (enabled) void loadSamples(); }, [enabled]);
    return useMemo(
        () => (enabled && source && state ? mergeCharacterLists(stored, sampleSummaries(source, state)) : [...stored]),
        [stored, enabled, source, state],
    );
}

export { isSampleId };
