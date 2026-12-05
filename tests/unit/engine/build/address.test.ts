import { describe, expect, it } from 'vitest';
import { buildCharacter, getSlotOptions, recipeAddress, resolveNode, slotTagExpression, stripRoot } from '../../../../src/engine/build';
import { withInput, withSlotCleared, withSlotFilled } from '../../../../src/engine/recipe/edit';
import { mini, noRecipe } from './helpers';

const lib = mini(
  [
    { id: 'lvl', type: 'Input', name: 'Level', default: 1 },
    { id: 'pick', type: 'Slot', name: 'Pick', target: 'opt', quantity: 2 },
    { id: 'cls', type: 'Slot', name: 'Class', target: 'class' },
    { id: 'gated', type: 'Slot', name: 'Gated', target: 'gate' },
  ],
  [
    { id: 'optA', type: 'Activity', name: 'A', tags: ['opt'] },
    { id: 'optB', type: 'Activity', name: 'B', tags: ['opt'] },
    { id: 'wiz', type: 'Folder', name: 'Wizard', tags: ['class'], children: [{ id: 'cantrip', type: 'Slot', name: 'Cantrip', target: 'opt' }] },
    { id: 'locked', type: 'Activity', name: 'Locked', tags: ['gate'], prerequisite: 'Wizard', prerequisiteCondition: '$(meta.classId == "wiz")' },
    { id: 'hidden', type: 'Activity', name: 'Hidden', tags: ['gate'], condition: '$(meta.level >= 99)' },
  ],
);
const built = (recipe = noRecipe()) => buildCharacter(lib, recipe);

describe('logical path addressing', () => {
  it('strips the root step only when present', () => {
    const { tree } = built();
    expect(stripRoot(tree, [{ id: 'base' }, { id: 'pick', slotIndex: 1 }])).toEqual([{ id: 'pick', slotIndex: 1 }]);
    expect(stripRoot(tree, [{ id: 'pick', slotIndex: 1 }])).toEqual([{ id: 'pick', slotIndex: 1 }]);
  });

  it('resolves nodes to the tree own ids, matching slot index and name', () => {
    const { tree } = built();
    expect(resolveNode(tree, [{ id: 'base' }, { id: 'pick', slotIndex: 1 }])?.node.displayName).toBe('Pick #2');
    expect(resolveNode(tree, [{ id: 'Pick', slotIndex: 0 }])?.path).toEqual([{ id: 'pick', slotIndex: 0 }]);
    expect(resolveNode(tree, [{ id: 'nope' }])).toBeNull();
    expect(resolveNode(tree, [])).toBeNull();
  });

  it('gives recipe addresses of the requested node type', () => {
    const { tree } = built();
    expect(recipeAddress(tree, [{ id: 'base' }, { id: 'pick', slotIndex: 0 }], 'Slot')).toEqual([{ id: 'pick', slotIndex: 0 }]);
    expect(recipeAddress(tree, [{ id: 'lvl' }], 'Input')).toEqual([{ id: 'lvl', slotIndex: undefined }]);
    expect(recipeAddress(tree, [{ id: 'lvl' }], 'Slot')).toEqual([{ id: 'lvl' }]); // not in the tree as a slot: taken as given
    expect(recipeAddress(tree, [{ id: 'pick', slotIndex: 0 }], 'Input')).toBeNull();
    expect(recipeAddress(tree, [{ id: 'cls' }, { id: 'cantrip' }], 'Slot')).toEqual([{ id: 'cls' }, { id: 'cantrip' }]); // not built yet
  });
});

describe('recipe edits', () => {
  it('are pure and replace by path', () => {
    const r0 = noRecipe();
    const r1 = withSlotFilled(r0, [{ id: 'pick', slotIndex: 0 }], 'optA');
    const r2 = withSlotFilled(r1, [{ id: 'pick', slotIndex: 0 }], 'optB');
    expect(r0.slots).toEqual([]);
    expect(r1.slots).toEqual([{ path: [{ id: 'pick', slotIndex: 0 }], propertyId: 'optA' }]);
    expect(r2.slots).toEqual([{ path: [{ id: 'pick', slotIndex: 0 }], propertyId: 'optB' }]);
    expect(withSlotCleared(r2, [{ id: 'pick', slotIndex: 0 }]).slots).toEqual([]);
    expect(withInput(r0, [{ id: 'lvl' }], 4).inputs).toEqual([{ path: [{ id: 'lvl' }], value: 4 }]);
    expect(withInput(withInput(r0, [{ id: 'lvl' }], 4), [{ id: 'lvl' }], 5).inputs).toHaveLength(1);
  });
});

describe('getSlotOptions', () => {
  const slotOf = (r: ReturnType<typeof built>, id: string, n = 0) => r.tree.children.filter(c => c.id === id)[n];

  it('evaluates the slot tag expression', () => {
    const r = built();
    expect(slotTagExpression(slotOf(r, 'pick'), r.character)).toBe('opt');
  });

  it('leaves out nodes already used elsewhere but keeps the slot own selection', () => {
    const r = built(withSlotFilled(noRecipe(), [{ id: 'pick', slotIndex: 0 }], 'optA'));
    const ids = (slot: ReturnType<typeof slotOf>) => getSlotOptions(lib, r.character, r.tree, slot).map(o => o.id).sort();
    expect(ids(slotOf(r, 'pick', 1))).toEqual(['optB']);
    expect(ids(slotOf(r, 'pick', 0))).toEqual(['optA', 'optB']);
  });

  it('drops options whose condition fails and disables unmet prerequisites with their reason', () => {
    const r = built();
    const opts = getSlotOptions(lib, r.character, r.tree, slotOf(r, 'gated'));
    expect(opts.map(o => o.id)).toEqual(['locked']);
    expect(opts[0]).toMatchObject({ isDisabled: true, disabledReason: 'Requires Wizard', requirementText: 'Requires Wizard', isRequirementMet: false, displayName: 'Locked' });
  });

  it('returns nothing for a slot without target or tags', () => {
    const r = built();
    expect(getSlotOptions(lib, r.character, r.tree, {})).toEqual([]);
  });
});
