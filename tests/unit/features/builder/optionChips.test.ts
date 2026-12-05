import { describe, expect, it } from 'vitest';
import { describeAc, describeDamage } from '../../../../src/engine/sheet';
import { formatAcCalculation, formatDamageMeta, getOptionChips } from '../../../../src/features/builder/optionChips';

const t = (_key: string, fallback?: string) => fallback ?? _key;
const effect = (value: unknown, operation?: string) => ({ type: 'Effect', target: 'attributes.ac', value, ...(operation ? { operation } : {}) });

describe('describeAc', () => {
  it('describes unarmored defense from the character attribute the features set', () => {
    const unarmored = { id: 'unarmored' };
    expect(describeAc(unarmored, { unarmoredAbilities: ['dex', 'con'] })).toEqual({ kind: 'unarmored', abilities: ['dex', 'con'] });
    expect(describeAc({ tags: ['unarmored'] }, { unarmoredAbilities: ['dex'] })).toEqual({ kind: 'unarmored', abilities: ['dex'] });
    expect(describeAc({ tags: ['unarmored'] }, undefined)).toEqual({ kind: 'unarmored', abilities: [] });
  });

  it('classifies armor formulas', () => {
    const ac = (value: unknown, op?: string) => describeAc({ children: [effect(value, op)] }, {});
    expect(ac('$(14)', 'set')).toEqual({ kind: 'value', value: '14' });
    expect(ac('$(12 + Math.min(2, stats.dex.mod))')).toEqual({ kind: 'dexCap', base: '12', cap: '2' });
    expect(ac('11 + stats.dex.mod')).toEqual({ kind: 'dex', base: '11' });
    expect(ac('stats.dex.mod + 11')).toEqual({ kind: 'dex', base: '11' });
    expect(ac('$(10 + stats.dex.mod + stats.con.mod)')).toEqual({ kind: 'formula', expr: '10 + stats.dex.mod + stats.con.mod' });
    expect(ac('plate')).toEqual({ kind: 'text', text: 'plate' });
    expect(ac('$(2)', 'add')).toEqual({ kind: 'bonus', text: '2' });
  });

  it('knows shields by tag and ignores other options', () => {
    expect(describeAc({ tags: ['shieldEquipment'], children: [effect(2, 'add')] }, {})).toEqual({ kind: 'bonus', text: '2' });
    expect(describeAc({ id: 'sword' }, {})).toBeNull();
    expect(describeAc(null, {})).toBeNull();
  });
});

describe('describeDamage', () => {
  it('reads variables first, cleaning dynamic rolls', () => {
    expect(describeDamage({ variables: { damageRoll: '1d8', damageType: 'slashing' } })).toEqual({ roll: '1d8', type: 'slashing' });
    expect(describeDamage({ variables: { damageRoll: "$(x ? '1d6' : '1d8')", damageType: 'piercing' } })).toEqual({ roll: '1d6/1d8', type: 'piercing' });
    expect(describeDamage({ variables: { damageType: 'fire' } })).toEqual({ roll: '', type: 'fire' });
  });

  it('falls back to the first damaging block of the mechanic and a damage tag', () => {
    const mechanic = { pattern: 'attack', hit: { type: 'damage', dice: { count: 2, sides: 6 } } };
    expect(describeDamage({ mechanic, tags: ['coldDamage'] })).toEqual({ roll: '2d6', type: 'cold' });
    expect(describeDamage({ mechanic: { hit: { dice: '1d4', damageType: 'acid' } } })).toEqual({ roll: '1d4', type: 'acid' });
    expect(describeDamage({ mechanic: { pattern: 'save' } })).toBeNull();
    expect(describeDamage({})).toBeNull();
  });
});

describe('formatting', () => {
  it('writes AC lines with the language ability names', () => {
    const barb = { id: 'unarmored' };
    expect(formatAcCalculation(barb, { unarmoredAbilities: ['dex', 'con'] }, t, 'en')).toBe('AC: 10 + Dexterity + Constitution');
    expect(formatAcCalculation(barb, { unarmoredAbilities: ['dex', 'con'] }, t, 'es')).toBe('AC: 10 + Destreza + Constitución');
    const scale = { children: [effect('$(14 + Math.min(2, stats.dex.mod))', 'set')] };
    expect(formatAcCalculation(scale, {}, t, 'en')).toBe('AC: 14 + Dexterity, up to 2');
    expect(formatAcCalculation({ id: 'x' }, {}, t, 'en')).toBeNull();
  });

  it('writes damage with the damage type term', () => {
    expect(formatDamageMeta({ variables: { damageRoll: '1d8', damageType: 'slashing' } }, 'en')).toBe('1d8 Slashing');
    expect(formatDamageMeta({ variables: { damageRoll: '1d8' } }, 'en')).toBe('1d8');
    expect(formatDamageMeta({ variables: { damageType: 'weird' } }, 'en')).toBe('Weird');
    expect(formatDamageMeta({}, 'en')).toBeNull();
  });
});

describe('getOptionChips', () => {
  it('shows school and kind for spells', () => {
    expect(getOptionChips({ id: 'fireBolt', spellLevel: 0, tags: ['cantrip', 'evocation', 'damageSpell'] }, undefined, {}, t, 'en')).toEqual(['Evocation', 'Damage']);
    expect(getOptionChips({ id: 'light', spellLevel: 0, tags: ['cantrip'] }, undefined, {}, t, 'en')).toEqual(['Utility']);
  });

  it('shows classification, properties and damage for weapons', () => {
    const rapier = { id: 'rapier', tags: ['martial', 'finesse', 'light'], variables: { classification: 'finesse', property: 'Versatile', damageRoll: '1d8', damageType: 'piercing' } };
    expect(getOptionChips(rapier, undefined, {}, t, 'en')).toEqual(['Finesse', 'Versatile', 'Light', '1d8 Piercing']);
  });

  it('shows armor kind and AC, using library data for the missing details', () => {
    const library = { chain: { id: 'chain', tags: ['mediumArmor'], children: [effect('$(16)', 'set')] } };
    const chips = getOptionChips({ id: 'chain', tags: ['mediumArmor', 'item'] }, id => (library as any)[id], {}, t, 'en');
    expect(chips).toEqual(['Medium', 'AC: 16']);
    expect(getOptionChips({ id: 'plain' }, undefined, {}, t, 'en')).toEqual([]);
  });
});
