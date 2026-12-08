import { describe, expect, it } from 'vitest';
import { resolveActivity } from '../../../../src/engine/sheet';
import { formatMechanic, formatMechanicParts } from '../../../../src/i18n/mechanic';
import * as f from './fixtures';

type Obj = Record<string, unknown>;
const parts = (a: Obj, lang = 'en') => formatMechanicParts(resolveActivity(a, { character: f.character, lang }), f.character, lang);
const full = (a: Obj, lang = 'en') => formatMechanic(resolveActivity(a, { character: f.character, lang }), f.character, lang);

const fog = {
    id: 'fog', name: 'Fog', time: 'action', range: '120 feet', duration: 'concentration, up to 1 hour',
    mechanic: { pattern: 'aura', target: { type: 'area', aoe: { shape: 'sphere', size: 20 }, range: '120 feet' }, text: 'fog', obscured: true },
};

describe('formatMechanicParts (play screen)', () => {
    it('a plain attack becomes a head with rolls and a short reach, with no text', () => {
        expect(parts(f.attack)).toEqual({
            text: '', duration: null, upcast: null,
            head: { bonus: '+5', save: null, dice: '1d8+3', damageTypes: ['piercing'], target: '5 ft', rider: '' },
        });
        expect(parts(f.attack, 'es').head?.target).toBe('5 pies');
    });

    it('an attack keeps its other effects as a rider sentence', () => {
        const whip = {
            ...f.attack, range: '30 feet',
            mechanic: {
                ...f.attack.mechanic,
                hit: [f.attack.mechanic.hit, { type: 'movement', movementType: 'forced', direction: 'pull', distance: 10 }],
            },
        };
        expect(parts(whip).head?.rider).toBe('The target is pulled up to 10 ft closer.');
        expect(parts(whip, 'es').head?.rider).toBe('El objetivo es atraído hasta 10 pies más cerca.');
        const twoRolls = { ...f.attack, mechanic: { ...f.attack.mechanic, hit: [f.attack.mechanic.hit, { type: 'damage', dice: { count: 1, sides: 8 }, damageType: 'fire' }] } };
        expect(parts(twoRolls).head?.rider).toBe('Plus 1d8 Fire.');
        const halfOnMiss = { ...f.attack, mechanic: { ...f.attack.mechanic, miss: { halfDamage: true } } };
        expect(parts(halfOnMiss).head?.rider).toBe('_Miss:_ Half damage.');
    });

    it('an emanation drops "centered on you"', () => {
        const clap = {
            id: 'clap', name: 'Clap', time: 'action', range: 'self',
            mechanic: {
                pattern: 'save', save: { ability: 'con', dc: 15 }, target: { aoe: { shape: 'emanation', size: 5 }, range: 'self' },
                failure: { type: 'damage', dice: { count: 1, sides: 6 }, damageType: 'thunder' },
            },
        };
        expect(parts(clap).head?.target).toBe('5-ft Emanation');
        expect(parts(clap, 'es').head?.target).toBe('emanación de 5 pies');
    });

    it('a save becomes a head with the abbreviated ability and DC, its area, and the rest as a rider', () => {
        const p = parts(f.saveHalf);
        expect(p.text).toBe('');
        expect(p.head).toEqual({
            bonus: null, save: { ability: 'DEX', dc: '15' }, dice: '8d6', damageTypes: ['fire'],
            target: '20-ft-radius Sphere within 60 ft',
            rider: 'Each target is Prone. _Success:_ Half damage.',
        });
        expect(parts(f.saveHalf, 'es').head?.save).toEqual({ ability: 'DES', dc: '15' });
    });

    it('anything else keeps its text, and its upcast comes apart', () => {
        const p = parts(f.healingUpcast);
        expect(p.head).toBeNull();
        expect(p.text).not.toMatch(/Upcast/);
        expect(p.upcast).toEqual({ text: '_Upcast:_ +1d8 healing.', rollable: true });
        expect(full(f.healingUpcast)).toBe(`${p.text} ${p.upcast?.text}`);
        expect(parts(f.auraSuccession).head).toBeNull();
    });

    it('an upcast that only adds targets is not a roll', () => {
        const charm = {
            id: 'charm', name: 'Charm', time: 'action', range: '30 feet', resource: 'level1SpellSlot',
            mechanic: {
                pattern: 'save', save: { ability: 'wis', dc: 15 }, target: { filter: ['humanoid'], range: '30 feet' },
                failure: { type: 'condition', condition: 'charmed' },
                upcast: { modifications: [{ path: 'target.count', add: 1 }] },
            },
        };
        const p = parts(charm);
        expect(p.head).toMatchObject({ save: { ability: 'WIS', dc: '15' }, dice: null, target: 'one humanoid within 30 ft' });
        expect(p.upcast?.rollable).toBe(false);
    });

    it('splits the duration off the text', () => {
        const p = parts(fog);
        expect(p.duration).toEqual({ concentration: true, span: '1 hour' });
        expect(p.text).not.toMatch(/Concentration/);
        expect(full(fog)).toBe(`${p.text} _Concentration:_ Up to 1 hour.`);
        expect(parts(fog, 'es').duration).toEqual({ concentration: true, span: '1 hora' });
        expect(parts({ ...fog, duration: '10 minutes' }).duration).toEqual({ concentration: false, span: '10 minutes' });
    });
});
