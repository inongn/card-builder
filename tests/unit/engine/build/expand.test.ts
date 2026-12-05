import { describe, expect, it } from 'vitest';
import { buildCharacter } from '../../../../src/engine/build';
import { build, codes, findNode, mini } from './helpers';

describe('expansion', () => {
  it('multiplies slots by quantity with slotIndex and "<name> #n" display names', () => {
    const r = build([{ id: 'pick', type: 'Slot', name: 'Pick', target: 'x', quantity: 3 }]);
    const picks = r.tree.children.filter((c) => c.id === 'pick');
    expect(picks.map((p) => p.slotIndex)).toEqual([0, 1, 2]);
    expect(picks.map((p) => p.displayName)).toEqual(['Pick #1', 'Pick #2', 'Pick #3']);
  });

  it('evaluates slot quantity expressions against the character (fixpoint)', () => {
    const lib = mini([
      { id: 'lvl', type: 'Input', default: 1 },
      { id: 'pick', type: 'Slot', name: 'Pick', target: 'x', quantity: '$(meta.lvl >= 5 ? 2 : 1)' },
    ]);
    const r = buildCharacter(lib, { inputs: [{ path: [{ id: 'lvl' }], value: 6 }], slots: [] });
    expect(r.tree.children.filter((c) => c.id === 'pick')).toHaveLength(2);
  });

  it('flattens references, merging the reference and content conditions and passing variables', () => {
    const r = build(
      [
        { id: 'lvl', type: 'Input', default: 3 },
        { type: 'Reference', target: 'thing', condition: '$(meta.lvl >= 2)', variables: { n: 7 } },
      ],
      [{ id: 'thing', type: 'Attribute', value: '$(local.n)', condition: '$(meta.lvl >= 3)' }],
    );
    expect(r.character.attributes.thing).toBe(7);
    const node = findNode(r.tree, (n) => n.id === 'thing')!;
    expect(node.condition).toBe('$($(meta.lvl >= 2) && $(meta.lvl >= 3))');
  });

  it('minLevel gates a node exactly like the condition `meta.level >= N`, and combines with a condition', () => {
    const r = build([
      { id: 'level', type: 'Input', default: 3 },
      { id: 'early', type: 'Attribute', value: 1, minLevel: 3 },
      { id: 'late', type: 'Attribute', value: 1, minLevel: 4 },
      { id: 'both', type: 'Attribute', value: 1, minLevel: 3, condition: '$(meta.level > 2)' },
    ]);
    expect(r.character.attributes.early).toBe(1);
    expect(r.character.attributes.late).toBeUndefined();
    expect(findNode(r.tree, (n) => n.id === 'early')!.condition).toBe('$(meta.level >= 3)');
    expect(findNode(r.tree, (n) => n.id === 'both')!.condition).toBe('$(meta.level >= 3 && (meta.level > 2))');
  });

  it('overwrite applies to resolved content: variables.* and tag merge (not to Slots/References themselves)', () => {
    const r = build(
      [{ type: 'Reference', target: 'act', overwrite: { 'variables.dmg': 9, tags: ['extra'] } }],
      [{ id: 'act', type: 'Activity', name: 'Act', tags: ['base'], variables: { dmg: 1 } }],
    );
    const a = r.character.activities[0];
    expect((a.variables as any).dmg).toBe(9);
    expect(a.tags).toEqual(['base', 'extra']);
  });

  it('fills slots from the recipe by logical path (id + slotIndex), propagating slot overwrite to the fill', () => {
    const lib = mini(
      [{ id: 'pick', type: 'Slot', name: 'Pick', target: 'opt', quantity: 2, overwrite: { tags: ['viaSlot'] } }],
      [{ id: 'optA', type: 'Activity', name: 'A', tags: ['opt'] }],
    );
    const r = buildCharacter(lib, { inputs: [], slots: [{ path: [{ id: 'pick', slotIndex: 1 }], propertyId: 'optA' }] });
    const slots = r.tree.children.filter((c) => c.id === 'pick');
    expect(slots[0].filled).toBeUndefined();
    expect(slots[1].filled?.id).toBe('optA');
    expect(r.character.activities[0].tags).toEqual(['opt', 'viaSlot']);
    expect(r.recipe.slots).toEqual([{ path: [{ id: 'pick', slotIndex: 1 }], propertyId: 'optA' }]);
  });

  it('folder fills expose their children; nested slots are addressed through the filled slot', () => {
    const lib = mini(
      [{ id: 'cls', type: 'Slot', name: 'Class', target: 'class' }],
      [
        { id: 'wiz', type: 'Folder', tags: ['class'], children: [{ id: 'sub', type: 'Slot', name: 'Sub', target: 'wizSub' }] },
        { id: 'evoker', type: 'Activity', name: 'Evoker', tags: ['wizSub'] },
      ],
    );
    const recipe = {
      inputs: [],
      slots: [
        { path: [{ id: 'cls' }, { id: 'sub' }], propertyId: 'evoker' },
        { path: [{ id: 'cls' }], propertyId: 'wiz' },
      ],
    };
    const r = buildCharacter(lib, recipe);
    // output order = DFS of the tree, parents first
    expect(r.recipe.slots.map((s) => s.propertyId)).toEqual(['wiz', 'evoker']);
    expect(r.character.meta.classId).toBe('wiz');
  });

  it('generates ids for id-less children exactly like the legacy rule', () => {
    const r = build([{ type: 'Folder', name: 'Hello World!', children: [{ type: 'Folder' }] }]);
    const f = r.tree.children[0];
    expect(f.id).toBe('helloWorld');
    expect(f.children[0].id).toBe('child_0');
  });

  it('warns about unknown references and selections instead of failing silently', () => {
    const r = build(
      [{ type: 'Reference', target: 'nope' }, { id: 'pick', type: 'Slot', name: 'P', target: 'x' }],
      [],
      { inputs: [], slots: [{ path: [{ id: 'pick' }], propertyId: 'ghost' }] },
    );
    expect(codes(r)).toEqual(expect.arrayContaining(['missing-reference', 'unknown-selection']));
  });
});

describe('inputs', () => {
  it('seed meta (raw and lower-cased id), take recipe values and keep them in the output recipe', () => {
    const r = build([{ id: 'Name', type: 'Input', default: 'x' }], [], { inputs: [{ path: [{ id: 'Name' }], value: 'Ann' }], slots: [] });
    expect(r.character.meta.name).toBe('Ann');
    expect(r.character.meta.Name).toBe('Ann');
    expect(r.recipe.inputs).toEqual([{ path: [{ id: 'Name', slotIndex: undefined }], value: 'Ann' }]);
  });
});
