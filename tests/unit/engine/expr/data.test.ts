import { beforeAll, describe, expect, it } from 'vitest';
import { evaluateDisplay } from '../../../../src/engine/sheet';
import { legacyEvaluate, parseTemplate, referencedRoots } from '../../../../src/engine/expr';
import { buildSamples, collectDataStrings, loadDb, type BuiltCharacter, type DataString } from './support';

// Replaces the former legacy-evaluator parity tests: whole-engine equivalence is held by the golden corpus
// (npm run golden:check); these keep the data-shape guarantees the evaluator relies on.

let strings: DataString[] = [];
let chars: BuiltCharacter[] = [];

beforeAll(async () => {
    const db = loadDb();
    strings = collectDataStrings(db);
    chars = await buildSamples(db);
}, 120_000);

describe('data strings', () => {
    it('no data string relies on bare local. (no $( at all)', () => {
        const bare = strings.filter(s => !s.text.includes('$('));
        expect(bare.map(b => `${b.nodeId}.${b.path}`)).toEqual([]);
    });

    it('referencedRoots covers what bodies mention', () => {
        const roots = new Set<string>();
        for (const s of strings) for (const r of referencedRoots(parseTemplate(s.text))) roots.add(r);
        expect([...roots].sort()).toEqual(expect.arrayContaining(['attributes', 'local', 'meta', 'stats']));
    });

    it('no data string reads `activities` (E5: the expression context has no collection)', () => {
        // `activities[...]` Effect targets are selectors, not expression reads; strip them before looking.
        expect(strings.some(s => /\bactivities\b/.test(s.text.replace(/activities\[/g, '')))).toBe(false);
    });

    it('every data string evaluates without throwing on every sample (UI evaluator and legacyEvaluate)', () => {
        let resolved = 0;
        for (const c of chars) {
            
            for (const s of strings) {
                expect(() => evaluateDisplay(s.text, c.data, {})).not.toThrow();
                if (legacyEvaluate(s.text, c.data, {}).ok) resolved++;
            }
        }
        expect(resolved).toBeGreaterThan(chars.length * strings.length * 0.3);
    }, 120_000);
});
