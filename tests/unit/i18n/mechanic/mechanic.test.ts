import { describe, expect, it } from 'vitest';
import { describeMechanic, formatActivityMechanic, formatActivityMechanicEs, formatMechanic, renderEn, renderEs } from '../../../../src/i18n/mechanic';
import type { Block, MechanicIR } from '../../../../src/i18n/mechanic';
import * as f from './fixtures';

const ir = (a: object, c: object = f.character, translations?: Record<string, unknown>) => {
    const out = describeMechanic(a as Record<string, unknown>, c as Record<string, unknown>, { translations });
    if (!out) throw new Error('no IR');
    return out;
};
const single = (m: MechanicIR): Block => {
    if (m.body.kind !== 'single') throw new Error(`body is ${m.body.kind}`);
    return m.body.block;
};

describe('describeMechanic: language-free IR', () => {
    it('attack: resolved bonus, range, dice', () => {
        const m = ir(f.attack);
        expect(m.name).toBe('Bite');
        const b = single(m);
        expect(b.attack).toMatchObject({ classification: 'melee', bonus: '+5' });
        expect(b.range).toBe('5 feet');
        expect(b.attack?.hit).toEqual([
            { kind: 'damage', dice: { text: '1d8+3', min: null }, types: ['piercing'], text: null, timing: null, extra: false },
        ]);
    });

    it('save with half damage: structured success, merged payload order, multi-target flag', () => {
        const b = single(ir(f.saveHalf));
        expect(b.save).toMatchObject({ ability: 'dex', dc: '15' });
        expect(b.save?.success).toEqual({ kind: 'structured', halfDamage: true, payloads: null, text: null });
        expect(b.save?.failure?.map(p => p.kind)).toEqual(['damage', 'condition']);
        expect(b.ctx).toMatchObject({ isSave: true, multiSave: true, targetSelf: false });
        expect(b.target?.aoe).toEqual({ shape: 'sphere', size: '20' });
    });

    it('aura succession: ordered blocks, titles, duration', () => {
        const m = ir(f.auraSuccession);
        expect(m.duration).toEqual({ kind: 'concentration', text: '1 minute' });
        if (m.body.kind !== 'succession') throw new Error('expected succession');
        expect(m.body.blocks.map(b => [b.pattern, b.index, b.name?.raw ?? null])).toEqual([
            ['aura', 0, null], ['save', 1, 'Burn'],
        ]);
        expect(m.body.blocks[0].aura).toMatchObject({ shape: 'emanation', size: '10', difficultTerrain: true });
    });

    it('healing with upcast: label parts, no change to the base dice', () => {
        const m = ir(f.healingUpcast);
        expect(single(m).healing?.dice).toEqual({ text: '1d8+3', min: null });
        expect(m.upcast).toEqual({ kind: 'parts', parts: [{ kind: 'healing', prefix: '+1', sides: 'd8', temp: false }] });
    });

    it('warlock upcast: modifications applied silently, no label', () => {
        const m = ir(f.warlockUpcast, f.warlock);
        expect(m.upcast).toBeNull();
        expect(single(m).attack?.hit?.[0]).toMatchObject({ kind: 'damage', dice: { text: '4d8' } });
    });

    it('choice mode: blocks restart at index 0', () => {
        const m = ir(f.choice);
        if (m.body.kind !== 'choice') throw new Error('expected choice');
        expect(m.body.blocks.map(b => [b.index, b.name?.raw])).toEqual([[0, 'Fire'], [0, 'Cold']]);
    });

    it('statblock action keeps both subject phrases', () => {
        const b = single(ir(f.statblockAction));
        expect(b.subject).toEqual({ you: false, en: 'The beast', es: 'La bestia' });
    });

    it('translations add `tr` to free text without changing the English value', () => {
        const b = single(ir(f.auraSuccession.mechanic.blocks[0] && { ...f.auraSuccession, mechanic: f.auraSuccession.mechanic.blocks[0] }, f.character, f.es));
        expect(b.text).toEqual({ key: 'aura/aura:mechanic.blocks[0].text', raw: 'a bright light', text: 'a bright light', tr: 'una luz brillante' });
    });

    it('is JSON-serialisable plain data', () => {
        const m = ir(f.saveHalf);
        expect(JSON.parse(JSON.stringify(m))).toEqual(m);
    });
});

