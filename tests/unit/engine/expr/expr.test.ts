import { describe, expect, it } from 'vitest';
import {
    bakeLocals, clearCompileCache, compileBody, compileCacheSize, evaluate, evaluateBareLocal, evaluateOr, isSingleExpression,
    isStatic, legacyCoerce, legacyEvaluate, MAX_COMPILE_CACHE, parseTemplate, referencedRoots,
} from '../../../../src/engine/expr';
import { evaluateDisplay } from '../../../../src/engine/sheet';
import { getMaxSpellLevel } from '../../../../src/engine/dnd5e/spellcasting';
import { collectDataStrings, loadDb } from './support';

const ctx = {
    stats: { wis: { mod: 3, score: 16 }, str: { mod: -1 } },
    attributes: { spellcasting: { save: 14 }, bardicDie: 8, movement: { walk: 30, fly: 60 }, proficiencies: { heavyArmor: false, mediumArmor: false, lightArmor: true } },
    meta: { level: 8, class: 'bard' },
    skills: { arcana: 5 },
    saves: {},
};

const val = (src: string, local = {}) => {
    const r = evaluate(src, ctx, local);
    if (!r.ok) throw new Error(`failed: ${r.reason}`);
    return r.value;
};

describe('evaluate', () => {
    it('single expression returns the raw value', () => {
        expect(val('$(stats.wis.mod + 1)')).toBe(4);
        expect(val('$(attributes.movement)')).toEqual({ walk: 30, fly: 60 });
        expect(val('$(1 > 0)')).toBe(true);
        expect(val('$("7")')).toBe('7'); // not coerced
    });
    it('mixed template returns a string; null interpolates as empty', () => {
        expect(val('DC $(attributes.spellcasting.save) save')).toBe('DC 14 save');
        expect(val('a$(null)b')).toBe('ab');
        expect(val('x $([1,2]) y')).toBe('x 1,2 y');
    });
    it('static template returns its source', () => {
        expect(val('plain text')).toBe('plain text');
        expect(val('')).toBe('');
    });
    it('reports failures instead of throwing', () => {
        const cases: [string, string][] = [
            ['$(stats.nope.mod)', 'throw'],
            ['$(undefined)', 'undefined'],
            ['$(stats.wis.nope)', 'undefined'],
            ['$(0/0)', 'nan'],
            ['$(1 +)', 'syntax'],
            ['text $(foo', 'syntax'],
            ['$(meta.tpl)', 'unresolved'],
        ];
        for (const [src, reason] of cases) {
            const r = evaluate(src, { ...ctx, meta: { ...ctx.meta, tpl: '$(x)' } }, {}, { nodeId: 'n', field: 'f' });
            expect(r.ok).toBe(false);
            if (!r.ok) {
                expect(r.reason).toBe(reason);
                expect(r.origin).toEqual({ nodeId: 'n', field: 'f' });
                expect(typeof r.source).toBe('string');
            }
        }
        const t = evaluate('$(stats.nope.mod)', ctx);
        if (!t.ok) expect(t.error).toBeInstanceOf(TypeError);
    });
    it('a failing segment fails the whole mixed template', () => {
        expect(evaluate('ok $(1) bad $(undefined)', ctx).ok).toBe(false);
    });
    it('evaluateOr falls back', () => {
        expect(evaluateOr('$(1+1)', ctx, {}, 'fb')).toBe(2);
        expect(evaluateOr('$(nope)', ctx, {}, 'fb')).toBe('fb');
    });
    it('missing context roots behave as legacy empties', () => {
        expect(evaluate('$(Object.keys(stats).length)', {})).toEqual({ ok: true, value: 0 });
        expect(evaluate('$(Object.keys(attributes).length)', {})).toEqual({ ok: true, value: 0 });
        // E5: collections are not part of the expression context
        expect(evaluate('$(activities.length)', {}).ok).toBe(false);
    });
    it('progression and helpers', () => {
        expect(val('$(progression(1,2,3,4,5,6,7,9,9))')).toBe(9);
        expect(val('$(progression([1,2]))')).toBe(2);
        expect(val('$(progression(0))')).toBe(0); // legacy `|| 0`
        expect(val('$(formatBonus(stats.str.mod))')).toBe('-1');
        expect(val('$(formatBonus(0))')).toBe('+0');
        expect(val('$(formatObject(attributes.movement, "{Title} {value} ft", "; "))')).toBe('Walk 30 ft; Fly 60 ft');
        expect(val('$(capitalize("abc"))')).toBe('Abc');
        expect(val('$(formatDice({count: 2, sides: 6, bonus: 3}))')).toBe('2d6+3');
    });
});

