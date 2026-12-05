import { describe, expect, it } from 'vitest';
import { compileData, parseActivityResource, parseResource } from '../../../tools/data-compiler/index.js';

describe('parseResource', () => {
    it('parses spell slots', () => {
        expect(parseResource('level3SpellSlot')).toEqual({ kind: 'spellSlot', level: 3 });
        expect(parseResource('level9SpellSlot')).toEqual({ kind: 'spellSlot', level: 9 });
    });
    it('parses the limited keyword', () => {
        expect(parseResource('limited')).toEqual({ kind: 'limited' });
    });
    it('parses a plain resource id with cost 1', () => {
        expect(parseResource('rage')).toEqual({ kind: 'resource', id: 'rage', cost: 1 });
    });
    it('parses a "<n> <resource>" cost', () => {
        expect(parseResource('2 focusPoints')).toEqual({ kind: 'resource', id: 'focusPoints', cost: 2 });
        expect(parseResource('1 sorceryPoints')).toEqual({ kind: 'resource', id: 'sorceryPoints', cost: 1 });
    });
    it('treats blank as none', () => {
        expect(parseResource('')).toEqual({ kind: 'none' });
        expect(parseResource('  ')).toEqual({ kind: 'none' });
    });
    it('returns null for unknown forms', () => {
        expect(parseResource('two focusPoints')).toBeNull();
        expect(parseResource('1 2 3')).toBeNull();
        expect(parseResource('rage!')).toBeNull();
        expect(parseResource('-1 rage')).toBeNull();
    });
    it('checks ids against the known Resource set when given', () => {
        const known = new Set(['rage']);
        expect(parseResource('rage', known)).toEqual({ kind: 'resource', id: 'rage', cost: 1 });
        expect(parseResource('3 rage', known)).toEqual({ kind: 'resource', id: 'rage', cost: 3 });
        expect(parseResource('nope', known)).toBeNull();
        expect(parseResource('level2SpellSlot', known)).toEqual({ kind: 'spellSlot', level: 2 });
        expect(parseResource('limited', known)).toEqual({ kind: 'limited' });
    });
});

describe('parseActivityResource', () => {
    it('absent / empty is none', () => {
        expect(parseActivityResource(undefined)).toEqual([{ kind: 'none' }]);
        expect(parseActivityResource(null)).toEqual([{ kind: 'none' }]);
        expect(parseActivityResource([])).toEqual([{ kind: 'none' }]);
    });
    it('arrays are alternatives', () => {
        expect(parseActivityResource(['level1SpellSlot', '1 focusPoints'])).toEqual([
            { kind: 'spellSlot', level: 1 },
            { kind: 'resource', id: 'focusPoints', cost: 1 },
        ]);
    });
    it('any unknown alternative makes the whole value unknown', () => {
        expect(parseActivityResource(['rage', 'not valid!'])).toBeNull();
        expect(parseActivityResource(5)).toBeNull();
        expect(parseActivityResource({ a: 1 })).toBeNull();
    });
});

describe('parsed resources of the real data', () => {
    const result = compileData();
    const activities = result.activityResources;

    it('covers every Activity and every form parses (no unknown-resource warnings)', () => {
        expect(activities.length).toBeGreaterThan(500);
        expect(activities.filter(a => a.parsed === null)).toEqual([]);
        expect(result.diagnostics.filter(d => d.code === 'unknown-resource')).toEqual([]);
    });

    it('produces all four kinds', () => {
        const kinds = new Set(activities.flatMap(a => a.parsed ?? []).map(p => p.kind));
        expect(kinds).toEqual(new Set(['resource', 'spellSlot', 'limited', 'none']));
    });
});
