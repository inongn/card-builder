// Test support: instruments the LEGACY expression evaluator (without touching legacy source) to record every
// evaluation whose context read a value that was still a string containing `$(`, i.e. legacy evaluated an
// expression against a value that had not been resolved yet (the "legacy-stage bug" class).
import { ExpressionEvaluator } from '../../../../src/engine/ExpressionEvaluator.js';

export interface UnresolvedRead {
  /** The expression (text) being evaluated when the read happened. */
  expr: string;
  /** Character path read, e.g. `stats.dex.mod`. */
  path: string;
  /** The unresolved value that was read. */
  value: string;
}

function track(obj: unknown, path: string, expr: string, sink: UnresolvedRead[], cache: WeakMap<object, unknown>): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  const hit = cache.get(obj as object);
  if (hit) return hit;
  const proxy = new Proxy(obj as object, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver);
      if (typeof prop !== 'string') return v;
      const p = path ? `${path}.${prop}` : prop;
      if (typeof v === 'string' && v.includes('$(')) {
        sink.push({ expr, path: p, value: v });
        return v;
      }
      return typeof v === 'object' ? track(v, p, expr, sink, cache) : v;
    },
  });
  cache.set(obj as object, proxy);
  return proxy;
}

/** Runs `fn` with the legacy evaluator instrumented; returns the reads of unresolved values. */
export function collectUnresolvedReads<T>(fn: () => T): { result: T; reads: UnresolvedRead[] } {
  const proto = ExpressionEvaluator.prototype as unknown as { evaluate: (expr: unknown, scope?: unknown) => unknown; context: unknown };
  const original = proto.evaluate;
  const reads: UnresolvedRead[] = [];
  proto.evaluate = function (this: { context: Record<string, unknown> }, expr: unknown, scope?: unknown) {
    if (typeof expr !== 'string' || !expr.includes('$')) return original.call(this, expr, scope);
    const ctx = this.context;
    const cache = new WeakMap<object, unknown>();
    this.context = new Proxy(ctx, {
      get(t, prop) {
        const v = t[prop as string];
        return typeof prop === 'string' && v && typeof v === 'object' ? track(v, prop, expr, reads, cache) : v;
      },
    });
    try {
      return original.call(this, expr, scope);
    } finally {
      this.context = ctx;
    }
  };
  try {
    return { result: fn(), reads };
  } finally {
    proto.evaluate = original;
  }
}
