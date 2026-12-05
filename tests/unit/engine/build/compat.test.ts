import { describe, expect, it } from 'vitest';
import { LegacyCharacterBuilder } from '../../../../src/engine/compat/LegacyCharacterBuilder';
import { mini } from './helpers';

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

async function fresh() {
  const b = new LegacyCharacterBuilder(lib);
  await b.initialize();
  return b;
}
const idx = (b: LegacyCharacterBuilder, id: string, n = 0) =>
  b.getPropertyTree()!.children.map((c, i) => [c, i] as const).filter(([c]) => c.id === id)[n][1];

describe('LegacyCharacterBuilder slot path resolution', () => {
  it('fills a slot by numeric path', async () => {
    const b = await fresh();
    b.fillSlot([idx(b, 'pick', 1)], 'optA');
    expect(b.getPropertyTree()!.children[idx(b, 'pick', 1)].filled?.id).toBe('optA');
    expect(b.getRecipe().slots).toEqual([{ path: [{ id: 'pick', slotIndex: 1 }], propertyId: 'optA' }]);
    expect(b.getCharacterData().activities.map((a) => a.id)).toEqual(['optA']);
  });

  it('fills by logical path, with or without the root step, and by { path, logicalPath }', async () => {
    const b = await fresh();
    b.fillSlot([{ id: 'pick', slotIndex: 0 }], 'optA');
    b.fillSlot([{ id: 'base' }, { id: 'pick', slotIndex: 1 }], 'optB');
    expect(b.getRecipe().slots.map((s) => s.propertyId)).toEqual(['optA', 'optB']);
    b.fillSlot({ path: [99], logicalPath: [{ id: 'pick', slotIndex: 0 }] }, 'optB'); // stale numeric path falls back to logical
    expect(b.getRecipe().slots.map((s) => s.propertyId)).toEqual(['optB']); // optB now duplicated in slot 1 -> pruned there
  });

  it('resolves nested slots through a filled slot and supports deferred rebuilds', async () => {
    const b = await fresh();
    b.fillSlot([{ id: 'cls' }], 'wiz', false);
    b.fillSlot([{ id: 'cls' }, { id: 'cantrip' }], 'optA', false); // not in the tree yet: logical address still valid
    b.rebuild();
    expect(b.getRecipe().slots.map((s) => s.propertyId)).toEqual(['wiz', 'optA']);
    expect(b.getCharacterData().meta.classId).toBe('wiz');
    b.clearSlot([{ id: 'cls' }]);
    expect(b.getRecipe().slots).toEqual([]);
  });

  it('updates inputs and rejects wrong node types', async () => {
    const b = await fresh();
    b.updateInput([idx(b, 'lvl')], 4);
    expect(b.getCharacterData().meta.lvl).toBe(4);
    b.updateInput([idx(b, 'pick')], 9); // not an Input
    expect(b.getCharacterData().meta.lvl).toBe(4);
    expect(b.getRecipe().inputs).toEqual([{ path: [{ id: 'lvl', slotIndex: undefined }], value: 4 }]);
  });

  it('offers slot options with condition and uniqueness filtering and legacy shape', async () => {
    const b = await fresh();
    b.fillSlot([idx(b, 'pick', 0)], 'optA');
    const slot = b.getPropertyTree()!.children[idx(b, 'pick', 1)];
    expect(b.getSlotTagExpression(slot)).toBe('opt');
    expect(b.getSlotOptions(slot).map((o) => o.id)).toEqual(['optB']);
    const filled = b.getPropertyTree()!.children[idx(b, 'pick', 0)];
    expect(b.getSlotOptions(filled).map((o) => o.id).sort()).toEqual(['optA', 'optB']);
  });

  it('exposes the legacy tree shape', async () => {
    const b = await fresh();
    const pick = b.getPropertyTree()!.children[idx(b, 'pick', 0)];
    expect(pick).toMatchObject({ displayName: 'Pick #1', expanded: true, slotIndex: 0, visible: true, type: 'Slot' });
    expect(b.getCharacterData().attributes.proficiencies).toBeDefined();
    expect((b.getCharacterData().attributes.proficiencies as any).includes('shieldTraining')).toBe(false);
  });
});
