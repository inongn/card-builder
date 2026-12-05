import { describe, expect, it } from 'vitest';
import {
  canMatchChoicesToSlots,
  fillsForMatching,
  findMatchingForChoices,
  getSlotAllowedMap,
  matchesSlotTagExpression,
  planOptionSelection,
} from '../../../../src/features/builder/slotMatching';

const slotItem = (id: string, target: string, filled?: string) => ({
  type: 'Slot' as const,
  node: { id, name: id, target, children: [], variables: {}, filled: filled ? { id: filled, name: filled } : null } as any,
  logicalPath: [{ id: 'base' }, { id }],
});
const opt = (id: string, ...tags: string[]) => ({ id, name: id, tags });

describe('matchesSlotTagExpression', () => {
  const o = opt('fireBolt', 'cantrip', 'wizard');
  it.each([
    ['cantrip', true],
    ['cantrip AND wizard', true],
    ['cantrip wizard', true],
    ['cleric OR wizard', true],
    ['cantrip NOT wizard', false],
    ['NOT cleric', true],
    ['(cleric OR wizard) AND cantrip', true],
    ['cleric, wizard', true],
    ['fireBolt', true], // the id counts as a tag
    ['cleric', false],
  ])('%s -> %s', (expr, expected) => {
    expect(matchesSlotTagExpression(o, { target: expr })).toBe(expected);
  });
  it('matches everything when the slot has no expression and nothing without an option', () => {
    expect(matchesSlotTagExpression(o, {})).toBe(true);
    expect(matchesSlotTagExpression(null, { target: 'x' })).toBe(false);
  });
});

describe('slot matching', () => {
  // slot a accepts x or y; slot b accepts only x
  const a = slotItem('a', 'x OR y');
  const b = slotItem('b', 'x');
  const options = new Map([['x', { option: opt('x', 'x') }], ['y', { option: opt('y', 'y') }], ['z', { option: opt('z', 'z') }]]);
  const allowed = getSlotAllowedMap([a, b], options as any, () => [], null);

  it('derives what each slot may hold from the options tags', () => {
    expect([...allowed.get(a)!].sort()).toEqual(['x', 'y']);
    expect([...allowed.get(b)!]).toEqual(['x']);
  });

  it('assigns choices to distinct slots, displacing when needed', () => {
    const m = findMatchingForChoices(['x', 'y'], [a, b], allowed)!;
    expect(m.get('x')).toBe(b);
    expect(m.get('y')).toBe(a);
    expect(findMatchingForChoices(['y', 'z'], [a, b], allowed)).toBeNull();
    expect(findMatchingForChoices(['x', 'y', 'x'], [a, b], allowed)).toBeNull();
    expect(findMatchingForChoices([], [a, b], allowed)!.size).toBe(0);
    expect(canMatchChoicesToSlots(['x', 'y'], [a, b], allowed)).toBe(true);
    expect(canMatchChoicesToSlots(['z'], [a, b], allowed)).toBe(false);
  });

  it('keeps existing assignments', () => {
    const keepA = slotItem('a', 'x OR y', 'x');
    const map = getSlotAllowedMap([keepA, b], options as any, () => [], null);
    const m = findMatchingForChoices(['x'], [keepA, b], map)!;
    expect(m.get('x')).toBe(keepA);
  });

  it('turns a matching into the fills that change slots, clearing slots that lose their choice', () => {
    const filledB = slotItem('b', 'x', 'x');
    const m = new Map([['y', a]]);
    expect(fillsForMatching([a, filledB], m)).toEqual([
      { logicalPath: a.logicalPath, propertyId: 'y' },
      { logicalPath: filledB.logicalPath, propertyId: null },
    ]);
    expect(fillsForMatching([a, filledB], null)).toEqual([{ logicalPath: filledB.logicalPath, propertyId: null }]);
  });
});

describe('planOptionSelection', () => {
  const getOptions = (node: any) => [opt('x', 'x'), opt('y', 'y')].filter(o => String(node.target).includes(o.id));
  const char = { meta: {}, attributes: {} } as any;

  it('toggles a single slot', () => {
    const s = slotItem('a', 'x');
    expect(planOptionSelection(s, { id: 'x' }, getOptions, undefined, char)).toEqual([{ logicalPath: s.logicalPath, propertyId: 'x' }]);
    const filled = slotItem('a', 'x', 'x');
    expect(planOptionSelection(filled, { id: 'x' }, getOptions, undefined, char)).toEqual([{ logicalPath: filled.logicalPath, propertyId: null }]);
  });

  it('fills the first empty slot of a group and clears the slot holding a picked option', () => {
    const g1 = slotItem('g1', 'x', 'x');
    const g2 = slotItem('g2', 'x');
    const group = { type: 'Group', id: 'g', items: [g1, g2] };
    expect(planOptionSelection(group, { id: 'y' }, getOptions, undefined, char)).toEqual([{ logicalPath: g2.logicalPath, propertyId: 'y' }]);
    expect(planOptionSelection(group, { id: 'x' }, getOptions, undefined, char)).toEqual([{ logicalPath: g1.logicalPath, propertyId: null }]);
    expect(planOptionSelection({ type: 'Group', items: [g1] }, { id: 'y' }, getOptions, undefined, char)).toEqual([]);
  });

  it('re-assigns a merged step when an option is added, and refuses granted or disabled ones', () => {
    const a = slotItem('a', 'x OR y', 'x');
    const b = slotItem('b', 'x');
    const merged = { type: 'MergedCategory', items: [a, b] };
    const get = (node: any) => [opt('x', 'x'), opt('y', 'y')].filter(o => node.target.includes(o.id));
    // picking y: x moves to b (the only slot that accepts it), y goes to a
    expect(planOptionSelection(merged, { id: 'y', isSelected: false }, get, undefined, char)).toEqual([
      { logicalPath: a.logicalPath, propertyId: 'y' },
      { logicalPath: b.logicalPath, propertyId: 'x' },
    ]);
    expect(planOptionSelection(merged, { id: 'y', isHardcoded: true }, get, undefined, char)).toEqual([]);
    expect(planOptionSelection(merged, { id: 'y', isDisabled: true }, get, undefined, char)).toEqual([]);
    // deselecting x empties a
    expect(planOptionSelection(merged, { id: 'x', isSelected: true }, get, undefined, char)).toEqual([{ logicalPath: a.logicalPath, propertyId: null }]);
  });
});
