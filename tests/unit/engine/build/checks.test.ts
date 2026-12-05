import { describe, expect, it } from 'vitest';
import { checkBonus, checkBonusExpression } from '../../../../src/engine/dnd5e';
import { evaluate } from '../../../../src/engine/expr';
import { build } from './helpers';

const world = [
  { id: 'str', type: 'Stat', score: 14, mod: 2 },
  { id: 'dex', type: 'Stat', score: 18, mod: 4 },
  { id: 'prof', type: 'Attribute', value: 3 },
];

describe('skill and save bonuses computed by the engine', () => {
  it('derives the bonus of a Skill or Save without one from stat, proficiency level and proficiency bonus', () => {
    const r = build([
      ...world,
      { id: 'athletics', type: 'Skill', stat: 'str', proficiency: 0 },
      { id: 'acrobatics', type: 'Skill', stat: 'dex', proficiency: 1 },
      { id: 'stealth', type: 'Skill', stat: 'dex', proficiency: 2 },
      { id: 'sleight', type: 'Skill', stat: 'dex', proficiency: 0.5 },
      { id: 'strength', type: 'Save', stat: 'str', proficiency: 1 },
    ]);
    const { skills, saves } = r.character as any;
    expect(skills.athletics.bonus).toBe(2);
    expect(skills.acrobatics.bonus).toBe(7);
    expect(skills.stealth.bonus).toBe(10);
    expect(skills.sleight.bonus).toBe(5); // floor(4 + 1.5)
    expect(saves.strength.bonus).toBe(5);
  });

  it('follows an Effect that changes the proficiency level or the stat, and composes with added bonuses', () => {
    const r = build([
      ...world,
      { id: 'athletics', type: 'Skill', stat: 'str', proficiency: 0 },
      { id: 'expertise', type: 'Effect', target: 'skills.athletics.proficiency', operation: 'set', value: 2 },
      { id: 'acrobatics', type: 'Skill', stat: 'dex', proficiency: 0 },
      { id: 'swap', type: 'Effect', target: 'skills.acrobatics.stat', operation: 'set', value: 'str' },
      { id: 'bonusEffect', type: 'Effect', target: 'skills.acrobatics.bonus', operation: 'add', value: 1 },
    ]);
    expect((r.character as any).skills.athletics.bonus).toBe(8);
    expect((r.character as any).skills.acrobatics.bonus).toBe(3); // str mod 2 + 1
  });

  it('keeps a bonus that data states itself', () => {
    const r = build([...world, { id: 'athletics', type: 'Skill', stat: 'str', proficiency: 1, bonus: '$(stats.dex.mod)' }]);
    expect((r.character as any).skills.athletics.bonus).toBe(4);
  });

  it('the numeric helper and the node expression are the same rule', () => {
    const ctx = { stats: { dex: { mod: 4 } }, attributes: { prof: 3 }, skills: { acrobatics: { stat: 'dex', proficiency: 0.5 } } };
    const viaExpression = evaluate(checkBonusExpression('skills', 'acrobatics'), ctx);
    expect(viaExpression).toMatchObject({ ok: true, value: checkBonus(4, 3, 0.5) });
  });
});
