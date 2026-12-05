import { describe, expect, it } from 'vitest';
const lc = (s: string) => s.toLowerCase();
import { formatActivityMechanic, formatActivityMechanicEs } from '../../../../src/i18n/mechanic';

const ch = { meta: { level: 5 }, attributes: {}, resources: [], activities: [] };
const act = (payloads: unknown, extra: Record<string, unknown> = {}) => ({
    id: 'x', name: 'X', time: 'action', range: 'self',
    mechanic: { pattern: 'automatic', target: { type: 'self' }, payloads, ...extra },
});
const en = (payloads: unknown, a: Record<string, unknown> = {}) => formatActivityMechanic({ ...act(payloads), ...a }, ch).toLowerCase();
const es = (payloads: unknown, tr: Record<string, unknown> = {}, a: Record<string, unknown> = {}) =>
    formatActivityMechanicEs({ ...act(payloads), ...a }, ch, tr).toLowerCase();

describe('duration (any payload)', () => {
    const text = (duration: unknown) => [{ type: 'text', text: 'you gain speed', duration }];
    it.each([
        ['start_of_your_next_turn', 'until the start of your next turn', 'hasta el inicio de tu siguiente turno'],
        ['end_of_its_next_turn', 'until the end of its next turn', 'hasta el final de su siguiente turno'],
        ['end_of_current_turn', 'until the end of the current turn', 'hasta el final del turno actual'],
        [{ for: { amount: 1, unit: 'minute' } }, 'for 1 minute', 'durante 1 minuto'],
        [{ for: { amount: 3, unit: 'round' } }, 'for 3 rounds', 'durante 3 asaltos'],
        [{ for: { amount: 1, unit: 'turn' } }, 'for the turn', 'durante el turno'],
        [{ while: 'raging' }, 'while raging', 'mientras estés en Furia'],
    ])('%j trails the clause', (duration, enPhrase, esPhrase) => {
        expect(en(text(duration))).toContain(lc(`you gain speed ${enPhrase}`));
        const tr = { $mechanic: { texts: { 'a/x:mechanic.payloads[0].text': { text: 'ganas velocidad', source: '' } } } };
        const stamped = [{ $k: 'a/x:mechanic.payloads[0]', type: 'text', text: 'you gain speed', duration }];
        expect(es(stamped, tr)).toContain(lc(`ganas velocidad ${esPhrase}`));
    });

    it('`while: active` leads the clause', () => {
        const p = [{ type: 'cast', spell: 'command', duration: { while: 'active' } }];
        expect(en(p)).toContain(lc('while active, cast Command'));
        expect(es(p, { command: { name: 'orden imperiosa' } })).toContain(lc('mientras esté activo, lanzas orden imperiosa'));
    });
});

describe('structured action', () => {
    it('a single standard action', () => {
        expect(en([{ type: 'action', action: 'dash' }])).toContain(lc('take the Dash action'));
        expect(es([{ type: 'action', action: 'dash' }])).toContain(lc('realizas la acción de Correr'));
    });
    it('one of several actions', () => {
        const p = [{ type: 'action', options: ['dash', 'disengage', 'hide'] }];
        expect(en(p)).toContain(lc('take the Dash, Disengage, or Hide action'));
        expect(es(p)).toContain(lc('realizas la acción de Correr, Desengancharse o Esconderse'));
    });
    it('all of several actions', () => {
        const p = [{ type: 'action', all: ['disengage', 'dodge'] }];
        expect(en(p)).toContain(lc('take both the Disengage and Dodge actions'));
        expect(es(p)).toContain(lc('realizas tanto la acción de Desengancharse como la de Esquivar'));
    });
    it('counted unarmed strikes and named attacks (numbers up to ten become words)', () => {
        expect(en([{ type: 'action', action: 'unarmedStrike', count: 1 }])).toContain(lc('make one Unarmed Strike'));
        expect(en([{ type: 'action', action: 'unarmedStrike', count: '$(2 + 1)' }])).toContain(lc('make three Unarmed Strikes'));
        expect(en([{ type: 'action', action: 'attack', attackName: 'Rend', count: 2 }])).toContain(lc('make two Rend attacks'));
        expect(es([{ type: 'action', action: 'unarmedStrike', count: 2 }])).toContain(lc('realizas dos Golpes Sin Armas'));
        expect(es([{ type: 'action', action: 'attack', attackName: 'Rend', count: 2 }])).toContain(lc('realizas dos ataques de Desgarrar'));
        expect(es([{ type: 'action', action: 'attack', attackName: 'Bestial Strike', count: 2 }])).toContain(lc('realizas dos Ataques Bestiales'));
    });
    it('uses the third person for a statblock subject', () => {
        const a = { subject: 'The beast', subjectEs: 'La bestia' };
        expect(es([{ type: 'action', action: 'attack', attackName: 'Slam', count: 2 }], {}, a)).toContain(lc('realiza dos ataques de Golpe'));
    });
    it('a companion acts on command', () => {
        const p = [{ type: 'action', action: 'attack', actor: 'familiar' }];
        expect(en(p)).toContain(lc('command your familiar to take the Attack action'));
        expect(es(p)).toContain(lc('ordenas a tu familiar que realice la acción de Atacar'));
    });
    it('keeps the authored position among text clauses', () => {
        const p = [{ type: 'action', all: ['disengage', 'dash'] }, { type: 'text', text: 'your jump distance is doubled' }];
        expect(en(p)).toContain(lc('take both the Disengage and Dash actions, and your jump distance is doubled'));
    });
});

describe('cast', () => {
    it('plain, without a slot, as a different casting time, without material components', () => {
        const tr = { command: { name: 'orden imperiosa' }, mistyStep: { name: 'paso brumoso' } };
        expect(en([{ type: 'cast', spell: 'mistyStep' }])).toContain(lc('cast Misty Step'));
        expect(es([{ type: 'cast', spell: 'mistyStep' }], tr)).toContain(lc('lanzas paso brumoso'));
        const p = [{ type: 'cast', spell: 'command', castingTime: 'bonus_action', noSlot: true }];
        expect(en(p)).toContain(lc('cast Command as a Bonus Action without expending a spell slot'));
        expect(es(p, tr)).toContain(lc('lanzas orden imperiosa como Acción Adicional sin gastar un espacio de conjuro'));
        const q = [{ type: 'cast', spell: 'command', noSlot: true, noMaterial: true }];
        expect(en(q)).toContain(lc('without expending a spell slot or requiring Material components'));
        expect(es(q, tr)).toContain(lc('sin gastar un espacio de conjuro ni requerir componentes Materiales'));
    });
});

describe('finesse attack classification', () => {
    const a = {
        id: 'dagger', name: 'Dagger', time: 'action', range: '20 feet',
        mechanic: { pattern: 'attack', attack: { classification: 'finesse', bonus: 3 }, hit: { type: 'damage', dice: { count: 1, sides: 4 }, damageType: 'piercing' } },
    };
    it('is a melee attack roll in both languages', () => {
        expect(formatActivityMechanic(a, ch)).toContain('_Melee Attack Roll:_');
        expect(formatActivityMechanicEs(a, ch, {})).toContain('_Ataque Cuerpo a Cuerpo:_');
    });
});
