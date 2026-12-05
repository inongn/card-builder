import { afterEach, describe, expect, it } from 'vitest';
import { dnd5e, highestSlotLevel, pactSlotLevel, spellSlotLevel } from '../../../src/engine/dnd5e';
import { evaluate } from '../../../src/engine/expr';
import { ruleset, useRuleset } from '../../../src/engine/ruleset';

describe('spell slot helpers (the one place that reads the slot id convention)', () => {
    it('reads the level of a slot resource id, 0 for anything else', () => {
        expect(spellSlotLevel('level3SpellSlot')).toBe(3);
        expect(spellSlotLevel('level12SpellSlot')).toBe(12);
        expect(spellSlotLevel('pactMagicSpellSlot')).toBe(0);
        expect(spellSlotLevel('rage')).toBe(0);
        expect(spellSlotLevel(undefined)).toBe(0);
        expect(spellSlotLevel(['level2SpellSlot'])).toBe(0);
    });

    it('finds the highest slot level of a character', () => {
        expect(highestSlotLevel([{ id: 'rage' }, { id: 'level1SpellSlot' }, { id: 'level4SpellSlot' }])).toBe(4);
        expect(highestSlotLevel([])).toBe(0);
        expect(highestSlotLevel(undefined)).toBe(0);
    });

    it('reads the Pact Magic slot level from the character attribute set in data', () => {
        expect(pactSlotLevel({ attributes: { pactSlotLevel: 3 } })).toBe(3);
        expect(pactSlotLevel({ attributes: { pactSlotLevel: '2' } })).toBe(2);
        expect(pactSlotLevel({ attributes: {} })).toBeNull();
        expect(pactSlotLevel(null)).toBeNull();
    });
});

describe('ruleset seam', () => {
    afterEach(() => useRuleset(dnd5e));

    it('the expression core takes its default `local` scope from the active ruleset', () => {
        const ctx = { meta: { level: 5 }, attributes: {} };
        expect(evaluate('$(local.maxLevel)', ctx)).toMatchObject({ ok: true, value: 3 });
        expect(evaluate('$(local.maxLevel)', ctx, { maxLevel: 1 })).toMatchObject({ ok: true, value: 1 });
        useRuleset({ ...ruleset(), defaultLocal: () => ({ maxLevel: 42 }) });
        expect(evaluate('$(local.maxLevel)', ctx)).toMatchObject({ ok: true, value: 42 });
    });
});