describe('local scope', () => {
    it('is passed as an argument, never substituted into source', () => {
        const evil = "'); throw new Error('injected'); ('";
        expect(val("$(local.name)", { name: evil })).toBe(evil);
        expect(val("$(local.name + '!')", { name: 'a b' })).toBe('a b!');
        expect(val('$(local.o.x)', { o: { x: 7 } })).toBe(7);
        // compiled body text is identical regardless of scope values
        const before = compileCacheSize();
        val('$(local.name)', { name: 'one' });
        val('$(local.name)', { name: 'two' });
        expect(compileCacheSize() - before).toBeLessThanOrEqual(1);
    });
    it('adds legacy default maxLevel from the context unless given', () => {
        expect(val('$(local.maxLevel)')).toBe(4); // bard level 8
        expect(val('$(local.maxLevel)', { maxLevel: 2 })).toBe(2);
    });
    it('mechanic comes from local.mechanic or {}', () => {
        expect(val('$(mechanic.x)', { mechanic: { x: 3 } })).toBe(3);
        expect(evaluate('$(mechanic.x)', ctx).ok).toBe(false);
    });
});

describe('compile cache', () => {
    it('is bounded and keyed by body text', () => {
        clearCompileCache();
        for (let i = 0; i < MAX_COMPILE_CACHE + 50; i++) compileBody(`${i} + 1`);
        expect(compileCacheSize()).toBe(MAX_COMPILE_CACHE);
        expect(compileBody('1 + 1')).toBe(compileBody('1 + 1'));
        expect(compileBody('1 +')).toBeNull();
    });
});

describe('template inspection', () => {
    it('isStatic / isSingleExpression', () => {
        expect(isStatic(parseTemplate('hello'))).toBe(true);
        expect(isStatic(parseTemplate('a $(1)'))).toBe(false);
        expect(isSingleExpression(parseTemplate('$(1)'))).toBe(true);
        expect(isSingleExpression(parseTemplate('$(1) '))).toBe(false);
        expect(isSingleExpression(parseTemplate('$(1)$(2)'))).toBe(false);
        expect(isSingleExpression(parseTemplate('x'))).toBe(false);
    });
    it('referencedRoots', () => {
        const roots = (s: string) => [...referencedRoots(parseTemplate(s))].sort();
        expect(roots('$(stats.dex.mod + local.x)')).toEqual(['local', 'stats']);
        expect(roots('$(x.stats + progression(1,2))')).toEqual(['meta']);
        expect(roots('a $(skills.a) $(1 + $(saves.b))')).toEqual(['saves', 'skills']);
        expect(roots('static meta')).toEqual([]);
        expect(roots('$(mechanic.x + saves.length)')).toEqual(['mechanic', 'saves']);
    });
    it('parse is cached and reusable', () => {
        expect(parseTemplate('$(1)')).toBe(parseTemplate('$(1)'));
        const t = parseTemplate('$(stats.wis.mod)');
        expect(evaluate(t, ctx)).toEqual(evaluate(t, ctx));
    });
});

