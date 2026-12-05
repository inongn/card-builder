import { describe, expect, it, vi } from 'vitest';
import { createPreferences, KEYS } from '../../../src/app/preferences';
import { createSafeStorage } from '../../../src/app/storage';
import type { KeyValueStorage } from '../../../src/app/storage';
import { createCharacterRepository, SAVED_CHARACTERS_KEY } from '../../../src/app/characterRepository';
import { ensureSampleState, mergeCharacterLists, sampleSummaries } from '../../../src/app/samples';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
const make = (seed: Record<string, string> = {}) => {
  const mem = new MemoryStorage();
  for (const [k, v] of Object.entries(seed)) mem.setItem(k, v);
  return { mem, prefs: createPreferences(createSafeStorage(mem)) };
};

describe('preferences', () => {
  it('has the defaults', () => {
    expect(make().prefs.get()).toEqual({ sampleCharactersEnabled: false, printOrientation: 'landscape' });
  });

  it('reads the persisted values and maps the pre-orientation print layout key', () => {
    expect(make({ sample_characters_enabled: 'true', print_orientation: 'portrait' }).prefs.get())
      .toEqual({ sampleCharactersEnabled: true, printOrientation: 'portrait' });
    expect(make({ print_layout_mode: 'ultra-compact' }).prefs.get().printOrientation).toBe('portrait');
    expect(make({ print_layout_mode: 'compact' }).prefs.get().printOrientation).toBe('landscape');
    // The new key wins over the old one.
    expect(make({ print_layout_mode: 'ultra-compact', print_orientation: 'landscape' }).prefs.get().printOrientation).toBe('landscape');
  });

  it('ignores unknown values', () => {
    const { prefs } = make({ print_orientation: 'huge', print_layout_mode: 'huge', sample_characters_enabled: 'yes' });
    expect(prefs.get()).toEqual({ sampleCharactersEnabled: false, printOrientation: 'landscape' });
  });

  it('writes the same string formats, updates state and notifies', () => {
    const { prefs, mem } = make();
    const fn = vi.fn();
    prefs.subscribe(fn);
    prefs.setSampleCharactersEnabled(true);
    prefs.setPrintOrientation('portrait');
    expect(mem.getItem(KEYS.sampleCharactersEnabled)).toBe('true');
    expect(mem.getItem(KEYS.printOrientation)).toBe('portrait');
    expect(mem.getItem(KEYS.legacyPrintLayoutMode)).toBeNull();
    expect(prefs.get()).toEqual({ sampleCharactersEnabled: true, printOrientation: 'portrait' });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('stores extracted colours under the legacy key', () => {
    const { prefs, mem } = make({ extracted_color_u1: '#112233' });
    expect(prefs.getExtractedColor('u1')).toBe('#112233');
    expect(prefs.getExtractedColor('u2')).toBeNull();
    prefs.setExtractedColor('u2', '#abcdef');
    expect(mem.getItem('extracted_color_u2')).toBe('#abcdef');
  });

  it('degrades to memory when storage throws', () => {
    const bad: KeyValueStorage = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
    const prefs = createPreferences(createSafeStorage(bad));
    expect(prefs.get().printOrientation).toBe('landscape');
    prefs.setPrintOrientation('portrait');
    expect(prefs.get().printOrientation).toBe('portrait');
    prefs.setExtractedColor('u', '#fff');
    expect(prefs.getExtractedColor('u')).toBe('#fff');
    prefs.setSampleState({ since: 's', lastPlayed: {}, removed: [] });
    expect(prefs.getSampleState()).toEqual({ since: 's', lastPlayed: {}, removed: [] });
  });

  it('sample state round-trips and rejects garbage', () => {
    const { prefs } = make();
    expect(prefs.getSampleState()).toBeNull();
    prefs.setSampleState({ since: 't', lastPlayed: { a: 'x' }, removed: ['b'] });
    expect(prefs.getSampleState()).toEqual({ since: 't', lastPlayed: { a: 'x' }, removed: ['b'] });
    for (const raw of ['{', 'null', '{"since":1}']) expect(make({ sample_state: raw }).prefs.getSampleState()).toBeNull();
    expect(make({ sample_state: '{"since":"t","lastPlayed":{"a":3,"b":"y"},"removed":[1,"c"]}' }).prefs.getSampleState()).toEqual({ since: 't', lastPlayed: { b: 'y' }, removed: ['c'] });
  });
});

describe('samples (not persisted)', () => {
  const recipe = { inputs: [], slots: [] };
  const src = (id: string) => ({ id, name: id, class: 'Wizard', species: 'Elf', level: 8, recipe });
  const state = { since: '2025-01-01T00:00:00.000Z', lastPlayed: { s2: '2025-02-02T00:00:00.000Z' }, removed: ['s3'] };

  it('summaries use the since stamp and per-sample lastPlayed, and skip removed', () => {
    const out = sampleSummaries([src('s1'), src('s2'), src('s3')], state);
    expect(out.map(c => c.id)).toEqual(['s1', 's2']);
    expect(out[0].timestamp).toBe(state.since);
    expect(out[0].lastPlayed).toBeUndefined();
    expect(out[1].lastPlayed).toBe('2025-02-02T00:00:00.000Z');
  });

  it('merge keeps user characters ahead of samples on ties and sorts the rest', () => {
    const user = { ...sampleSummaries([src('u')], state)[0], id: 1, timestamp: state.since };
    const merged = mergeCharacterLists([user], sampleSummaries([src('s1'), src('s2')], state));
    expect(merged.map(c => c.id)).toEqual(['s2', 1, 's1']);
  });

  it('migrates legacy persisted samples into sample state exactly once', () => {
    const mem = new MemoryStorage();
    const entry = (id: string, timestamp: string, lastPlayed?: string) => ({ id, name: id, class: 'Wizard', species: '', level: 1, image: '', recipe, timestamp, ...(lastPlayed ? { lastPlayed } : {}) });
    mem.setItem(SAVED_CHARACTERS_KEY, JSON.stringify([entry('sample_a', '2024-05-01T00:00:00.000Z', '2024-06-01T00:00:00.000Z'), entry('sample_b', '2024-04-01T00:00:00.000Z')]));
    const safe = createSafeStorage(mem);
    const repo = createCharacterRepository(safe);
    const prefs = createPreferences(safe);
    const s = ensureSampleState(prefs, repo, '2030-01-01T00:00:00.000Z');
    expect(s).toEqual({ since: '2024-04-01T00:00:00.000Z', lastPlayed: { sample_a: '2024-06-01T00:00:00.000Z' }, removed: [] });
    expect(prefs.getSampleState()).toEqual(s);
    expect(JSON.parse(mem.getItem(SAVED_CHARACTERS_KEY)!)).toEqual([]);
    expect(ensureSampleState(prefs, repo, '2031-01-01T00:00:00.000Z')).toEqual(s);
  });

  it('fresh install: since is now', () => {
    const safe = createSafeStorage(new MemoryStorage());
    const s = ensureSampleState(createPreferences(safe), createCharacterRepository(safe), '2030-01-01T00:00:00.000Z');
    expect(s.since).toBe('2030-01-01T00:00:00.000Z');
  });
});
