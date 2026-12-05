import { describe, expect, it } from 'vitest';
import {
  aggregateCategoryOptions,
  equipmentCategory,
  getMergedCategoryHardcodedNodes,
  getSpellLevel,
  isSpell,
  isValidHardcodedOption,
  sectionOptions,
  slotItemOptions,
  sortCategoryOptions,
} from '../../../../src/features/builder/optionLists';

const t = (_key: string, fallback?: string) => fallback ?? _key;
const o = (id: string, tags: string[] = [], extra: Record<string, unknown> = {}) => ({ id, name: id, tags, ...extra });
/** A spell: the level lives in the `spellLevel` field (the tags do not matter to the option lists). */
const sp = (id: string, spellLevel: number) => o(id, [], { spellLevel });
const slotItem = (id: string, target: string, filled?: string) => ({
  type: 'Slot' as const,
  node: { id, name: id, target, type: 'Slot', children: [], variables: {}, filled: filled ? { id: filled, name: filled } : null } as any,
  logicalPath: [{ id: 'base' }, { id }],
});
const char = { meta: {}, attributes: {} } as any;

describe('spells', () => {
  it('recognises spells and their levels by the spellLevel field', () => {
    expect(isSpell(sp('a', 0))).toBe(true);
    expect(isSpell(sp('a', 3))).toBe(true);
    expect(isSpell(o('a', ['level3Spell']))).toBe(false);
    expect(isSpell(o('a', ['feat']))).toBe(false);
    expect(getSpellLevel(sp('a', 0))).toBe(0);
    expect(getSpellLevel(sp('a', 3))).toBe(3);
    expect(getSpellLevel(o('a', []))).toBe(99);
  });
});

describe('sectionOptions', () => {
  const rows = (opts: any[]) => sectionOptions(opts, t).map(r => (r.kind === 'header' ? `# ${r.title}` : r.option.id));

  it('adds spell level headers only when several levels are present', () => {
    expect(rows([sp('a', 0), sp('b', 1), sp('c', 1)])).toEqual(['# Cantrips', 'a', '# 1st Level Spells', 'b', 'c']);
    expect(rows([sp('a', 0), sp('b', 0)])).toEqual(['a', 'b']);
  });

  it('groups feats and fighting styles', () => {
    expect(rows([o('s', ['fightingStyle']), o('f', ['feat'])])).toEqual(['# Fighting Styles', 's', '# Feats', 'f']);
  });

  it('groups class options by kind', () => {
    expect(rows([o('a', ['primalOrder']), o('b', ['elementalFury'])])).toEqual(['# Primal Order Options', 'a', '# Elemental Fury Options', 'b']);
  });

  it('groups equipment, leaving options without a group under the previous header', () => {
    const opts = [o('unarmored'), o('leather', ['lightArmor']), o('sword', ['martial', 'melee'], { variables: { classification: 'melee', category: 'martial' } }), o('shield', ['shieldEquipment'])];
    expect(rows(opts)).toEqual(['# Unarmored', 'unarmored', '# Light Armor', 'leather', '# Martial Melee Weapons', 'sword', '# Shields', 'shield']);
    expect(equipmentCategory(o('x'))).toBeNull();
  });

  it('is a plain list otherwise', () => {
    expect(rows([o('a'), o('b')])).toEqual(['a', 'b']);
  });
});