describe('nested $( shapes found in data/', () => {
    const ui = { evaluate: (e: unknown, s?: Record<string, unknown>) => evaluateDisplay(e, ctx, s) };
    const check = (src: string, expected: unknown, local = {}) => {
        expect(val(src, local)).toEqual(expected);
        expect(ui.evaluate(src, local)).toEqual(expected); // UI evaluator agrees
    };

    it('shape 1: nested inside a quoted string of the ternary tail (base.yml armor target)', () => {
        const src = "unarmored OR $(attributes.proficiencies.heavyArmor ? 'heavyArmor OR mediumArmor OR lightArmor' : attributes.proficiencies.mediumArmor ? 'mediumArmor OR lightArmor' : '$(attributes.proficiencies.lightArmor ? 'lightArmor' : '')')";
        check(src, 'unarmored OR lightArmor');
        const none = { ...ctx, attributes: { proficiencies: {} } };
        const r = evaluate(src, none);
        expect(r.ok && r.value).toBe('unarmored OR ');
    });
    it('shape 2: two nested exprs inside a quoted string inside a ternary (bard spirits)', () => {
        const src = "$(meta.level >= 5 ? '* **7. Trickster.** DC $(attributes.spellcasting.save) save, 2d$(attributes.bardicDie) and Charmed.' : '')";
        check(src, '* **7. Trickster.** DC 14 save, 2d8 and Charmed.');
    });
    it('shape 3: nested constant followed by a nested call (light cleric)', () => {
        const src = '$(meta.level >= 6 ? "gives $(2)d6$(formatBonus(stats.wis.mod)) Temporary Hit Points." : "")';
        check(src, 'gives 2d6+3 Temporary Hit Points.');
    });
    it('shape 4: nested inside double quotes after a plus sign (preservation druid)', () => {
        const src = '$(meta.level >= 6 ? "gain a +$(Math.max(1, stats.wis.mod)) bonus; DC $(attributes.spellcasting.save)." : "")';
        check(src, 'gain a +3 bonus; DC 14.');
    });
    it('a failing nested expression fails the outer one', () => {
        const r = evaluate('$(1 ? "$(stats.nope.mod)" : "")', ctx);
        expect(r.ok).toBe(false);
    });
    it('the only nested shape left in data is shape 1 (shapes 3 and 4 lived in prose descriptions that are gone)', () => {
        const nested = collectDataStrings(loadDb())
            .flatMap(s => parseTemplate(s.text).segments.filter(g => g.kind === 'expr' && g.parts.some(p => p.kind === 'expr')).map(() => s));
        const keys = new Set(nested.map(s => s.nodeId));
        expect([...keys].sort()).toEqual(['base']);
    });
    it('no template string in data is malformed (champion paren fixed in data)', () => {
        const bad = collectDataStrings(loadDb()).filter(x => parseTemplate(x.text).malformed).map(x => x.nodeId);
        expect(bad).toEqual([]);
    });
});

