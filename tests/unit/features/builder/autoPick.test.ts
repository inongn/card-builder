import { describe, expect, it } from 'vitest';
import {
  AUTO_PICK_POOLS,
  computeAutoPickAbilities,
  computeAutoPickChoices,
  hasAutoPickSetup,
  isStepAutoPickEligible,
} from '../../../../src/features/builder/autoPick';

const slotItem = (id: string, target: string, filled?: string) => ({
  type: 'Slot' as const,
  node: { id, name: id, target, children: [], variables: {}, filled: filled ? { id: filled, name: filled } : null } as any,
  logicalPath: [{ id: 'base' }, { id }],
});
const wizard = (attributes: Record<string, unknown> = {}) => ({ meta: { class: 'wizard' }, attributes }) as any;
const options = (...ids: string[]) => ids.map(id => ({ id, name: id }));

describe('eligibility', () => {
  it('covers the pool steps and abilities only', () => {
    expect(AUTO_PICK_POOLS).toContain('skills');
    expect(isStepAutoPickEligible({ type: 'Abilities' })).toBe(true);
    expect(isStepAutoPickEligible({ type: 'Group', step: 'skills' })).toBe(true);
    expect(isStepAutoPickEligible({ type: 'Slot', step: 'species' })).toBe(false);
    expect(isStepAutoPickEligible({ type: 'Input', category: 'abilities' })).toBe(true);
    expect(isStepAutoPickEligible(null)).toBe(false);
  });

  it('needs a class for abilities and a preset with an offered preference for the others', () => {
    expect(hasAutoPickSetup({ type: 'Abilities' }, { meta: {} } as any)).toBe(false);
    expect(hasAutoPickSetup({ type: 'Abilities' }, wizard())).toBe(true);
    const skills = { type: 'MergedCategory', step: 'skills', items: [slotItem('s', 'skill')] };
    expect(hasAutoPickSetup(skills, wizard(), options('arcanaProficiency'))).toBe(true);
    expect(hasAutoPickSetup(skills, wizard(), options('somethingElse'))).toBe(false);
    expect(hasAutoPickSetup(skills, { meta: { class: 'nonexistent' } } as any)).toBe(false);
    expect(hasAutoPickSetup({ type: 'Slot', step: 'species', node: {} as any }, wizard())).toBe(false);
  });
});

describe('computeAutoPickChoices', () => {
  const getOptions = (node: any) => options('historyProficiency', 'arcanaProficiency', 'stealthProficiency').map(o => ({ ...o, tags: [o.id] })).filter(o => !node.target || node.target.includes(o.id) || node.target === 'skill');

  it('fills the empty slots of a group with preferences in order and keeps existing picks', () => {
    const s1 = slotItem('s1', 'skill', 'stealthProficiency');
    const s2 = slotItem('s2', 'skill');
    const s3 = slotItem('s3', 'skill');
    const fills = computeAutoPickChoices({
      poolStep: 'skills',
      displaySlotItem: { type: 'Group', step: 'skills', items: [s1, s2, s3] },
      characterData: wizard(),
      getSlotOptions: getOptions,
    });
    expect(fills).toEqual([
      { logicalPath: s2.logicalPath, propertyId: 'arcanaProficiency' },
      { logicalPath: s3.logicalPath, propertyId: 'historyProficiency' },
    ]);
  });

  it('re-picks every slot when all are filled', () => {
    const s1 = slotItem('s1', 'skill', 'stealthProficiency');
    const fills = computeAutoPickChoices({ poolStep: 'skills', displaySlotItem: { type: 'Group', step: 'skills', items: [s1] }, characterData: wizard(), getSlotOptions: getOptions });
    expect(fills).toEqual([{ logicalPath: s1.logicalPath, propertyId: 'arcanaProficiency' }]);
  });

  it('assigns merged choices through slot matching', () => {
    const s1 = slotItem('s1', 'historyProficiency OR arcanaProficiency');
    const s2 = slotItem('s2', 'arcanaProficiency');
    const opts = options('arcanaProficiency', 'historyProficiency').map(o => ({ ...o, tags: [o.id] }));
    const get = (node: any) => opts.filter(o => node.target.includes(o.id));
    const fills = computeAutoPickChoices({ poolStep: 'skills', displaySlotItem: { type: 'MergedCategory', step: 'skills', items: [s1, s2] }, options: opts, characterData: wizard(), getSlotOptions: get });
    expect(fills).toEqual([
      { logicalPath: s1.logicalPath, propertyId: 'historyProficiency' },
      { logicalPath: s2.logicalPath, propertyId: 'arcanaProficiency' },
    ]);
  });

  it('returns nothing without a preset or slots', () => {
    expect(computeAutoPickChoices({ poolStep: 'skills', displaySlotItem: { type: 'Group', items: [] }, characterData: wizard() })).toEqual([]);
    expect(computeAutoPickChoices({ poolStep: 'skills', displaySlotItem: { type: 'Group', items: [slotItem('a', 'x')] }, characterData: { meta: {} } as any })).toEqual([]);
  });
});

describe('computeAutoPickAbilities', () => {
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

  it('spends every pool by the class priority within the limits', () => {
    const { allocated, origin, asi } = computeAutoPickAbilities(wizard({ pointBuyLimit: 21, pointBuyScoreLimit: 7, originPoolLimit: 3, originScoreLimit: 2, asiPoolLimit: 2, originEligible: ['int', 'con', 'wis'] }));
    expect(allocated).toEqual({ int: 7, con: 7, dex: 5, wis: 2, str: 0, cha: 0 });
    expect(sum(origin)).toBe(3);
    expect(origin).toMatchObject({ int: 2, con: 1, dex: 0, str: 0, cha: 0 });
    expect(sum(asi)).toBe(2);
    expect(Math.max(...Object.keys(allocated).map(k => 8 + (allocated as any)[k] + (origin as any)[k] + (asi as any)[k]))).toBeLessThanOrEqual(20);
  });

  it('falls back to a 7/7/5/2 spread without a preset and trims to the point buy limit', () => {
    const { allocated } = computeAutoPickAbilities({ meta: {}, attributes: { pointBuyLimit: 14 } } as any);
    expect(sum(allocated)).toBe(14);
    const none = computeAutoPickAbilities(undefined);
    expect(sum(none.allocated)).toBe(21);
  });
});
