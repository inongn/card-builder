import type { QueryAst, QueryAtom, QueryNode } from './ast';

export type EvaluateFn = (expr: string, scope: Record<string, unknown>) => unknown;

export interface MatchOptions {
  /**
   * Evaluates `$(...)` strings found in an item's id, tags, or compared field
   * (legacy passes `ExpressionEvaluator.evaluate(expr, item.variables || {})`).
   */
  readonly evaluate?: EvaluateFn;
  /** `character.attributes`; read by the special bare token `weaponMastery`. */
  readonly attributes?: Record<string, unknown> | null;
}

// JS `isNaN` semantics on arbitrary values (coercing), as the legacy code uses.
const jsIsNaN = (v: unknown): boolean => isNaN(v as number);

function atomMatches(atom: QueryAtom, item: Record<string, unknown>, opts: MatchOptions): boolean {
  if (atom.kind === 'comparison') {
    const { key, operator } = atom;
    const expected = atom.value;
    let actual: unknown = item[key];

    if (opts.evaluate && typeof actual === 'string' && actual.includes('$')) {
      actual = opts.evaluate(actual, (item.variables as Record<string, unknown>) || {});
    }

    const val1: unknown = jsIsNaN(actual) || actual === '' || actual === null ? actual : Number(actual);
    const val2: unknown = jsIsNaN(expected) || expected === '' ? expected : Number(expected);

    switch (operator) {
      case '>=':
        return (val1 as number) >= (val2 as number);
      case '<=':
        return (val1 as number) <= (val2 as number);
      case '>':
        return (val1 as number) > (val2 as number);
      case '<':
        return (val1 as number) < (val2 as number);
      case '=':
        if (Array.isArray(actual)) return actual.some((v) => String(v) === expected);
        if (key === 'type' && !actual && item.dice) actual = 'damage';
        return String(actual ?? '') === expected;
    }
  }

  const token = atom.token;
  let id: unknown = item.id;
  let tags: unknown = item.tags || [];

  if (opts.evaluate) {
    const scope = (item.variables as Record<string, unknown>) || {};
    if (typeof id === 'string' && id.includes('$')) id = opts.evaluate(id, scope);
    if (Array.isArray(tags)) {
      tags = tags.map((t) => (typeof t === 'string' && t.includes('$') ? opts.evaluate!(t, scope) : t));
    }
  }
  if (token === 'weaponMastery') {
    const a = opts.attributes;
    return !!a && (a.weaponMastery === true || a.weaponMastery === 1);
  }
  const tagList = Array.isArray(tags) ? (tags as unknown[]) : null;
  if (Array.isArray(id)) return id.includes(token) || (tagList !== null && tagList.includes(token));
  return id === token || (tagList !== null && tagList.includes(token));
}

// Both sides are always evaluated (no short-circuit), exactly like the legacy
// eager `evaluateBoolean`, so a throwing matcher behaves identically.
function evalNode(node: QueryNode, item: Record<string, unknown>, opts: MatchOptions): boolean {
  switch (node.kind) {
    case 'empty':
      return false;
    case 'atom':
      return atomMatches(node.atom, item, opts);
    case 'not':
      return !evalNode(node.operand, item, opts);
    case 'or': {
      const l = evalNode(node.left, item, opts);
      const r = evalNode(node.right, item, opts);
      return l || r;
    }
    case 'and': {
      const l = evalNode(node.left, item, opts);
      const r = evalNode(node.right, item, opts);
      return l && r;
    }
    case 'andNot': {
      const l = evalNode(node.left, item, opts);
      const r = evalNode(node.right, item, opts);
      return l && !r;
    }
  }
}

/**
 * Collection-item matching (legacy `resolvePaths` matcher over
 * `evaluateBoolean`). An empty source matches everything; any exception while
 * matching (e.g. a `null` item) yields `false`.
 */
export function matchQuery(ast: QueryAst, item: unknown, opts: MatchOptions = {}): boolean {
  if (ast.root === null) return true;
  try {
    return evalNode(ast.root, item as Record<string, unknown>, opts);
  } catch {
    return false;
  }
}
