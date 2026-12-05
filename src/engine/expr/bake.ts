import { getMaxSpellLevel } from '../rules/spellcasting';
import type { ExprContext, Scope } from './types';

/**
 * LEGACY DATA SHAPES ONLY.
 *
 * Legacy `ExpressionEvaluator.evaluate` bakes `local.x` into the *text* of any
 * string. The new evaluator passes `local` as an argument instead, so this module
 * exists solely for:
 *   1. bare `local.x` strings with no `$(` (legacy `evaluate` returns them baked), and
 *   2. fields legacy leaves as templates for the UI after baking (activity `mechanic`),
 *      (`build/legacyBridge.ts` was removed in Phase 3c).
 * As of this writing NO string in data/ relies on (1): every string containing `local.`
 * also contains `$(` (checked by tests/unit/engine/expr/data.test.ts). The users of (2) are the
 * `bakeVariables` calls on Activity/Statblock/Trait/Stat/Attribute fields in CharacterBuilder.
 */

/** Effective scope as legacy builds it: `maxLevel` defaults to the max spell level of the context. */
export function withMaxLevel(local: Scope | null | undefined, ctx: ExprContext): Scope {
    const scope = local ?? {};
    return scope.maxLevel !== undefined ? scope : { maxLevel: getMaxSpellLevel(ctx), ...scope };
}

/** Port of `bakeVariables`: replaces `local.a.b` with its value in strings, recursively through arrays/objects. */
export function bakeLocals<T>(val: T, scope: Scope, ctx: ExprContext = {}): T {
    return bake(val, withMaxLevel(scope, ctx)) as T;
}

function bake(val: unknown, scope: Scope): unknown {
    if (val === null || val === undefined) return val;
    if (Array.isArray(val)) return val.map(item => bake(item, scope));
    if (typeof val === 'object') {
        const result: Record<string, unknown> = {};
        for (const key in val as Record<string, unknown>) result[key] = bake((val as Record<string, unknown>)[key], scope);
        return result;
    }
    if (typeof val !== 'string' || !val.includes('local.')) return val;

    return val.replace(/local\.([\w.]+)\b/g, (match: string, path: string) => {
        const parts = path.split('.');
        let current: unknown = scope;
        let i = 0;
        for (; i < parts.length; i++) {
            const part = parts[i];
            if (current && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, part)) {
                current = (current as Record<string, unknown>)[part];
            } else {
                break;
            }
        }
        if (i === 0) return match;
        // Objects/arrays are never baked (they would break the JS expression).
        if (typeof current === 'object' && current !== null) return match;

        let replacement: unknown = current;
        if (typeof current === 'string' && !current.includes('$')) replacement = `'${current}'`;
        else if (current === null) replacement = '';

        // Partially consumed path (e.g. local.foo.charAt): replace only the consumed prefix.
        if (i < parts.length) return String(replacement) + '.' + parts.slice(i).join('.');
        return String(replacement);
    });
}

/**
 * Evaluates a string that mentions `local.` but has no `$(`: legacy returns it with the locals baked
 * (no coercion). Strings without `local.` are returned unchanged. See the module comment: only legacy
 * data shapes need this; nothing in data/ does today.
 */
export function evaluateBareLocal(src: string, local: Scope | null | undefined, ctx: ExprContext = {}): string {
    if (!src.includes('local.')) return src;
    return bake(src, withMaxLevel(local, ctx)) as string;
}