describe('legacy quirks', () => {
    it('legacyCoerce', () => {
        expect(legacyCoerce('true')).toBe(true);
        expect(legacyCoerce(' false ')).toBe(false);
        expect(legacyCoerce('42')).toBe(42);
        expect(legacyCoerce(' 3.5 ')).toBe(3.5);
        expect(legacyCoerce('0x10')).toBe(16);
        expect(legacyCoerce('1e3')).toBe(1000);
        expect(legacyCoerce('   ')).toBe(0); // whitespace-only string coerces to 0
        expect(legacyCoerce('')).toBe('');
        expect(legacyCoerce('1 2')).toBe('1 2');
        expect(legacyCoerce('+3')).toBe(3);
        expect(legacyCoerce('abc')).toBe('abc');
        expect(legacyCoerce(5)).toBe(5);
    });
    it('legacyEvaluate: single expression is NOT coerced, mixed is', () => {
        // expected values recorded from the removed legacy ExpressionEvaluator
        const cases: [string, unknown][] = [
            ['$("7")', '7'], ['$("7") ', 7], ['$(1)$(2)', 12], ['1$(0)', 10], ['$("true")', 'true'], ['x', 'x'], ['5', '5'], ['$5', '$5'], [' 12 $(0)', ' 12 0'],
        ];
        for (const [src, expected] of cases) {
            const mine = legacyEvaluate(src, ctx, {});
            expect(mine.ok && mine.value, src).toEqual(expected);
        }
    });
    it('`return` ASI: a body starting with a newline evaluates to undefined', () => {
        const src = '$(\n1 + 1)';
        expect(evaluate(src, ctx).ok).toBe(false);
        expect(evaluateDisplay(src, ctx)).toBe(src);
    });
    it('evaluateBareLocal bakes local. in strings without $(', () => {
        // expected values recorded from the removed legacy ExpressionEvaluator
        const cases: [string, Record<string, unknown>, string][] = [
            ['DC local.dc', { dc: 12 }, 'DC 12'], ['name local.n', { n: 'Bob' }, "name 'Bob'"], ['x local.missing', {}, 'x local.missing'],
            ['local.maxLevel', {}, '4'], ['local.o and local.s.length', { o: { a: 1 }, s: 'abc' }, "local.o and 'abc'.length"],
            ['n=local.nul', { nul: null }, 'n='], ['plain', {}, 'plain'],
        ];
        for (const [src, scope, expected] of cases) {
            expect(evaluateBareLocal(src, scope, ctx), src).toBe(expected);
            expect(legacyEvaluate(src, ctx, scope), src).toEqual({ ok: true, value: expected });
        }
        expect(evaluateBareLocal('a local.dc b', { dc: 12 })).toBe('a 12 b');
    });
    it('bakeLocals bakes recursively through arrays and objects', () => {
        const v = { a: ['local.x', { b: '$(local.x + local.y)' }], c: 1, d: null };
        expect(bakeLocals(v, { x: 2, y: 'str' }, ctx)).toEqual({ a: ['2', { b: "$(2 + 'str')" }], c: 1, d: null });
    });
});

describe('evaluateDisplay (sheet)', () => {
    it('resolves what it can right to left and leaves the rest as text (legacy partial resolution)', () => {
        const ui = { evaluate: (e: unknown, s?: Record<string, unknown>) => evaluateDisplay(e, ctx, s) };
        expect(ui.evaluate('2d$(attributes.psiDice)+$(stats.wis.mod)')).toBe('2d$(attributes.psiDice)+3');
        expect(ui.evaluate('$(attributes.nothing.deep)')).toBe('$(attributes.nothing.deep)');
        expect(ui.evaluate('DC $(attributes.spellcasting.save)')).toBe('DC 14');
        expect(ui.evaluate(7)).toBe(7);
    });
});

describe('getMaxSpellLevel (rules)', () => {
    it('explicit overrides win, in order: attributes.maxSpellLevel, attributes.maxLevel, meta.maxLevel', () => {
        expect(getMaxSpellLevel({ attributes: { maxSpellLevel: '6', maxLevel: 2 }, meta: { maxLevel: 1 } })).toBe(6);
        expect(getMaxSpellLevel({ attributes: { maxLevel: 2 }, meta: { maxLevel: 1 } })).toBe(2);
        expect(getMaxSpellLevel({ meta: { maxLevel: 2 } })).toBe(2);
    });
    it('falls back to min(9, ceil(level / 2)); class names are not consulted (caster classes set the Attribute in data)', () => {
        for (const cls of ['', 'wizard', 'Paladin', 'warlock', 'fighter']) {
            for (let level = 0; level <= 20; level++) {
                expect(getMaxSpellLevel({ meta: { level: level || undefined, class: cls, sub: 'eldritchKnight' } })).toBe(Math.min(9, Math.ceil((level || 1) / 2)));
            }
        }
        expect(getMaxSpellLevel({})).toBe(1);
        expect(getMaxSpellLevel({ meta: {} })).toBe(1);
    });
});
