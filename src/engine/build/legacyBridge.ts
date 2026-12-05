import { bakeLocals } from '../expr';
import type { ExprContext } from '../expr';
import type { Scope } from './types';

/**
 * PHASE 3 DELETION TARGET. The single place where `local.*` is text-substituted into values.
 *
 * Legacy bakes the tree scope into Activity/Statblock fields and into collection-targeted effect values,
 * because the UI (formatters, sheet) re-evaluates those strings later without the tree scope.
 * Until Phase 3 resolves `mechanic` in the engine, the compat output must keep doing the same.
 */
export function bakeLocalsForLegacyUi<T>(value: T, scope: Scope, ctx: ExprContext): T {
    return bakeLocals(value, scope, ctx);
}
