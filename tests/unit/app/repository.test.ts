import { describe, expect, it, vi } from 'vitest';
import {
  compareSummaries, createCharacterRepository, parseSummaries, toSummary,
  SAVED_CHARACTERS_BACKUP_KEY, SAVED_CHARACTERS_KEY,
} from '../../../src/app/characterRepository';
import type { CharacterSummary } from '../../../src/app/characterRepository';
import { createSafeStorage } from '../../../src/app/storage';
import type { KeyValueStorage } from '../../../src/app/storage';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
const throwing: KeyValueStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('quota'); },
  removeItem() { throw new Error('denied'); },
};

const recipe = { inputs: [{ path: [{ id: 'name' }], value: 'X' }], slots: [{ path: [{ id: 'cls' }], propertyId: 'wiz' }] };
const meta = { name: 'Blair', class: 'Wizard', classId: 'wizard', sub: 'Evoker', subId: 'evoker', species: 'Elf', speciesId: 'elf', background: 'Sage', backgroundId: 'sage', level: 8, image: 'a.webp' };
const summary = (id: string | number, extra: Partial<CharacterSummary> = {}): CharacterSummary =>
  ({ ...toSummary({ meta }, recipe, { id, now: '2025-01-01T00:00:00.000Z' }), ...extra });

function repo(initial?: unknown) {
  const mem = new MemoryStorage();
  if (initial !== undefined) mem.setItem(SAVED_CHARACTERS_KEY, typeof initial === 'string' ? initial : JSON.stringify(initial));
  return { mem, r: createCharacterRepository(createSafeStorage(mem)) };
}
const stored = (mem: MemoryStorage) => JSON.parse(mem.getItem(SAVED_CHARACTERS_KEY)!) as CharacterSummary[];

describe('toSummary and comparator', () => {
  it('builds one shape with defaults for missing meta', () => {
    expect(toSummary({ meta: {} }, recipe, { id: 1, now: 't' })).toMatchObject({ name: 'Unnamed Character', class: 'Unknown Class', level: 1, sub: '', classId: '', timestamp: 't', lastPlayed: 't' });
    expect(toSummary(null, recipe, { id: 1, fallbackName: 'Imported Character' }).name).toBe('Imported Character');
    expect(summary(7)).toMatchObject({ id: 7, name: 'Blair', classId: 'wizard', speciesId: 'elf', backgroundId: 'sage', level: 8 });
  });

  it('sorts by lastPlayed else timestamp, newest first', () => {
    const a = { timestamp: '2025-01-01' };
    const b = { timestamp: '2024-01-01', lastPlayed: '2025-06-01' };
    const c = { timestamp: '2025-03-01' };
    expect([a, b, c].sort(compareSummaries)).toEqual([b, c, a]);
  });
});

