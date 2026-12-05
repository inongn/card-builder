import { compileBody, HELPERS } from './compile';
import { makeProgression } from './helpers';
import { evaluateBareLocal, withMaxLevel } from './bake';
import { isSingleExpression, parseTemplate } from './template';
import type { EvalFailure, EvalOrigin, EvalResult, ExprContext, ExprSegment, Scope, Segment, Template } from './types';

interface Env {
    ctx: ExprContext;
    local: Scope | null | undefined;
    /** Lazily built effective local scope (legacy adds `maxLevel`). */
    effLocal?: Scope;
    progression?: (...values: unknown[]) => unknown;
}

const fail = (reason: EvalFailure['reason'], source: string, error?: unknown): EvalFailure =>
    error === undefined ? { ok: false, reason, source } : { ok: false, reason, source, error };

function runBody(body: string, env: Env): EvalResult {
    const fn = compileBody(body);
    if (!fn) return fail('syntax', body);
    const { ctx } = env;
    const local = (env.effLocal ??= withMaxLevel(env.local, ctx));
    const progression = (env.progression ??= makeProgression(ctx.meta?.level));
    let val: unknown;
    try {
        val = fn(
            ctx.stats || {}, ctx.attributes || {}, ctx.meta || {}, ctx.skills || {}, ctx.saves || {}, ctx.activities || [],
            progression, local,
            HELPERS.formatBonus, HELPERS.formatObject, HELPERS.capitalize, HELPERS.formatDice,
            local.mechanic || {},
        );
    } catch (error) {
        return fail('throw', body, error);
    }
    if (val === undefined) return fail('undefined', body);
    if (typeof val === 'number' && isNaN(val)) return fail('nan', body);
    if (typeof val === 'string' && val.includes('$(')) return fail('unresolved', body);
    return { ok: true, value: val };
}

/** Text a value contributes to a mixed template / enclosing body (legacy: `null` -> "", else `.toString()`). */
function interpolate(val: unknown): string {
    return val === null ? '' : (val as { toString(): string }).toString();
}

function evalExpr(seg: ExprSegment, env: Env): EvalResult {
    let body = seg.body;
    if (seg.parts.some(p => p.kind === 'expr')) {
        // Nested `$(...)`: legacy rewrites innermost-first into the enclosing body's text.
        body = '';
        for (const part of seg.parts) {
            if (part.kind === 'literal') { body += part.text; continue; }
            const inner = evalExpr(part, env);
            if (!inner.ok) return inner;
            try { body += interpolate(inner.value); } catch (error) { return fail('throw', part.body, error); }
        }
    }
    return runBody(body, env);
}

function needsLocal(template: Template): boolean {
    return template.source.includes('local') || template.source.includes('mechanic');
}

/**
 * Evaluates a template against a character context.
 * - single `$(...)` template: the raw value (any type);
 * - mixed template: a string, `null` interpolating as "" (other values via `toString()`);
 * - static template: its source text, unchanged.
 * Failures (syntax error, throw, undefined, NaN, value still containing `$(`, unbalanced `$(`) are returned, never thrown.
 * No legacy coercion is applied; see `legacyCoerce` / `legacyEvaluate`.
 */
export function evaluate(template: Template | string, ctx: ExprContext, local?: Scope | null, origin?: EvalOrigin): EvalResult {
    const t = typeof template === 'string' ? parseTemplate(template) : template;
    const res = evaluateInner(t, ctx, local);
    if (!res.ok && origin) res.origin = origin;
    return res;
}

function evaluateInner(t: Template, ctx: ExprContext, local: Scope | null | undefined): EvalResult {
    if (t.malformed) return fail('syntax', t.source);
    const segs = t.segments;
    if (segs.length === 0) return { ok: true, value: t.source };
    // Locals/progression are computed at most once per evaluation, and only when mentioned.
    const env: Env = needsLocal(t) ? { ctx, local } : { ctx, local: undefined };
    if (!needsLocal(t)) env.effLocal = {};

    if (segs.length === 1) {
        const s = segs[0];
        if (s.kind === 'literal') return { ok: true, value: s.text };
        return evalExpr(s, env);
    }
    let out = '';
    for (const s of segs as readonly Segment[]) {
        if (s.kind === 'literal') { out += s.text; continue; }
        const r = evalExpr(s, env);
        if (!r.ok) return r;
        try { out += interpolate(r.value); } catch (error) { return fail('throw', s.body, error); }
    }
    return { ok: true, value: out };
}

/** `evaluate` collapsed to a value: `fallback` on any failure. */
export function evaluateOr<F>(template: Template | string, ctx: ExprContext, local: Scope | null | undefined, fallback: F): unknown | F {
    const r = evaluate(template, ctx, local);
    return r.ok ? r.value : fallback;
}

/**
 * Legacy final coercion, reproduced exactly: a non-empty string whose trim() is "true"/"false"
 * becomes a boolean, and one for which `!isNaN(trimmed)` and has no ' ' / '\n' becomes a Number
 * (so "" after trim, e.g. "  ", becomes 0; "0x10" -> 16; "1e3" -> 1000; "Infinity" -> Infinity).
 * Legacy applies it to every string result EXCEPT a single-`$()` template's raw value and strings
 * without `$`/`local.`; `legacyEvaluate` encodes that rule. Not applied by `evaluate`.
 */
export function legacyCoerce(value: unknown): unknown {
    if (typeof value === 'string' && value !== '') {
        const trimmed = value.trim();
        if (trimmed === 'true') return true;
        if (trimmed === 'false') return false;
        if (!isNaN(trimmed as unknown as number) && !trimmed.includes(' ') && !trimmed.includes('\n')) return Number(trimmed);
    }
    return value;
}

/**
 * Drop-in equivalent of legacy `ExpressionEvaluator.evaluate` for the compat layer (2e), returning a
 * result instead of leaving unresolved text: non-strings pass through; strings without `$`
 * pass through (or get `local.` baked); single-expression templates return the raw value; everything
 * else is `legacyCoerce`d.
 */
export function legacyEvaluate(value: unknown, ctx: ExprContext, local?: Scope | null, origin?: EvalOrigin): EvalResult {
    if (typeof value !== 'string') return { ok: true, value };
    if (!value.includes('$')) return { ok: true, value: evaluateBareLocal(value, local, ctx) };
    const t = parseTemplate(value);
    const r = evaluate(t, ctx, local, origin);
    if (!r.ok || isSingleExpression(t)) return r;
    return { ok: true, value: legacyCoerce(r.value) };
}
