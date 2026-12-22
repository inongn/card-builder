import { describe, expect, it, vi } from 'vitest';
import { createPlayStateStore, EMPTY_PLAY_STATE, PLAY_STATES_KEY } from '../../../src/app/playStates';
import { createSafeStorage } from '../../../src/app/storage';

const hp = (currentHp: string) => ({ currentHp, tempHp: '', usedResources: {} });
const character = (id: string | number, name: string) => ({ id, name, recipe: { inputs: [{ path: [{ id: 'origin' }, { id: 'name' }], value: name }], slots: [] } });
const unnamed = (id: string | number) => ({ id, name: 'Unnamed Character', recipe: { inputs: [], slots: [] } });

function setup(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const inner = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
  return { data, open: () => createPlayStateStore(createSafeStorage(inner)) };
}

describe('play states', () => {
  it('keeps one state per character, with its change time, across a reload', () => {
    const { open } = setup();
    const store = open();
    const fn = vi.fn();
    store.subscribe(fn);
    store.update(1, prev => ({ ...prev, currentHp: '12', usedResources: { rage: 2 } }), 't1');
    const first = store.get(1);
    store.update('2', () => hp('30'), 't2');
    expect(fn).toHaveBeenCalledTimes(2);
    expect(store.get(1)).toBe(first);
    expect(open().get(1)).toEqual({ currentHp: '12', tempHp: '', usedResources: { rage: 2 }, updatedAt: 't1' });
    expect(open().get(2)).toMatchObject({ currentHp: '30', updatedAt: 't2' });
    expect(store.get(3)).toBe(EMPTY_PLAY_STATE);
    expect(store.get(null)).toBe(EMPTY_PLAY_STATE);
  });

  it('copies and removes', () => {
    const { open } = setup();
    const store = open();
    store.update('sample_x', () => hp('5'));
    store.copy('sample_x', 9);
    store.copy('nobody', 10);
    store.remove('sample_x');
    expect(store.get('sample_x')).toBe(EMPTY_PLAY_STATE);
    expect(open().get(9)).toMatchObject(hp('5'));
    expect(open().get(10)).toBe(EMPTY_PLAY_STATE);
  });

  it('adopts the states saved by name once, for every character with that name', () => {
    const { data, open } = setup({ play_state_Blair: hp('7'), play_state_character: hp('3'), play_state_Other: hp('1') });
    const store = open();
    store.update(4, () => hp('40'), 't');
    store.adoptLegacy([character(1, 'Blair'), character(2, 'Blair'), unnamed(3), character(4, 'Blair'), character(5, 'New')], 'now');
    expect(store.get(1)).toEqual({ ...hp('7'), updatedAt: 'now' });
    expect(store.get(2)).toMatchObject(hp('7'));
    expect(store.get(3)).toMatchObject(hp('3'));
    expect(store.get(4)).toMatchObject(hp('40'));
    expect(store.get(5)).toBe(EMPTY_PLAY_STATE);
    expect([...data.keys()].sort()).toEqual([PLAY_STATES_KEY, 'play_state_Other'].sort());
    store.update(1, () => hp('6'));
    const reloaded = open();
    reloaded.adoptLegacy([character(1, 'Blair')]);
    expect(reloaded.get(1)).toMatchObject(hp('6'));
  });

  it('survives malformed storage', () => {
    for (const bad of ['{nope', '[]', 'null']) expect(setup({ [PLAY_STATES_KEY]: bad }).open().get(1)).toBe(EMPTY_PLAY_STATE);
    const store = setup({ [PLAY_STATES_KEY]: { 1: { currentHp: 5, usedResources: { a: 'x', b: 1 } }, 2: 'x' } }).open();
    expect(store.get(1)).toEqual({ currentHp: '', tempHp: '', usedResources: { b: 1 }, updatedAt: '' });
    expect(store.get(2)).toBe(EMPTY_PLAY_STATE);
  });
});
