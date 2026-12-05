import { describe, expect, it } from 'vitest';
import { formatActivityMechanic, formatActivityMechanicEs } from './resolved';

// Follow-up renderer fixes: the remaining trigger filters, reach events, Mage Armor, thrown weapons, Touch, "different target".
const ch = { meta: { level: 5 }, attributes: { prof: 3 }, resources: [], activities: [] };
const act = (mechanic: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: 'x', name: 'X', time: 'action', range: 'self', ...extra, mechanic });
const auto = (payloads: unknown) => act({ pattern: 'automatic', target: { type: 'self' }, payloads });
const en = (a: unknown) => formatActivityMechanic(a as never, ch as never, {} as never);
const es = (a: unknown) => formatActivityMechanicEs(a as never, ch as never, {} as never);
const trig = (trigger: unknown) =>
    act({ pattern: 'automatic', trigger, target: { type: 'self' }, payloads: [{ type: 'text', text: 'do it' }] }, { time: 'reaction' });

describe('remaining trigger filters', () => {
    it('saveFilter ability and text', () => {
        const t = { event: 'fail_save', saveFilter: { ability: 'wis', text: 'against poison' } };
        expect(en(trig(t))).toContain('fail a Wisdom saving throw against poison');
        expect(en(trig({ ...t, subject: 'ally' }))).toContain('an ally fails a Wisdom saving throw against poison');
    });
    it('spellFilter.level', () => {
        expect(en(trig({ event: 'cast_spell', spellFilter: { level: 3 } }))).toContain('When you cast a level 3 spell.');
        expect(en(trig({ event: 'cast_spell', spellFilter: { school: 'evocation', level: 1 } }))).toContain('cast an Evocation spell of level 1');
        expect(es(trig({ event: 'cast_spell', spellFilter: { level: 3 } }))).toContain('Cuando lanzas un conjuro de nivel 3.');
        expect(es(trig({ event: 'cast_spell', spellFilter: { school: 'evocation', level: 1 } }))).toContain('lanzas un conjuro de Evocación de nivel 1');
    });
    it('weaponFilter', () => {
        const t = { event: 'hit_with_attack', weaponFilter: { weaponType: 'martial', classification: 'melee' } };
        expect(en(trig(t))).toContain('hit a creature with a melee martial weapon attack');
        expect(es(trig(t))).toContain('con un ataque de arma cuerpo a cuerpo marcial');
        const smite = { event: 'hit_with_attack', attackFilter: { type: 'weaponOrUnarmed' }, weaponFilter: { weaponType: 'simple' } };
        expect(en(trig(smite))).toContain('with a simple weapon or Unarmed Strike');
        expect(es(trig(smite))).toContain('con un arma simple o Ataque sin Armas');
    });
    it('checkFilter', () => {
        expect(en(trig({ event: 'make_check', checkFilter: { ability: 'dex', skill: 'stealth' } }))).toContain('make a Dexterity (Stealth) check');
        expect(en(trig({ event: 'make_check', checkFilter: { ability: ['str', 'dex'] } }))).toContain('make a Strength or Dexterity check');
        expect(en(trig({ event: 'fail_check', subject: 'creature', checkFilter: { skill: 'insight' } }))).toContain('a creature fails an Insight check');
        expect(es(trig({ event: 'make_check', checkFilter: { ability: 'dex', skill: 'stealth' } }))).toContain('haces una prueba de Destreza (Sigilo)');
        expect(es(trig({ event: 'fail_check', subject: 'creature', checkFilter: { ability: 'wis' } }))).toContain('una criatura falla una prueba de Sabiduría');
    });
    it('damageFilter', () => {
        expect(en(trig({ event: 'take_damage', damageFilter: { damageType: ['fire', 'cold'] } }))).toContain('take Fire or Cold damage');
        expect(en(trig({ event: 'take_damage', damageFilter: { classification: 'melee' } }))).toContain('take damage from a melee attack');
        expect(en(trig({ event: 'roll_damage', damageFilter: { damageType: 'radiant' } }))).toContain('roll Radiant damage');
        expect(es(trig({ event: 'take_damage', damageFilter: { damageType: 'fire' } }))).toContain('recibes daño de fuego');
        expect(es(trig({ event: 'roll_damage', damageFilter: { classification: 'spell' } }))).toContain('tiras el daño de un conjuro');
    });
    it('reach events (Opportunity Attack)', () => {
        expect(en(trig({ event: 'leave_reach' }))).toContain('When a creature you can see leaves your reach.');
        expect(es(trig({ event: 'leave_reach' }))).toContain('Cuando una criatura que puedas ver abandona tu alcance.');
        expect(en(trig({ event: ['leave_reach', 'enter_reach'] }))).toContain('When a creature you can see leaves your reach or enters your reach.');
        expect(es(trig({ event: ['leave_reach', 'enter_reach'] }))).toContain('Cuando una criatura que puedas ver abandona tu alcance');
    });
});

describe('Mage Armor, thrown weapons, Touch, wording', () => {
    it('statModifier set with abilityModifier', () => {
        const a = auto([{ type: 'statModifier', stat: 'ac', operation: 'set', value: 13, abilityModifier: 'dex' }]);
        expect(en(a)).toContain('base AC becomes 13 plus its Dexterity modifier');
        expect(es(a)).toContain('13 más su modificador de Destreza');
    });
    it('a thrown melee weapon has reach 5 feet and a thrown range', () => {
        const a = act({
            pattern: 'attack', attack: { classification: 'melee', type: 'weapon', bonus: 3, thrown: { normal: 20, long: 60 } },
            target: { type: 'single', range: '5 feet' }, hit: { type: 'damage', dice: '1d4', damageType: 'piercing' },
        });
        expect(en(a)).toContain('reach 5 feet (thrown, range 20/60 feet)');
        expect(es(a)).toContain('alcance de 5 pies (arrojadiza, alcance 20/60 pies)');
    });
    it('a touch attack prints Touch, not "reach Touch"', () => {
        const a = act({
            pattern: 'attack', attack: { classification: 'melee', type: 'spell', bonus: 5 }, target: { type: 'touch' },
            hit: { type: 'damage', dice: '1d10', damageType: 'necrotic' },
        }, { range: 'touch' });
        expect(en(a)).toContain('Melee Attack Roll:_ +5, Touch.');
        expect(es(a)).toContain('+5, Toque.');
    });
    it('"different target" is not rewritten to "different the target"', () => {
        expect(en(auto([{ type: 'text', text: 'the energy leaps to a different target within 30 feet' }]))).toContain('a different target within 30 feet');
    });
    it('an attribute the character lacks prints as [id], not as a raw expression', () => {
        const a = auto([{ type: 'text', text: 'add 1d$(attributes.superiorityDie) to the roll' }]);
        expect(en(a)).toContain('add 1d[superiorityDie] to the roll');
        expect(en(a)).not.toContain('$(');
    });
    it('a flat 0 damage bonus prints 0 (1 + a negative modifier)', () => {
        const a = act({ pattern: 'attack', attack: { classification: 'melee', bonus: 2 }, target: { type: 'single', range: '5 feet' }, hit: { type: 'damage', dice: { count: 0, sides: 0, bonus: 0 }, damageType: 'bludgeoning' } });
        expect(en(a)).toContain('_Hit:_ 0 Bludgeoning damage');
    });
});
