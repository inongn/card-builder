import { describe, expect, it } from 'vitest';
import { formatActivityMechanic, formatActivityMechanicEs } from '../../../../src/i18n/mechanic';

// Cluster 3 of mechanic schema v2: rollModifier, damageReduction, restriction (both languages).
const lc = (s: string) => s.toLowerCase();
const ch = { meta: { level: 5 }, attributes: {}, resources: [], activities: [] };
const act = (payloads: unknown, extra: Record<string, unknown> = {}) => ({
    id: 'x', name: 'X', time: 'action', range: 'self',
    mechanic: { pattern: 'automatic', target: { type: 'self' }, payloads, ...extra },
});
const en = (payloads: unknown) => formatActivityMechanic(act(payloads), ch).toLowerCase();
const es = (payloads: unknown) => formatActivityMechanicEs(act(payloads), ch, {}).toLowerCase();

/** A mechanic aimed at another creature ("the target"). */
const other = { target: { type: 'single', range: '30 feet' } };
const enO = (payloads: unknown) => formatActivityMechanic(act(payloads, other), ch);
const esO = (payloads: unknown) => formatActivityMechanicEs(act(payloads, other), ch, {});

describe('structured rollModifier', () => {
    it('bonus to one of several rolls, with ability and skills', () => {
        const p = [{ type: 'rollModifier', mode: 'bonus', dice: '1d8', rolls: [{ kind: 'check', ability: 'dex', skill: 'stealth' }, { kind: 'initiative' }] }];
        expect(en(p)).toContain(lc('add 1d8 to a Dexterity (Stealth) check or Initiative roll'));
        expect(es(p)).toContain(lc('añades 1d8 a una prueba de Destreza (Sigilo) o una tirada de iniciativa'));
        const q = [{ type: 'rollModifier', mode: 'bonus', dice: '1d6', rolls: [{ kind: 'check', ability: 'cha', skill: ['intimidation', 'performance', 'persuasion'] }] }];
        expect(en(q)).toContain(lc('add 1d6 to a Charisma (Intimidation, Performance, or Persuasion) check'));
        expect(es(q)).toContain(lc('añades 1d6 a una prueba de Carisma (Intimidación, Interpretación o Persuasión)'));
    });
    it('a lone Initiative roll and the triggering roll', () => {
        expect(en([{ type: 'rollModifier', mode: 'bonus', dice: '1d4', rolls: [{ kind: 'initiative' }] }])).toContain(lc('add 1d4 to Initiative'));
        expect(en([{ type: 'rollModifier', mode: 'penalty', dice: '1d6' }])).toContain(lc('subtract 1d6 from the roll'));
        expect(es([{ type: 'rollModifier', mode: 'penalty', dice: '1d6' }])).toContain(lc('restas 1d6 de la tirada'));
    });
    it('Advantage on several kinds of roll, with an ability and a duration', () => {
        const p = [{ type: 'rollModifier', mode: 'advantage', rolls: [{ kind: 'check', ability: 'str' }, { kind: 'save', ability: 'str' }], scope: 'all' }];
        expect(en(p)).toContain(lc('have Advantage on Strength checks and Strength saving throws'));
        expect(es(p)).toContain(lc('tienes Ventaja en las pruebas de Fuerza y las tiradas de salvación de Fuerza'));
        const q = [{ type: 'rollModifier', mode: 'advantage', rolls: [{ kind: 'attack', ability: 'str' }], scope: 'all', duration: 'start_of_your_next_turn' }];
        expect(en(q)).toContain(lc('have Advantage on Strength-based attack rolls until the start of your next turn'));
        expect(es(q)).toContain(lc('tienes Ventaja en las tiradas de ataque basadas en Fuerza hasta el inicio de tu siguiente turno'));
        const r = [{ type: 'rollModifier', mode: 'advantage', rolls: [{ kind: 'check', ability: 'str', skill: 'athletics' }, { kind: 'check', ability: 'dex', skill: 'acrobatics' }], scope: 'all' }];
        expect(en(r)).toContain(lc('have Advantage on Strength (Athletics) and Dexterity (Acrobatics) checks'));
        expect(es(r)).toContain(lc('tienes Ventaja en las pruebas de Fuerza (Atletismo) y de Destreza (Acrobacias)'));
    });
    it('agrees with a third-person subject', () => {
        const p = [{ type: 'rollModifier', mode: 'disadvantage', rolls: [{ kind: 'attack' }], attackTarget: 'othersThanYou', duration: 'end_of_your_next_turn' }];
        expect(enO(p)).toContain('One creature within 30 feet has Disadvantage on attack rolls against targets other than you until the end of your next turn');
        expect(esO(p)).toContain('Una criatura a 30 pies tiene Desventaja en las tiradas de ataque contra objetivos distintos de ti hasta el final de tu siguiente turno');
        const q = [{ type: 'rollModifier', mode: 'bonus', dice: '1d6', rolls: [{ kind: 'd20Test' }], scope: 'next' }];
        expect(enO(q)).toContain('adds 1d6 to its next D20 Test');
        expect(esO(q)).toContain('añade 1d6 a su siguiente Prueba de d20');
    });
    it('attack rolls against the bearer', () => {
        const p = [{ type: 'rollModifier', mode: 'advantage', rolls: [{ kind: 'attack' }], who: 'attackersAgainst' }];
        expect(en(p)).toContain(lc('attack rolls against you have Advantage'));
        expect(es(p)).toContain(lc('las tiradas de ataque contra ti tienen Ventaja'));
        expect(enO(p)).toContain('Attack rolls against the target have Advantage');
    });
});

