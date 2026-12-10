import { describe, expect, it } from 'vitest';
import { resolveActivity } from '../../../../src/engine/sheet';
import { formatPlayAction, playActionText } from '../../../../src/i18n/mechanic';
import * as f from './fixtures';

type Obj = Record<string, unknown>;
const play = (a: Obj, lang = 'en', char: Obj = f.character) =>
    playActionText(formatPlayAction(resolveActivity(a, { character: char, lang }), char, lang, lang === 'es' ? f.es : null));

const fog = {
    id: 'fog', name: 'Fog', time: 'action', range: '120 feet', duration: 'concentration, up to 1 hour',
    mechanic: { pattern: 'aura', target: { type: 'area', aoe: { shape: 'sphere', size: 20 }, range: '120 feet' }, text: 'fog', obscured: true },
};

const smite = {
    id: 'smite', name: 'Smite', time: 'bonus action', range: 'self',
    mechanic: {
        pattern: 'save', trigger: { event: 'hit_with_attack' }, target: { inherit: 'trigger' }, save: { ability: 'str', dc: 13 },
        failureOrSuccess: { type: 'damage', dice: { count: 2, sides: 6 }, damageType: 'thunder' },
        failure: [{ type: 'condition', condition: 'prone' }],
    },
};

const rays = {
    id: 'rays', name: 'Rays', time: 'action', range: '120 feet',
    mechanic: {
        pattern: 'attack', attack: { classification: 'ranged' }, target: { type: 'multiple', count: 3 },
        hit: { type: 'damage', dice: { count: 2, sides: 6 }, damageType: 'fire' },
    },
};

describe('formatPlayAction (play screen)', () => {
    it('a plain attack is one row: to-hit, damage with type, range', () => {
        expect(play(f.attack)).toEqual(['# [+5] [1d8+3] Piercing · 5 feet']);
        expect(play(f.attack, 'es')).toEqual(['# [+5] [1d8+3] Perforante · 5 pies']);
    });

    it('a save leads with its DC and damage; the area, then outcomes, go below', () => {
        expect(play(f.saveHalf)).toEqual([
            '# {DEX DC 15} [8d6] Fire',
            '  20-foot-radius Sphere within 60 feet',
            '  _Failure:_ Prone',
            '  _Success:_ Half damage',
        ]);
        expect(play(f.saveHalf, 'es')[0]).toBe('# {DES CD 15} [8d6] Fuego');
    });

    it('a smite shows On hit and its damage; the DC moves to the rider line', () => {
        expect(play(smite)).toEqual(['# <On hit> [2d6] Thunder', '  {STR DC 13} _Failure:_ Prone']);
    });

    it('a plain distance stays on the first row even with lines below; a target kind goes below', () => {
        const charm = {
            id: 'charm', name: 'Charm', time: 'action', range: '30 feet', duration: '1 hour',
            mechanic: { pattern: 'save', save: { ability: 'wis', dc: 15 }, target: { filter: ['beast'] }, failure: [{ type: 'condition', condition: 'charmed' }] },
        };
        expect(play(charm)).toEqual(['# {WIS DC 15} · 30 feet', '  Beast · 1 hour', '  _Failure:_ Charmed']);
    });

    it('several targets with one roll read ×N', () => {
        expect(play(rays)).toEqual(['# [+7] [2d6] Fire <×3> · 120 feet']);
    });

    it('an area save takes its area from the aura step, with the duration after it', () => {
        expect(play(f.auraSuccession)).toEqual(['# {CON DC 14} [2d6] Radiant', '  10-foot Emanation · Difficult Terrain · Concentration, 1 minute']);
    });

    it('a zone with no roll keeps its area and duration on the line below the name', () => {
        expect(play(fog)).toEqual(['# ', '  20-foot-radius Sphere within 120 feet · Heavily Obscured · Concentration, 1 hour'].map(s => s.trimEnd()));
        expect(play(fog, 'es')[1]).toBe('  Esfera de 20 pies de radio a 120 pies · Ocultación Total · Concentración, 1 hora');
    });

    it('healing reads HP; its upcast is plain text, never a roll chip', () => {
        expect(play(f.healingUpcast)).toEqual(['# [1d8+3] HP · Touch', '  _Upcast:_ +1d8 healing']);
        const a = formatPlayAction(resolveActivity(f.healingUpcast, { character: f.character, lang: 'en' }), f.character, 'en');
        expect(a.lines.flat().filter(s => s.kind === 'roll')).toEqual([]);
    });

    it('a choice leads with one damaging option; the others are sub-rows', () => {
        expect(play(f.choice)).toEqual(['# [1d6] Fire', '> Cold: [1d6] Cold']);
    });
});