describe('renderers', () => {
    it.each([
        ['attack', f.attack, f.character,
            '**Bite.** _Melee Attack Roll:_ +5, reach 5 feet. _Hit:_ 1d8+3 Piercing damage.',
            '**Mordisco.** _Ataque Cuerpo a Cuerpo:_ +5, alcance de 5 pies. _Impacto:_ 1d8+3 de daño perforante.'],
        ['save half damage', f.saveHalf, f.character,
            '**Burst.** _Dexterity Saving Throw:_ DC 15, each creature in a 20-foot-radius Sphere centered on a point within 60 feet. _Failure:_ 8d6 Fire damage, and each target is Prone. _Success:_ Half damage.',
            '**Estallido.** _Salvada de Destreza:_ CD 15, cada criatura en una esfera de 20 pies de radio centrada en un punto a 60 pies. _Fallo:_ 8d6 de daño de fuego y cada objetivo queda Derribado. _Éxito:_ La mitad del daño.'],
        ['aura succession', f.auraSuccession, f.character,
            '**Aura.** A 10-foot-radius Emanation of bright light appears centered on you and creates Difficult Terrain. **Burn.** _Constitution Saving Throw:_ DC 14, creatures of your choice. _Failure:_ 2d6 Radiant damage. _Concentration:_ Up to 1 minute.',
            '**Aura.** Aparece una emanación de 10 pies de radio de una luz brillante centrada en ti y crea Terreno Difícil. **Burn.** _Salvada de Constitución:_ CD 14, criaturas que elijas. _Fallo:_ 2d6 de daño radiante. _Concentración:_ Hasta 1 minuto.'],
        ['healing upcast', f.healingUpcast, f.character,
            '**Cure Wounds.** One creature you touch regains 1d8+3 Hit Points. _Upcast:_ +1d8 healing.',
            '**Cure Wounds.** Una criatura que toques recupera 1d8+3 Puntos de Golpe. _Superior:_ +1d8 curación.'],
        ['warlock upcast', f.warlockUpcast, f.warlock,
            '**Hex Bolt.** _Ranged Attack Roll:_ +7, range 120 feet. _Hit:_ 4d8 Force damage.',
            '**Hex Bolt.** _Ataque A Distancia:_ +7, alcance de 120 pies. _Impacto:_ 4d8 de daño de fuerza.'],
        ['choice', f.choice, f.character,
            '**Choose.** Choose one of the following:\n\n> **Fire**: You deal 1d6 Fire damage.\n\n> **Cold**: You deal 1d6 Cold damage.',
            '**Choose.** Elige una de las siguientes opciones:\n\n> **Fire**: Infliges 1d6 de daño de fuego.\n\n> **Cold**: Infliges 1d6 de daño de frío.'],
        ['statblock action', f.statblockAction, f.character,
            '**@@entry@@.** _Melee Attack Roll:_ +4, reach 5 feet. _Hit:_ 1d6+2 Slashing damage.',
            '**@@entry@@.** _Ataque Cuerpo a Cuerpo:_ +4, alcance de 5 pies. _Impacto:_ 1d6+2 de daño cortante.'],
    ])('%s', (_label, activity, character, en, es) => {
        const a = activity as Record<string, unknown>;
        const c = character as Record<string, unknown>;
        expect(formatActivityMechanic(a, c)).toBe(en);
        expect(formatActivityMechanicEs(a, c, f.es)).toBe(es);
    });

    it('renderers consume the IR only (same IR renders in either language)', () => {
        const m = ir(f.attack, f.character, f.es);
        expect(renderEn(m)).toContain('_Melee Attack Roll:_');
        expect(renderEs(m)).toContain('_Ataque Cuerpo a Cuerpo:_');
    });

    it('formatMechanic dispatches on locale and takes translations explicitly', () => {
        const a = f.attack as Record<string, unknown>;
        expect(formatMechanic(a, f.character, 'en')).toBe(formatActivityMechanic(a, f.character));
        expect(formatMechanic(a, f.character, 'es', f.es)).toBe(formatActivityMechanicEs(a, f.character, f.es));
        expect(formatMechanic(a, f.character, 'es', { bite: { name: 'Otro' } })).toContain('**Otro.**');
    });

    it('no activity renders nothing', () => {
        expect(formatActivityMechanic(null, f.character)).toBe('');
        expect(formatActivityMechanicEs(undefined, f.character, f.es)).toBe('');
    });
});