describe('structured damageReduction', () => {
    it('dice, by the sentence form of the source', () => {
        const red = (source?: string) => [{ type: 'damageReduction', amount: '1d10+3', ...(source ? { source } : {}) }];
        expect(en(red())).toContain(lc('reduce the damage taken by 1d10+3'));
        expect(en(red('triggering'))).toContain(lc('reduce the damage by 1d10+3'));
        expect(en(red('incomingAttack'))).toContain(lc('reduce incoming attack damage by 1d10+3'));
        expect(en(red('fall'))).toContain(lc('reduce any fall damage you take by 1d10+3'));
        expect(es(red())).toContain(lc('reduces el daño recibido en 1d10+3'));
        expect(es(red('triggering'))).toContain(lc('reduces el daño en 1d10+3'));
        expect(es(red('incomingAttack'))).toContain(lc('reduces el daño de ataque recibido en 1d10+3'));
        expect(es(red('fall'))).toContain(lc('reduces en 1d10+3 cualquier daño por caída que recibas'));
    });
    it('halving, rounding down and cancelling a Critical Hit', () => {
        const p = [{ type: 'damageReduction', amount: 'half', rounding: 'down', cancelsCriticalHit: true }];
        expect(en(p)).toContain(lc("halve the attack's damage (round down), and if the attack was a Critical Hit, its Critical Hit effects are canceled"));
        expect(es(p)).toContain(lc('reduces a la mitad el daño del ataque (redondeando hacia abajo), y si el ataque fue un Impacto Crítico, sus efectos de Impacto Crítico se cancelan'));
    });
    it('dropping to a fixed number of Hit Points', () => {
        const p = [{ type: 'damageReduction', then: { setHp: 1 } }];
        expect(en(p)).toContain(lc('drop to 1 Hit Point instead'));
        expect(es(p)).toContain(lc('pasas a tener 1 Punto de Golpe en su lugar'));
    });
});

describe('restriction', () => {
    it('lists what the creature cannot do, in the right person', () => {
        const p = [{ type: 'restriction', blocks: ['reactions', 'opportunityAttacks'], duration: 'start_of_its_next_turn' }];
        expect(enO(p)).toContain("One creature within 30 feet can't take Reactions or make Opportunity Attacks until the start of its next turn");
        expect(esO(p)).toContain('Una criatura a 30 pies no puede realizar Reacciones ni realizar Ataques de Oportunidad hasta el inicio de su siguiente turno');
        expect(en([{ type: 'restriction', blocks: ['regainHitPoints'] }])).toContain("can't regain hit points");
        expect(es([{ type: 'restriction', blocks: ['regainHitPoints'] }])).toContain('no puedes recuperar puntos de golpe');
    });
    it('every block has a phrase in both languages', () => {
        const blocks = ['reactions', 'opportunityAttacks', 'bonusAction', 'actionOrBonusAction', 'bothActionAndBonusAction', 'regainHitPoints', 'benefitFromInvisible', 'benefitFromCover', 'lie', 'verbalSpells'];
        for (const b of blocks) {
            const e = enO([{ type: 'restriction', blocks: [b] }]);
            const s = esO([{ type: 'restriction', blocks: [b] }]);
            expect(e).toMatch(/can't [a-z]/);
            expect(s).toMatch(/no puede [a-z]/);
        }
        expect(enO([{ type: 'restriction', blocks: ['actionOrBonusAction'] }])).toContain("can't take an action or a Bonus Action on its turn");
        expect(esO([{ type: 'restriction', blocks: ['bothActionAndBonusAction'] }])).toContain('no puede realizar a la vez una acción y una Acción Adicional en su turno');
        expect(enO([{ type: 'restriction', blocks: ['lie'] }])).toContain("can't knowingly tell a lie");
    });
    it('joins with another predicate of the same subject', () => {
        const p = [{ type: 'condition', condition: 'poisoned' }, { type: 'restriction', blocks: ['actionOrBonusAction'] }];
        expect(enO(p)).toContain("One creature within 30 feet has the Poisoned condition and can't take an action or a Bonus Action on its turn");
        expect(esO(p)).toContain('Una criatura a 30 pies sufre la condición de Envenenado y no puede realizar acciones ni Acciones Adicionales en su turno');
    });
});

describe('joining two predicates of one subject', () => {
    it('takes no comma before "and" (independent clauses and longer lists keep it)', () => {
        expect(en([{ type: 'cast', spell: 'moonbeam' }, { type: 'text', text: 'glow faintly' }])).toContain('cast moonbeam and glow faintly');
        expect(en([{ type: 'text', text: 'you gain speed' }, { type: 'text', text: 'your jump distance is doubled' }])).toContain('you gain speed, and your jump distance is doubled');
    });
});
