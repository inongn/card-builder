import { bakeLocals } from './bake';
import { evaluate, legacyCoerce, legacyEvaluate } from './evaluate';
import { parseTemplate } from './template';
import type { ExprContext, Scope } from './types';

/**
 * UI-facing evaluator with the semantics of the removed legacy `ExpressionEvaluator.evaluate`: a
 * resolvable template yields its value; anything that cannot be resolved is returned as source text with
 * `local.*` baked in. Like the legacy evaluator, a mixed template with an unresolvable `$(...)` still has the
 * expressions to its right resolved (evaluation ran right to left and stopped at the first failure).
 *
 * TEMPORARY: UI components still evaluate raw `$(...)` strings client-side. Phase 3c removes this class
 * when the build output carries no unevaluated templates.
 */
export class ExpressionEvaluator {
    readonly context: ExprContext;
    constructor(context?: ExprContext | null) {
        this.context = context ?? {};
    }

    // Untyped on purpose: callers (legacy UI) use the result as number, string or object.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    evaluate(expr: unknown, scope: Scope = {}): any {
        if (typeof expr !== 'string') return expr;
        const r = legacyEvaluate(expr, this.context, scope);
        if (r.ok) return r.value;
        return this.partial(expr, scope);
    }

    private partial(expr: string, scope: Scope): unknown {
        const t = parseTemplate(expr);
        if (t.malformed) return bakeLocals(expr, scope, this.context);
        const pieces = t.segments.map(seg => (seg.kind === 'literal' ? seg.text : bakeLocals(seg.source, scope, this.context)));
        for (let i = t.segments.length - 1; i >= 0; i--) {
            const seg = t.segments[i];
            if (seg.kind !== 'expr') continue;
            const r = evaluate(seg.source, this.context, scope);
            if (!r.ok) break;
            if (t.segments.length === 1) return r.value;
            pieces[i] = r.value === null ? '' : String((r.value as { toString(): string }).toString());
        }
        return legacyCoerce(pieces.join(''));
    }
}
