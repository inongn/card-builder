import { describe, expect, it } from 'vitest';
import { formatActivityMechanic, formatActivityMechanicEs } from '../../../../src/i18n/mechanic';

// Cluster 4 of mechanic schema v2: statModifier (multiply, jump, reach), damage timing/extra, light, sense, defense (all/except).
const ch = { meta: { level: 5 }, attributes: {}, resources: [], activities: [] };
const act = (payloads: unknown, extra: Record<string, unknown> = {}) => ({
    id: 'x', name: 'X', time: 'action', range: 'self',
    mechanic: { pattern: 'automatic', target: { type: 'self' }, payloads, ...extra },
});
const other = { target: { type: 'single', range: '30 feet' } };
const en = (payloads: unknown) => formatActivityMechanic(act(payloads), ch);
const es = (payloads: unknown) => formatActivityMechanicEs(act(payloads), ch, {});
const enO = (payloads: unknown) => formatActivityMechanic(act(payloads, other), ch);
const esO = (payloads: unknown) => formatActivityMechanicEs(act(payloads, other), ch, {});
const has = (out: string, s: string) => expect(out.toLowerCase()).toContain(s.toLowerCase());

describe('structured statModifier', () => {
    it('halved and doubled, for the bearer and for another creature', () => {
        const half = [{ type: 'statModifier', stat: 'speed', operation: 'multiply', value: 0.5, duration: 'start_of_your_next_turn' }];
        has(enO(half), 'has its Speed halved until the start of your next turn');
        has(esO(half), 've su Velocidad reducida a la mitad hasta el inicio de tu siguiente turno');
        const dbl = [{ type: 'statModifier', stat: 'jump', operation: 'multiply', value: 2, duration: { for: { amount: 1, unit: 'turn' } } }];
        has(en(dbl), 'Your jump distance is doubled for the turn');
        has(es(dbl), 'Tu distancia de salto se duplica durante el turno');
    });
    it('increases and reductions in feet', () => {
        const up = [{ type: 'statModifier', stat: 'speed', operation: 'add', value: 10, duration: 'end_of_current_turn' }];
        has(en(up), 'Your Speed increases by 10 feet until the end of the current turn');
        has(es(up), 'Tu Velocidad aumenta en 10 pies hasta el final del turno actual');
        const down = [{ type: 'statModifier', stat: 'speed', operation: 'subtract', value: 10 }];
        has(enO(down), 'has its Speed reduced by 10 feet');
        has(esO(down), 've su Velocidad reducida en 10 pies');
        expect(enO([{ type: 'statModifier', stat: 'speed', operation: 'add', value: 10 }])).not.toContain('Speed feet');
    });
});

describe('damage with a timing or marked extra', () => {
    it('at the end of the next turn, each turn, once per turn', () => {
        const next = [{ type: 'damage', dice: '2d4', damageType: 'acid', timing: { at: 'endOfTurn', of: 'target', next: true } }];
        has(enO(next), 'takes 2d4 Acid damage at the end of its next turn');
        has(esO(next), 'recibe 2d4 de daño de ácido al final de su siguiente turno');
        const each = [{ type: 'damage', dice: '1d6', damageType: 'piercing', extra: true, timing: { at: 'startOfTurn', of: 'target', recurring: true } }];
        has(enO(each), 'takes an extra 1d6 Piercing damage at the start of each of its turns');
        has(esO(each), 'recibe 1d6 de daño perforante adicional al inicio de cada uno de sus turnos');
        const once = [{ type: 'damage', dice: '1d6', damageType: 'acid', extra: true, timing: { at: 'onHit', of: 'you', oncePerTurn: true } }];
        has(en(once), 'once per turn, deal an extra 1d6 Acid damage');
        has(es(once), 'una vez por turno, infliges 1d6 de daño de ácido adicional');
        const flat = [{ type: 'damage', dice: '$(attributes.prof)', damageType: 'radiant', extra: true, timing: { at: 'onHit', of: 'you', oncePerTurn: true } }];
        has(en(flat), 'deal $(attributes.prof) extra Radiant damage');
        const hit = [{ type: 'damage', dice: '1d6', damageType: 'force', extra: true, timing: { at: 'onHit', of: 'you' } }];
        has(en(hit), 'your attacks deal an extra 1d6 Force damage to the target');
    });
});

describe('light, sense and defense', () => {
    it('light radii', () => {
        has(enO([{ type: 'light', bright: 5 }]), 'sheds Bright Light in a 5-foot radius');
        has(en([{ type: 'light', bright: 10, dim: 10 }]), 'shed Bright Light in a 10-foot radius and Dim Light for an additional 10 feet');
        has(es([{ type: 'light', bright: 10, dim: 10 }]), 'emites Luz Brillante en un radio de 10 pies y Luz Tenue durante 10 pies adicionales');
        has(esO([{ type: 'light', dim: 10 }]), 'emite Luz Tenue en un radio de 10 pies');
    });
    it('the three senses', () => {
        has(en([{ type: 'sense', kind: 'knowLocation' }]), "you know the target's location");
        has(es([{ type: 'sense', kind: 'knowLocation' }]), 'conoces la ubicación del objetivo');
        has(en([{ type: 'sense', kind: 'perceiveThrough', duration: 'end_of_your_next_turn' }]), "perceive through the target's senses until the end of your next turn");
        has(es([{ type: 'sense', kind: 'perceiveThrough' }]), 'percibes a través de los sentidos del objetivo');
        has(en([{ type: 'sense', kind: 'telepathy', count: 3 }]), 'gain telepathy to simultaneously contact up to 3 creatures');
        has(es([{ type: 'sense', kind: 'telepathy', count: 3 }]), 'ganas telepatía para contactar simultáneamente hasta 3 criaturas');
    });
    it('Resistance to every damage type except some, while Raging', () => {
        const p = [{ type: 'defense', defense: 'resistance', damageTypes: 'all', except: ['force', 'necrotic', 'psychic', 'radiant'], duration: { while: 'raging' } }];
        has(en(p), 'gain Resistance to every damage type except Force, Necrotic, Psychic, and Radiant while Raging');
        has(es(p), 'Ganas Resistencia a todos los tipos de daño excepto Fuerza, Necrótico, Psíquico y Radiante mientras estés en Furia');
    });
});

describe('a duration shared by the predicates of one clause', () => {
    it('is said once', () => {
        const p = [
            { type: 'light', dim: 10, duration: 'end_of_your_next_turn' },
            { type: 'restriction', blocks: ['benefitFromInvisible'], duration: 'end_of_your_next_turn' },
        ];
        const e = enO(p);
        has(e, "sheds Dim Light in a 10-foot radius and can't benefit from the Invisible condition until the end of your next turn");
        expect(e.match(/until the end of your next turn/g)).toHaveLength(1);
        expect(esO(p).match(/hasta el final de tu siguiente turno/g)).toHaveLength(1);
    });
});