describe('slotItemOptions', () => {
  it('keeps the current selection offered, completes requirements and orders armor then weapons then shields', () => {
    const slot = slotItem('equip', 'x', 'chain');
    const offered = [o('shield', ['shieldEquipment']), o('dagger', ['simple', 'melee'], { variables: { classification: 'melee' } }), o('leather', ['lightArmor'])];
    const result = slotItemOptions(slot, () => [...offered], undefined, char);
    expect(result.map(r => r.id)).toEqual(['shield', 'dagger', 'leather', 'chain'].sort((a, b) => order(a) - order(b)));
    function order(id: string): number { return ({ chain: 99, shield: 2, dagger: 3, leather: 7 } as any)[id]; }
  });

  it('adds the prerequisite text and reason', () => {
    const slot = slotItem('s', 'x');
    const [only] = slotItemOptions(slot, () => [o('a', [], { prerequisite: 'Wizard', prerequisiteCondition: '$(false)' })], undefined, char);
    expect(only).toMatchObject({ requirementText: 'Requires Wizard', isRequirementMet: false, disabledReason: 'Requires Wizard' });
  });

  it('lists only spells, by level then name, when spells are offered', () => {
    const slot = slotItem('s', 'x');
    const result = slotItemOptions(slot, () => [sp('b', 1), sp('z', 0), sp('a', 1), o('other')], undefined, char);
    expect(result.map(r => r.id)).toEqual(['z', 'a', 'b']);
  });
});

describe('merged steps', () => {
  it('sorts feats, class options and equipment', () => {
    expect(sortCategoryOptions([o('f', ['feat']), o('s', ['fightingStyle'])], undefined).map(x => x.id)).toEqual(['s', 'f']);
    expect(sortCategoryOptions([o('m', ['metamagic']), o('f', ['elementalFury'])], undefined).map(x => x.id)).toEqual(['m', 'f']);
    expect(sortCategoryOptions([o('sh', ['shield']), o('hv', ['heavyArmor']), o('un', ['unarmored'])], undefined).map(x => x.id)).toEqual(['un', 'hv', 'sh']);
  });

  it('accepts only granted nodes that are not choices', () => {
    expect(isValidHardcodedOption(o('stealthProficiency', ['skillProficiency']), 'skills')).toBe(true);
    expect(isValidHardcodedOption({ id: 'x', type: 'Slot' }, 'skills')).toBe(false);
    expect(isValidHardcodedOption({ id: 'someEffect', type: 'Effect', tags: ['skillProficiency'] }, 'feats')).toBe(false);
    expect(isValidHardcodedOption(o('hitDie'), 'skills')).toBe(false);
    expect(isValidHardcodedOption({ id: 'cls', type: 'Folder', tags: [] }, 'equipment')).toBe(false);
  });

  it('finds granted options with their source and aggregates them with the slot options', () => {
    const tree = {
      id: 'base', name: 'base', type: 'Folder', variables: {},
      children: [
        { id: 'background', name: 'Soldier', type: 'Feature', variables: {}, children: [{ id: 'athleticsProficiency', name: 'Athletics', type: 'Effect', tags: ['skillProficiency'], variables: {}, children: [] }] },
        { id: 'skillSlot', name: 'Skills', type: 'Slot', target: 'skillProficiency', variables: {}, filled: { id: 'stealthProficiency', name: 'Stealth' }, children: [] },
      ],
    } as any;
    const hard = getMergedCategoryHardcodedNodes(tree, char, 'skills');
    expect(hard.map(h => [h.id, h.source, h.sourceText])).toEqual([['athleticsProficiency', 'Soldier', 'From Soldier']]);

    const slot = { type: 'Slot' as const, node: tree.children[1], logicalPath: [{ id: 'base' }, { id: 'skillSlot' }] };
    const getOptions = () => [o('stealthProficiency', ['skillProficiency']), o('arcanaProficiency', ['skillProficiency'])];
    const agg = aggregateCategoryOptions([slot], getOptions, undefined, hard, char);
    const byId = Object.fromEntries(agg.map(a => [a.id, a]));
    expect(byId.stealthProficiency).toMatchObject({ isSelected: true, isDisabled: false });
    expect(byId.arcanaProficiency).toMatchObject({ isSelected: false, isDisabled: true }); // the only slot is taken
    expect(byId.athleticsProficiency).toMatchObject({ isHardcoded: true, isSelected: true, isDisabled: true, disabledReason: 'From Soldier' });
  });
});
