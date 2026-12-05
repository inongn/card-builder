import { parseQuery } from '../query/parse';
import type { QueryAst } from '../query/ast';

export interface KeySegment {
  readonly kind: 'key';
  readonly name: string;
}
/** `name[query]`: fans out over the items of the collection `name`. */
export interface QuerySegment {
  readonly kind: 'query';
  readonly name: string;
  readonly source: string;
  readonly query: QueryAst;
}
/** Numeric array index (extension; legacy has none). */
export interface IndexSegment {
  readonly kind: 'index';
  readonly index: number;
}

export type Segment = KeySegment | QuerySegment | IndexSegment;
/** The last segment is never a `name[query]`; legacy treats it as a literal key. */
export type FinalSegment = KeySegment | IndexSegment;

export interface Target {
  /** The raw target string. */
  readonly source: string;
  /** The path without the trailing `["substring"]`. */
  readonly path: string;
  /** Raw (unevaluated) substring of a trailing `["..."]`, if any. */
  readonly substring: string | null;
  /** Every segment but the last. */
  readonly segments: readonly Segment[];
  /** `null` only for an empty path. */
  readonly final: FinalSegment | null;
}

const SUBSTRING = /^([\s\S]+)\["([^"]+)"\]$/;
const COLLECTION = /^(\w+)\[([^\]]+)\]$/;
const INDEX = /^\d+$/;

/**
 * Parse an effect target such as
 * `activities[tags=weaponAttack].mechanic.hit.dice.bonus` or
 * `traits[id=x].description["per turn."]`.
 *
 * Legacy order is kept: the `["substring"]` suffix is extracted from the raw
 * string first; the path is then split on every `.` (so a `.` inside a
 * `[query]` is not supported, as before). A numeric segment after the first is
 * an array index (`blocks.0`, `payloads.1`).
 */
export function parseTarget(src: string): Target {
  const sub = typeof src === 'string' ? src.match(SUBSTRING) : null;
  const path = sub ? sub[1] : src;
  const substring = sub ? sub[2] : null;
  if (!path) return { source: src, path: path ?? '', substring, segments: [], final: null };

  const parts = path.split('.');
  const toSegment = (part: string, i: number): Segment => {
    const m = part.match(COLLECTION);
    if (m) return { kind: 'query', name: m[1], source: m[2], query: parseQuery(m[2]) };
    if (i > 0 && INDEX.test(part)) return { kind: 'index', index: Number(part) };
    return { kind: 'key', name: part };
  };

  const last = parts.length - 1;
  const lastPart = parts[last];
  const final: FinalSegment =
    last > 0 && INDEX.test(lastPart) ? { kind: 'index', index: Number(lastPart) } : { kind: 'key', name: lastPart };
  return { source: src, path, substring, segments: parts.slice(0, last).map(toSegment), final };
}
