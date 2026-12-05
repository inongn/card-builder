import { describe, expect, it } from 'vitest';
import { describeMechanic, formatActivityMechanic, formatActivityMechanicEs, renderEn } from '../../../../src/i18n/mechanic';
import * as f from './fixtures';

/** EN and ES must interpret the mechanic the same way (es-drift items 1-7, 13). */
const both = (a: object, c: object = f.character) => [
    formatActivityMechanic(a as Record<string, unknown>, c as Record<string, unknown>),
    formatActivityMechanicEs(a as Record<string, unknown>, c as Record<string, unknown>, {}),
];
const dmg = (sides: number, type: string) => ({ type: 'damage', dice: { count: 1, sides }, damageType: type });

describe('es-drift unification', () => {
    it('#1 named succession blocks render inline in ES, like EN', () => {
        const a = {
            id: 'x', name: 'Rage', time: 'action', range: 'self',
            mechanic: { blocks: [
                { name: 'First', pattern: 'automatic', payloads: dmg(6, 'fire') },
                { name: 'Second', pattern: 'automatic', payloads: dmg(4, 'cold') },
            ] },
        };
        const [en, es] = both(a);
        expect(en).toContain(' **Second.** ');
        expect(es).toContain(' **Second.** ');
        expect(es).not.toContain('\n>');
    });

    it('#2 pattern: text prints the bare text in both languages', () => {
        const a = { id: 'x', name: 'Note', time: 'action', range: 'self', mechanic: { pattern: 'text', text: 'Free text.', payloads: dmg(6, 'fire') } };
        const [en, es] = both(a);
        expect(en).toBe('**Note.** Free text.');
        expect(es).toBe('**Note.** Free text.');
    });

    it('#3 a top-level trigger on a choice: reaction is Trigger/Response, otherwise Condition', () => {
        const mk = (reaction: boolean) => ({
            id: 'x', name: 'Pick', time: reaction ? 'reaction' : 'bonus_action', range: 'self',
            mechanic: { mode: 'choice', trigger: { event: 'hit_with_attack' }, blocks: [
                { name: 'A', pattern: 'automatic', payloads: dmg(6, 'fire') },
                { name: 'B', pattern: 'automatic', payloads: dmg(6, 'cold') },
            ] },
        });
        const [enR, esR] = both(mk(true));
        expect(enR).toContain('_Trigger:_');
        expect(esR).toContain('_Desencadenante:_');
        expect(esR).toContain('_Respuesta:_');
        const [enC, esC] = both(mk(false));
        expect(enC).toContain('_Condition:_');
        expect(esC).toContain('_Condición:_');
        expect(esC).not.toContain('_Efecto:_');
    });

    it('#4 ES keeps a space before _Crítico:_', () => {
        const a = {
            id: 'x', name: 'Strike', time: 'action', range: '5 feet',
            mechanic: { pattern: 'attack', attack: { classification: 'melee', bonus: 5 }, hit: dmg(8, 'piercing'), crit: dmg(6, 'fire') },
        };
        const [en, es] = both(a);
        expect(en).toContain('. _Critical Hit:_');
        expect(es).toContain('. _Crítico:_');
    });

    it('#6 trailing text on attack/save blocks is a capitalized, terminated sentence in both languages', () => {
        const atk = {
            id: 'x', name: 'Strike', time: 'action', range: '5 feet',
            mechanic: { pattern: 'attack', attack: { classification: 'melee', bonus: 5 }, hit: dmg(8, 'piercing'), text: 'the target is marked' },
        };
        const sv = {
            id: 'x', name: 'Burst', time: 'action', range: '30 feet',
            mechanic: { pattern: 'save', save: { ability: 'dex', dc: 15 }, failure: dmg(8, 'fire'), text: 'the area is lit' },
        };
        const [enA, esA] = both(atk);
        expect(enA.endsWith(' The target is marked.')).toBe(true);
        expect(esA.endsWith(' The target is marked.')).toBe(true);
        const [enS, esS] = both(sv);
        expect(enS.endsWith(' The area is lit.')).toBe(true);
        expect(esS.endsWith(' The area is lit.')).toBe(true);
    });

    it('#7 choice options inside a payload get the parent clause context in EN', () => {
        const a = {
            id: 'x', name: 'Burst', time: 'action', range: '30 feet',
            mechanic: {
                pattern: 'save', save: { ability: 'dex', dc: 15 }, trigger: { event: 'be_hit' },
                target: { aoe: { shape: 'sphere', size: 20 }, range: '30 feet' },
                failure: { type: 'choice', options: [
                    { name: 'One', payloads: [{ type: 'rollModifier', modifierType: 'advantage', targetRolls: ['attack'] }] },
                ] },
            },
        };
        const m = describeMechanic(a as Record<string, unknown>, f.character as Record<string, unknown>)!;
        expect(m.body.kind === 'single' && m.body.block.ctx.hasTrigger).toBe(true);
        // With the parent context (trigger present) the roll is "the attack roll", not "its next attack roll".
        expect(renderEn(m)).toContain('> **One**: Each target has Advantage on the attack roll');
    });

    it('#13 EN keeps condition location/text and stat-modifier end rules', () => {
        const cond = {
            id: 'x', name: 'Banish', time: 'action', range: '60 feet',
            mechanic: { pattern: 'automatic', payloads: { type: 'condition', condition: 'incapacitated', location: 'a demiplane', text: 'if it fails' } },
        };
        const [enC, esC] = both(cond);
        expect(enC).toContain('Incapacitated condition, banished to a demiplane if it fails');
        expect(esC).toContain(', desterrado a a demiplane if it fails');
        const stat = {
            id: 'x', name: 'Haste', time: 'action', range: 'self',
            mechanic: { pattern: 'automatic', payloads: { type: 'statModifier', stat: 'speed', value: 10, end: 'end_of_your_next_turn' } },
        };
        const [enS, esS] = both(stat);
        expect(enS).toContain('has its Speed increased by 10 feet until the end of your next turn');
        expect(esS).toContain('hasta el final de tu siguiente turno');
    });
});
