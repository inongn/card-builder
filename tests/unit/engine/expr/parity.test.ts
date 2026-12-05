import { beforeAll, describe, expect, it } from 'vitest';
import { isDeepStrictEqual } from 'node:util';
// @ts-expect-error legacy JS module
import { ExpressionEvaluator } from '../../../../src/engine/ExpressionEvaluator.js';
import { legacyEvaluate, parseTemplate, referencedRoots } from '../../../../src/engine/expr';
import { buildSamples, collectDataStrings, loadDb, type BuiltCharacter, type DataString } from './support';

let strings: DataString[] = [];
let chars: BuiltCharacter[] = [];

beforeAll(async () => {
    const db = loadDb();
    strings = collectDataStrings(db);
    chars = await buildSamples(db);
}, 120_000);

/** Scopes to try for a string: the node's own variables (resolved like CharacterBuilder does) plus synthetic ones for `local.*`. */
function scopesFor(s: DataString, legacy: any): Record<string, unknown>[] {
    const scopes: Record<string, unknown>[] = [{}];
    if (s.variables) {
        const resolved: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(s.variables)) resolved[k] = legacy.evaluate(v);
        scopes.push(resolved);
    }
    if (s.text.includes('local.')) {
        scopes.push({ maxLevel: 2 }, { maxLevel: 9 }, { slotLevel: 3, damageDiceSides: 8, maxLevel: 5 }, { slotLevel: 1, damageDiceSides: 6, str: 'x' });
    }
    return scopes;
}

describe('parity with legacy ExpressionEvaluator over every data string', () => {
    it('matches whenever legacy fully resolved', () => {
        const reasons: Record<string, number> = {};
        let total = 0, equal = 0, legacyUnresolved = 0, bothUnresolved = 0;
        const mismatches: string[] = [];
        const unresolvedByNode = new Map<string, number>();
        for (const c of chars) {
            const legacy = new ExpressionEvaluator(c.data);
            for (const s of strings) {
                for (const scope of scopesFor(s, legacy)) {
                    total++;
                    const l = legacy.evaluate(s.text, scope);
                    const n = legacyEvaluate(s.text, c.data, scope);
                    if (typeof l === 'string' && l.includes('$(')) {
                        legacyUnresolved++;
                        if (!n.ok) { bothUnresolved++; reasons[n.reason] = (reasons[n.reason] ?? 0) + 1; }
                        unresolvedByNode.set(s.nodeId, (unresolvedByNode.get(s.nodeId) ?? 0) + 1);
                        continue;
                    }
                    if (n.ok && isDeepStrictEqual(l, n.value)) equal++;
                    else mismatches.push(`${c.id} ${s.nodeId}.${s.path} scope=${JSON.stringify(scope)} legacy=${JSON.stringify(l)} new=${JSON.stringify(n.ok ? n.value : n)}`);
                }
            }
        }
        const unresolvedTop = [...unresolvedByNode.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
        console.log(`PARITY strings=${strings.length} characters=${chars.length} pairs=${total} equal=${equal} legacyUnresolved=${legacyUnresolved} (newAlsoFailed=${bothUnresolved}) mismatches=${mismatches.length}`);
        console.log('new failure reasons (where legacy unresolved)', JSON.stringify(reasons));
        console.log('legacy-unresolved top nodes', JSON.stringify(unresolvedTop));
        if (mismatches.length) console.log(mismatches.slice(0, 20).join('\n'));
        expect(mismatches).toEqual([]);
        // new evaluator must not succeed where legacy left text behind, except by design (reported, not asserted)
        expect(equal + legacyUnresolved).toBe(total);
    }, 120_000);

    it('no data string relies on bare local. (no $( at all)', () => {
        const bare = strings.filter(s => !s.text.includes('$('));
        expect(bare.map(b => `${b.nodeId}.${b.path}`)).toEqual([]);
    });

    it('referencedRoots covers what bodies mention', () => {
        const roots = new Set<string>();
        for (const s of strings) for (const r of referencedRoots(parseTemplate(s.text))) roots.add(r);
        expect([...roots].sort()).toEqual(expect.arrayContaining(['attributes', 'local', 'meta', 'stats']));
    });
});
