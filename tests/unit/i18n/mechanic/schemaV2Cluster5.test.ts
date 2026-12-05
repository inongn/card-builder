import { describe, expect, it } from 'vitest';
import { formatActivityMechanic, formatActivityMechanicEs } from '../../../../src/i18n/mechanic';

// Cluster 5 of mechanic schema v2: structured triggers and choice prompts (both languages).
const ch = { meta: { level: 5 }, attributes: {}, resources: [], activities: [] };
const trig = (trigger: unknown) => ({
    id: 'x', name: 'X', time: 'reaction', range: 'self',
    mechanic: { pattern: 'automatic', trigger, target: { type: 'self' }, payloads: [{ type: 'text', text: 'do it' }] },
});
const en = (trigger: unknown) => formatActivityMechanic(trig(trigger), ch);
const es = (trigger: unknown) => formatActivityMechanicEs(trig(trigger), ch, {});

describe('structured triggers', () => {
    it('a standard action', () => {
        const t = { event: 'take_action', actionFilter: { action: 'influence' } };
        expect(en(t)).toContain('When you take the Influence action');
        expect(es(t)).toContain('Cuando realizas la acción de Influir');
    });
    it('while Raging and once per turn', () => {
        const hit = { event: 'hit_with_attack', attackFilter: { type: 'weaponOrUnarmed' }, while: 'raging' };
        expect(en(hit)).toContain('While Raging, when you hit a creature with a weapon or Unarmed Strike');
        expect(es(hit)).toContain('Mientras estés en Furia, cuando impactas a una criatura con un arma o Ataque sin Armas');
        const dmg = { event: 'take_damage', subject: 'creature', while: 'raging' };
        expect(en(dmg)).toContain('While Raging, when a creature takes damage');
        expect(es(dmg)).toContain('Mientras estés en Furia, cuando una criatura recibe daño');
        const once = { event: 'restore_hit_points', frequency: 'oncePerTurn' };
        expect(en(once)).toContain('Once per turn when you restore Hit Points to a creature with a spell');
        expect(es(once)).toContain('Una vez por turno, cuando restauras Puntos de Golpe a una criatura con un conjuro');
    });
    it('a rest and a range', () => {
        expect(en({ event: 'finish_long_rest' })).toContain('When you finish a Long Rest');
        expect(es({ event: 'finish_long_rest' })).toContain('Cuando terminas un Descanso Largo');
        const r = { event: 'fail_save', range: 30 };
        expect(en(r)).toContain('When you or a creature within 30 feet fail a saving throw');
        expect(es(r)).toContain('Cuando tú o una criatura a 30 pies fallan una tirada de salvación');
    });
});

describe('choice prompts', () => {
    const choice = (prompt: unknown, trigger?: unknown) => ({
        id: 'x', name: 'X', time: 'action', range: 'self',
        mechanic: {
            mode: 'choice', prompt, ...(trigger ? { trigger } : {}),
            blocks: [
                { pattern: 'automatic', name: 'One', target: { type: 'self' }, payloads: [{ type: 'text', text: 'do one' }] },
                { pattern: 'automatic', name: 'Two', target: { type: 'self' }, payloads: [{ type: 'text', text: 'do two' }] },
            ],
        },
    });
    it('chooseOne, transformation and a roll table', () => {
        expect(formatActivityMechanic(choice('chooseOne'), ch)).toContain('Choose one of the following:');
        expect(formatActivityMechanicEs(choice('chooseOne'), ch, {})).toContain('Elige una de las siguientes opciones:');
        expect(formatActivityMechanic(choice('transformation'), ch)).toContain('Choose one of the following transformations:');
        expect(formatActivityMechanicEs(choice('transformation'), ch, {})).toContain('Elige una de las siguientes transformaciones:');
        const roll = { rollTable: { dice: '1d6' } };
        expect(formatActivityMechanic(choice(roll, { event: 'finish_long_rest' }), ch)).toContain('When you finish a Long Rest.');
        expect(formatActivityMechanic(choice(roll, { event: 'finish_long_rest' }), ch)).toContain('Roll 1d6 to determine the effect:');
        expect(formatActivityMechanicEs(choice(roll, { event: 'finish_long_rest' }), ch, {})).toContain('Tira 1d6 para determinar el efecto:');
    });
});
