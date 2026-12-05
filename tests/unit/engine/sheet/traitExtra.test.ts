import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileData } from '../../../../tools/data-compiler/index';
import { resolveTraits } from '../../../../src/engine/sheet';
import { build } from '../build/helpers';

const EXTRA_ATTACK_EFFECTS = [
    'extraAttackCantrip', 'pactOfTheChainExtraAttack', 'extraAttackSteelDefender', 'commandCompanionExtraAttack', 'vestigeCompanionExtraAttack',
];

const trait = { id: 'extraAttack', name: 'Extra Attack', description: 'You can attack twice per turn.' };
const line = (id: string, description: string) => ({ id, name: id, description });

describe('B2: Extra Attack lines (traits[id=extraAttack].extra)', () => {
    it('one line reads exactly like the old substring replacement', () => {
        const [v] = resolveTraits([{ ...trait, extra: [line('a', 'a cantrip')] }]);
        expect(v.description).toBe('You can attack twice per turn, and you can replace one attack with a cantrip.');
        expect(v.extra).toEqual([{ id: 'a', name: 'a', description: 'a cantrip' }]);
    });

    it('several lines are all kept (the old replacement silently dropped the second)', () => {
        const [two] = resolveTraits([{ ...trait, extra: [line('a', 'a cantrip'), line('b', 'a command to your familiar')] }]);
        expect(two.description).toBe('You can attack twice per turn, and you can replace one attack with a cantrip or a command to your familiar.');
        const [three] = resolveTraits([{ ...trait, extra: [line('a', 'A'), line('b', 'B'), line('c', 'C')] }]);
        expect(three.description).toBe('You can attack twice per turn, and you can replace one attack with A, B, or C.');
    });

    it('lines are localized by id, evaluated, and laid out by the language pattern', () => {
        const es: Record<string, Record<string, string>> = {
            extraAttack: { description: 'Haces dos ataques en lugar de uno.' },
            a: { description: 'un truco' },
            b: { description: 'una orden $(meta.level >= 11 ? "doble" : "simple")' },
        };
        const localize = (id: string | undefined, f: string, fb?: unknown) => (id && es[id]?.[f]) || fb;
        const [v] = resolveTraits([{ ...trait, extra: [line('a', 'a cantrip'), line('b', 'x')] }], { localize, lang: 'es', character: { meta: { level: 11 } } });
        expect(v.description).toBe('Haces dos ataques en lugar de uno. Puedes reemplazar uno de esos ataques con un truco o una orden doble.');
    });

    it('a trait without lines is untouched', () => {
        expect(resolveTraits([trait])[0].description).toBe('You can attack twice per turn.');
    });

    it('the build collects the pushed lines of every applicable effect, in order, once each', () => {
        const effect = (id: string, description: string, condition?: string) => ({
            id, type: 'Effect', target: 'traits[id=extraAttack].extra', operation: 'push', ...(condition ? { condition } : {}),
            value: { id, name: id, description },
        });
        const r = build([
            { ...trait, type: 'Trait' },
            effect('first', 'a cantrip'),
            effect('second', 'a command to your familiar'),
            effect('third', 'never', '$(false)'),
        ]);
        const [v] = resolveTraits(r.character.traits as Record<string, unknown>[], { character: r.character as Record<string, unknown> });
        expect(v.extra.map(l => l.id)).toEqual(['first', 'second']);
        expect(v.description).toBe('You can attack twice per turn, and you can replace one attack with a cantrip or a command to your familiar.');
    });
});

describe('B2: the five data effects', () => {
    const { db } = compileData({ root: path.resolve(__dirname, '../../../..') });
    const nodes: Array<Record<string, any>> = [];
    const walk = (n: Record<string, any>) => { nodes.push(n); (n.children ?? []).forEach(walk); };
    (db as unknown as Array<Record<string, any>>).forEach(walk);

    it('push a line to traits[id=extraAttack].extra and no longer replace prose', () => {
        for (const id of EXTRA_ATTACK_EFFECTS) {
            const eff = nodes.find(n => n.id === id && n.type === 'Effect')!;
            expect(eff, id).toBeDefined();
            expect(eff.target).toBe('traits[id=extraAttack].extra');
            expect(eff.operation).toBe('push');
            expect(eff.value.id).toBe(id);
            // The node's own name/description are the translation keys; the pushed copy must not drift from them.
            expect(eff.value.name).toBe(eff.name);
            expect(eff.value.description).toBe(eff.description);
        }
        expect(nodes.filter(n => typeof n.target === 'string' && n.target.includes('["per turn."]'))).toEqual([]);
    });
});