describe('characterRepository', () => {
  it('remembers when characters were deleted, until they are saved again', () => {
    const { r, mem } = repo([summary(1), summary('b'), summary(3)]);
    expect(r.deletions()).toEqual({});
    r.remove(1, 't1');
    r.remove(99, 't1');
    r.clear('t2');
    expect(createCharacterRepository(createSafeStorage(mem)).deletions()).toEqual({ 1: 't1', b: 't2', 3: 't2' });
    r.upsert(summary(1));
    expect(r.deletions()).toEqual({ b: 't2', 3: 't2' });
  });

  it('lists empty when nothing is stored', () => {
    expect(repo().r.list()).toEqual([]);
  });

  it('upserts (insert then replace), sorts, persists and notifies', () => {
    const { r, mem } = repo();
    const fn = vi.fn();
    r.subscribe(fn);
    r.upsert(summary(1, { lastPlayed: '2025-01-01' }));
    r.upsert(summary(2, { lastPlayed: '2025-02-01' }));
    expect(r.list().map(c => c.id)).toEqual([2, 1]);
    r.upsert(summary(1, { lastPlayed: '2025-03-01', name: 'Renamed' }));
    expect(r.list().map(c => [c.id, c.name])).toEqual([[1, 'Renamed'], [2, 'Blair']]);
    expect(stored(mem).map(c => c.id)).toEqual([1, 2]);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('list() is referentially stable until a change', () => {
    const { r } = repo([summary(1)]);
    expect(r.list()).toBe(r.list());
    const before = r.list();
    r.remove(1);
    expect(r.list()).not.toBe(before);
  });

  it('get, remove and touchLastPlayed', () => {
    const { r } = repo([summary(1, { lastPlayed: '2025-01-01' }), summary(2, { lastPlayed: '2025-02-01' })]);
    expect(r.get(1)?.name).toBe('Blair');
    expect(r.get(99)).toBeUndefined();
    expect(r.touchLastPlayed(1, '2025-09-09')).toBe(true);
    expect(r.list()[0].id).toBe(1);
    expect(r.list()[0].lastPlayed).toBe('2025-09-09');
    expect(r.touchLastPlayed(99)).toBe(false);
    r.remove(2);
    r.remove(99);
    expect(r.list().map(c => c.id)).toEqual([1]);
  });

  it('refuses to store samples', () => {
    const { r } = repo();
    r.upsert(summary('sample_wizard_evoker'));
    expect(r.list()).toEqual([]);
  });

  it('clear empties the list', () => {
    const { r, mem } = repo([summary(1)]);
    r.clear();
    expect(r.list()).toEqual([]);
    expect(stored(mem)).toEqual([]);
  });

  it('refresh re-reads storage', () => {
    const { r, mem } = repo([summary(1)]);
    expect(r.list()).toHaveLength(1);
    mem.setItem(SAVED_CHARACTERS_KEY, JSON.stringify([summary(1), summary(2)]));
    r.refresh();
    expect(r.list()).toHaveLength(2);
  });
});

describe('reading legacy and corrupt data', () => {
  it('tolerates summaries without classId/subId/speciesId/lastPlayed and bad field types', () => {
    const legacy = [
      { id: 10, name: 'Old', class: 'Fighter', sub: '', species: 'Human', background: '', level: 3, image: '', recipe, timestamp: '2024-01-01' },
      { id: 11, name: 5, class: null, level: 'x', recipe, timestamp: 7 },
    ];
    const { list } = parseSummaries(JSON.stringify(legacy));
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ id: 10, classId: '', subId: '', speciesId: '', backgroundId: '', level: 3 });
    expect(list[0].lastPlayed).toBeUndefined();
    expect(list[1]).toMatchObject({ id: 11, name: 'Unnamed Character', class: 'Unknown Class', level: 1, timestamp: '' });
  });

  it('drops unusable entries and duplicate ids, filters broken recipe entries', () => {
    const raw = [
      null, 'x', 4, [],
      { id: '', recipe },
      { id: 1 },
      { id: 2, recipe: { inputs: 'nope', slots: [] } },
      { id: 3, recipe: { inputs: [{ path: 'bad' }, { path: [{ id: 'a' }], value: 1 }], slots: [{ path: [{ id: 's' }] }, { path: [{ id: 's' }], propertyId: 'p' }] } },
      { id: 3, name: 'dup', recipe },
      { id: null, recipe },
    ];
    const { list, corrupt } = parseSummaries(JSON.stringify(raw));
    expect(corrupt).toBe(false);
    expect(list.map(c => c.id)).toEqual([3]);
    expect(list[0].recipe).toEqual({ inputs: [{ path: [{ id: 'a' }], value: 1 }], slots: [{ path: [{ id: 's' }], propertyId: 'p' }] });
  });

  it('treats unparsable and non-array blobs as empty, backing up the raw text once', () => {
    for (const raw of ['{not json', '{"a":1}', '"str"']) {
      const { r, mem } = repo(raw);
      expect(r.list()).toEqual([]);
      expect(mem.getItem(SAVED_CHARACTERS_BACKUP_KEY)).toBe(raw);
      r.upsert(summary(1));
      expect(r.list()).toHaveLength(1);
      expect(mem.getItem(SAVED_CHARACTERS_BACKUP_KEY)).toBe(raw);
    }
  });
});

describe('storage that throws', () => {
  it('reads as empty and keeps working in memory', () => {
    const r = createCharacterRepository(createSafeStorage(throwing));
    expect(r.list()).toEqual([]);
    r.upsert(summary(1));
    r.upsert(summary(2, { lastPlayed: '2026-01-01' }));
    expect(r.list().map(c => c.id)).toEqual([2, 1]);
    r.remove(1);
    expect(r.list().map(c => c.id)).toEqual([2]);
  });

  it('survives a missing storage object', () => {
    const r = createCharacterRepository(createSafeStorage(null));
    r.upsert(summary(1));
    expect(r.get(1)?.name).toBe('Blair');
  });

  it('a failed write is served back by a fresh repository over the same safe storage', () => {
    const safe = createSafeStorage({ ...throwing, getItem: () => null });
    createCharacterRepository(safe).upsert(summary(5));
    expect(createCharacterRepository(safe).list().map(c => c.id)).toEqual([5]);
  });
});
