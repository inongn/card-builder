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
    it('a plain attack becomes rolls and a reach, with no text', () => {
        expect(parts(f.attack)).toEqual({
            text: '', duration: null,
            attack: { bonus: '+5', dice: '1d8+3', damageTypes: ['piercing'], reach: 'reach 5 feet' },
            upcast: '',
        });
        expect(parts(f.attack, 'es').attack?.reach).toBe('alcance de 5 pies');
    });

    it('an attack with more than one damage roll keeps its text', () => {
        const p = parts(f.saveHalf);
        expect(p.attack).toBeNull();
        expect(p.text).toBe(full(f.saveHalf));
    });

    it('splits the duration off the text', () => {
        const p = parts(fog);
        expect(p.duration).toEqual({ concentration: true, span: '1 hour' });
        expect(p.text).not.toMatch(/Concentration/);
        expect(full(fog)).toBe(`${p.text} _Concentration:_ Up to 1 hour.`);
        expect(parts(fog, 'es').duration).toEqual({ concentration: true, span: '1 hora' });
        expect(parts({ ...fog, duration: '10 minutes' }).duration).toEqual({ concentration: false, span: '10 minutes' });
    });

    it('returns the upcast clause as the text words it', () => {
        const hold = {
            id: 'hold', name: 'Hold', time: 'action', range: '60 feet', resource: 'level2SpellSlot',
            mechanic: {
                pattern: 'save', save: { ability: 'wis', dc: 15 }, target: { type: 'single', filter: 'humanoid', range: '60 feet' },
                failure: { type: 'condition', condition: 'paralyzed' },
                upcast: { resourceStep: 1, modifications: [{ path: 'target.count', add: 1 }] },
            },
        };
        expect(parts(hold).upcast).toBe('+1 Humanoid target');
        expect(parts(hold).text).toContain('_Upcast:_ +1 Humanoid target.');
        expect(parts(hold, 'es').upcast).toBe('+1 humanoide');
        expect(parts(hold, 'es').text).toContain('_Superior:_ +1 humanoide.');
    });
});
