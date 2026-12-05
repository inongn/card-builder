import { describe, expect, it, vi } from 'vitest';
import { createCharacterSession } from '../../../src/app/characterSession';
import { mini } from '../engine/build/helpers';

const lib = mini(
  [
    { id: 'lvl', type: 'Input', name: 'Level', default: 1 },
    { id: 'pick', type: 'Slot', name: 'Pick', target: 'opt', quantity: 2 },
    { id: 'cls', type: 'Slot', name: 'Class', target: 'class' },
  ],
  [
    { id: 'optA', type: 'Activity', name: 'A', tags: ['opt'] },
    { id: 'optB', type: 'Activity', name: 'B', tags: ['opt'] },
    { id: 'wiz', type: 'Folder', name: 'Wizard', tags: ['class'], children: [{ id: 'cantrip', type: 'Slot', name: 'Cantrip', target: 'opt' }] },
  ],
);

async function session() {
  const s = createCharacterSession();
  s.attach(lib);
  return s;
}
type Session = Awaited<ReturnType<typeof session>>;
const pick = (n: number) => [{ id: 'pick', slotIndex: n }];
const filled = (s: Session, n: number) => s.getState().tree!.children.filter(c => c.id === 'pick')[n].filled?.id;

describe('characterSession', () => {
  it('is not ready before the engine is attached and throws on actions', () => {
    const s = createCharacterSession();
    expect(s.getState().ready).toBe(false);
    expect(() => s.reset()).toThrow(/before the engine/);
  });

  it('publishes a new immutable snapshot per action; old snapshots do not change', async () => {
    const s = await session();
    const listener = vi.fn();
    s.subscribe(listener);
    const before = s.getState();
    s.fillSlot(pick(0), 'optA');
    const after = s.getState();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(after).not.toBe(before);
    expect(after.revision).toBe(before.revision + 1);
    expect(after.character).not.toBe(before.character);
    expect(after.tree).not.toBe(before.tree);
    expect(before.recipe.slots).toEqual([]);
    expect(after.recipe.slots).toEqual([{ path: [{ id: 'pick', slotIndex: 0 }], propertyId: 'optA' }]);
    expect(filled(s, 0)).toBe('optA');
    s.clearSlot(pick(0));
    expect(after.recipe.slots).toHaveLength(1);
    expect(s.getState().recipe.slots).toEqual([]);
  });

  it('batchFill applies all fills (and clears) with one publish', async () => {
    const s = await session();
    s.fillSlot(pick(1), 'optB');
    const listener = vi.fn();
    s.subscribe(listener);
    s.batchFill([
      { path: pick(0), propertyId: 'optA' },
      { path: pick(1), propertyId: null },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(filled(s, 0)).toBe('optA');
    expect(filled(s, 1)).toBeUndefined();
    s.batchFill([]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('setInput updates the recipe synchronously (no debounce)', async () => {
    const s = await session();
    s.setInput([{ id: 'base' }, { id: 'lvl' }], 5);
    expect(s.getState().recipe.inputs).toEqual([{ path: [{ id: 'lvl' }], value: 5 }]);
  });

  it('loadRecipe replaces the selections and reset empties them', async () => {
    const s = await session();
    s.loadRecipe({ inputs: [], slots: [{ path: [{ id: 'pick', slotIndex: 1 }], propertyId: 'optB' }] });
    expect(filled(s, 1)).toBe('optB');
    s.reset();
    expect(s.getState().recipe.slots).toEqual([]);
    expect(filled(s, 1)).toBeUndefined();
  });

  it('showCharacter overrides the displayed character until the next action', async () => {
    const s = await session();
    const custom = { ...s.getState().character, meta: { name: 'Debug' } };
    s.showCharacter(custom);
    expect(s.getState().character).toBe(custom);
    s.fillSlot(pick(0), 'optA');
    expect(s.getState().character).not.toBe(custom);
  });

  it('refresh rebuilds the current recipe', async () => {
    const s = await session();
    s.fillSlot(pick(0), 'optA');
    const rev = s.getState().revision;
    s.refresh();
    expect(s.getState().revision).toBe(rev + 1);
    expect(filled(s, 0)).toBe('optA');
  });
  it('addresses slots by logical path with or without the root step and rejects wrong node types', async () => {
    const s = await session();
    s.fillSlot([{ id: 'base' }, { id: 'pick', slotIndex: 1 }], 'optB');
    expect(filled(s, 1)).toBe('optB');
    s.setInput([{ id: 'pick', slotIndex: 0 }], 9); // not an Input
    expect(s.getState().recipe.inputs.some(i => i.value === 9)).toBe(false);
    s.fillSlot([{ id: 'pick', slotIndex: 0 }], 'doesNotExist'); // unknown node
    expect(filled(s, 0)).toBeUndefined();
  });

  it('resolves nested slots through a filled slot within one batch', async () => {
    const s = await session();
    s.batchFill([
      { path: [{ id: 'cls' }], propertyId: 'wiz' },
      { path: [{ id: 'cls' }, { id: 'cantrip' }], propertyId: 'optA' }, // not in the tree yet: still a valid address
    ]);
    expect(s.getState().recipe.slots.map(x => x.propertyId)).toEqual(['wiz', 'optA']);
    expect(s.getState().character.meta.classId).toBe('wiz');
    s.clearSlot([{ id: 'cls' }]);
    expect(s.getState().recipe.slots).toEqual([]);
  });

  it('offers slot options without options already used elsewhere, keeping the slot own selection', async () => {
    const s = await session();
    s.fillSlot(pick(0), 'optA');
    const slots = s.getState().tree!.children.filter(c => c.id === 'pick');
    expect(s.getSlotOptions(slots[1]).map(o => o.id)).toEqual(['optB']);
    expect(s.getSlotOptions(slots[0]).map(o => o.id).sort()).toEqual(['optA', 'optB']);
  });

  it('labels the published tree', async () => {
    const s = await session();
    const slot = s.getState().tree!.children.find(c => c.id === 'pick')!;
    expect(slot).toMatchObject({ displayName: 'Pick #1', slotIndex: 0, type: 'Slot' });
  });
});
