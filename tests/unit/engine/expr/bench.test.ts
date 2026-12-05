import { expect, it } from 'vitest';
// @ts-expect-error legacy JS module
import { ExpressionEvaluator } from '../../../../src/engine/ExpressionEvaluator.js';
import { evaluate, legacyEvaluate, parseTemplate } from '../../../../src/engine/expr';
import { buildSamples, collectDataStrings, loadDb } from './support';

/** Microbenchmark (informational): every data expression against one character, legacy vs new. */
it('benchmark: all data expressions against one character', async () => {
    const db = loadDb();
    const strings = collectDataStrings(db).map(s => s.text);
    const [c] = await buildSamples(db, ['sample_wizard_evoker']);
    const scope = { slotLevel: 3, damageDiceSides: 8 };
    const legacy = new ExpressionEvaluator(c.data);
    const templates = strings.map(parseTemplate);
    const ROUNDS = 30;

    const time = (fn: () => void): number => {
        for (let i = 0; i < 5; i++) fn(); // warm up (also fills the compile caches)
        const t0 = performance.now();
        for (let i = 0; i < ROUNDS; i++) fn();
        return (performance.now() - t0) / ROUNDS;
    };
    const legacyMs = time(() => { for (const s of strings) legacy.evaluate(s, scope); });
    const newParsedMs = time(() => { for (const t of templates) evaluate(t, c.data, scope); });
    const newStringMs = time(() => { for (const s of strings) legacyEvaluate(s, c.data, scope); });
    console.log(`BENCH ${strings.length} expressions, per full pass: legacy=${legacyMs.toFixed(2)}ms new(parsed templates)=${newParsedMs.toFixed(2)}ms new(legacyEvaluate from strings)=${newStringMs.toFixed(2)}ms`);
    expect(newParsedMs).toBeGreaterThan(0);
}, 120_000);
