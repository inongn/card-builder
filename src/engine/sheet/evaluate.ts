import { bakeLocals, evaluate, legacyCoerce, legacyEvaluate, parseTemplate } from '../expr';
import type { ExprContext, Scope } from '../expr';

/**
 * Display-time evaluation of text that still carries `$(...)` templates after the build (localized
 * descriptions, library option labels). Semantics of the removed UI `ExpressionEvaluator.evaluate`: a
 * resolvable template yields its value; anything that cannot be resolved is returned as source text with
 * `local.*` baked in. Like the legacy evaluator, a mixed template with an unresolvable `$(...)` still has the
 * expressions to its right resolved (evaluation ran right to left and stopped at the first failure).
 *
 * UI files never call this: they receive resolved values from `resolveSheet` / `resolveActivity` /
 * `resolveOption`.
 */
// Untyped on purpose: callers use the result as number, string or object.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function evaluateDisplay(expr: unknown, ctx: ExprContext | null | undefined, scope: Scope = {}): any {
    if (typeof expr !== 'string') return expr;
    const c = ctx ?? {};
    const r = legacyEvaluate(expr, c, scope);
    if (r.ok) return r.value;
    return partial(expr, c, scope);
}

function partial(expr: string, ctx: ExprContext, scope: Scope): unknown {
    const t = parseTemplate(expr);
    if (t.malformed) return bakeLocals(expr, scope, ctx);
    const pieces = t.segments.map(seg => (seg.kind === 'literal' ? seg.text : bakeLocals(seg.source, scope, ctx)));
    for (let i = t.segments.length - 1; i >= 0; i--) {
        const seg = t.segments[i];
        if (seg.kind !== 'expr') continue;
        const r = evaluate(seg.source, ctx, scope);
        if (!r.ok) break;
        if (t.segments.length === 1) return r.value;
        pieces[i] = r.value === null ? '' : String((r.value as { toString(): string }).toString());
    }
    return legacyCoerce(pieces.join(''));
}

/** Evaluates inline `$(...)` expressions inside display text; text without expressions is returned as is. */
export function evaluateText(text: unknown, ctx: ExprContext | null | undefined, scope: Scope = {}): unknown {
    if (!text || typeof text !== 'string') return text;
    if (!text.includes('$') && !text.includes('local.')) return text;
    try {
        return String(evaluateDisplay(text, ctx, scope));
    } catch {
        return text;
    }
}

/** What an activity's text templates are evaluated against. */
export interface ActivityTextEnv {
    ctx: ExprContext | null | undefined;
    /** Activity-local variables (`local.*`). */
    variables?: Scope;
    range: string;
    duration: string;
    /** Localized summary / description: `$(summary)` and `$(description)` stand for them (each falls back to the other). */
    summary: string;
    description: string;
}

/**
 * Evaluates one string of an activity (mechanic text, range, duration, extra line). `$(range)`, `$(summary)` and
 * `$(description)` are substituted first, then the remaining `$(...)` are evaluated against the character with the
 * activity's scope; what cannot be resolved stays as source text. Always a string. Strings without `$` are returned as is.
 */
export function evaluateActivityString(value: unknown, env: ActivityTextEnv): string {
    if (value === null || value === undefined) return '';
    let s = String(value);
    if (!s.includes('$')) return s;
    const summary = String(env.summary || env.description || '');
    const description = String(env.description || env.summary || '').trim();
    if (s === '$(range)') return env.range;
    if (s.includes('$(range)')) s = s.replace(/\$\(range\)/g, env.range);
    // A whole-string alias is the localized text as is (not evaluated further); inside longer text it is substituted, then evaluated.
    if (s === '$(summary)') return summary;
    if (s.includes('$(summary)')) s = s.replace(/\$\(summary\)/g, summary);
    if (s === '$(description)') return description;
    if (s.includes('$(description)')) s = s.replace(/\$\(description\)/g, description);
    if (!s.includes('$')) return s;
    try {
        const scope: Scope = { range: env.range, duration: env.duration, summary: env.summary, description: env.description, ...(env.variables ?? {}) };
        const res = evaluateDisplay(s, env.ctx ?? {}, scope);
        return res !== null && res !== undefined ? String(res) : s;
    } catch {
        return s;
    }
}

/** Deep copy of `node` with every string that carries a `$(...)` template evaluated (`$k` text keys are left alone). */
export function evaluateActivityTree<T>(node: T, env: ActivityTextEnv): T {
    const walk = (n: unknown): unknown => {
        if (typeof n === 'string') return n.includes('$') ? evaluateActivityString(n, env) : n;
        if (Array.isArray(n)) return n.map(walk);
        if (n && typeof n === 'object') {
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(n as Record<string, unknown>)) out[k] = k === '$k' ? v : walk(v);
            return out;
        }
        return n;
    };
    return walk(node) as T;
}

/** Strict truthiness of a node condition: unresolved (still templated) results count as false. */
export function conditionHolds(condition: unknown, ctx: ExprContext | null | undefined): boolean {
    try {
        const result = evaluateDisplay(condition, ctx);
        return !!result && !(typeof result === 'string' && result.includes('$('));
    } catch {
        return false;
    }
}
