import { matchQuery } from '../query/matchItem';
import type { EvaluateFn } from '../query/matchItem';
import type { QueryAst } from '../query/ast';
import {
  BLOCKS_KEY,
  DAMAGE_ALIAS,
  PAYLOAD_KEYS,
  isCreateBlocked,
  resolveArrayItem,
  resolveFinalKey,
} from './mechanicRules';
import type { MechanicNode } from './mechanicRules';
import type { Target } from './parseTarget';

export interface Resolution {
  readonly parent: Record<string, unknown>;
  readonly key: string;
}

export interface ResolveOptions {
  /** Create missing intermediate containers (legacy `resolvePaths(path, true)`). */
  readonly createMissing?: boolean;
  /** Passed to the default matcher; evaluates `$(...)` in item ids/tags/fields. */
  readonly evaluate?: EvaluateFn;
  /** Override the `[query]` item matcher. Default: `matchQuery` with `root.attributes`. */
  readonly matchItem?: (query: QueryAst, item: unknown, root: Record<string, unknown>) => boolean;
}

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => v !== null && typeof v === 'object';

/**
 * Resolve a parsed target against a character (legacy `resolvePaths`).
 * With `createMissing`, missing containers are created in `root` as legacy does.
 *
 * Known deviations from legacy: a `null`/primitive intermediate node is
 * skipped where legacy would throw a TypeError.
 */
export function resolveTarget(target: Target, root: Record<string, unknown>, opts: ResolveOptions = {}): Resolution[] {
  const { final, segments } = target;
  if (!target.path || !final) return [];
  const createMissing = !!opts.createMissing;
  const matchItem =
    opts.matchItem ??
    ((query: QueryAst, item: unknown, r: Record<string, unknown>) =>
      matchQuery(query, item, { evaluate: opts.evaluate, attributes: r.attributes as Obj | undefined }));

  let currentNodes: unknown[] = [root];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = i + 1 < segments.length ? segments[i + 1] : final;
    // An index segment needs the array itself, not its flattened elements.
    const keepArray = next.kind === 'index';
    const nextNodes: unknown[] = [];

    if (seg.kind === 'query') {
      for (const node of currentNodes) {
        if (!isObject(node)) continue;
        const collection = node[seg.name];
        if (!collection || (typeof collection !== 'object' && !Array.isArray(collection))) {
          if (createMissing) node[seg.name] = [];
          else continue;
        }
        // Legacy quirk: after auto-creating, `items` is still derived from the OLD value.
        const items: unknown[] = Array.isArray(collection)
          ? collection
          : collection
            ? Object.values(collection as object)
            : [];
        for (const item of items) if (matchItem(seg.query, item, root)) nextNodes.push(item);
      }
    } else if (seg.kind === 'index') {
      for (const node of currentNodes) {
        if (!Array.isArray(node)) continue;
        if (node[seg.index] !== undefined) nextNodes.push(node[seg.index]);
        else if (createMissing && seg.index === node.length) {
          const created = {};
          node[seg.index] = created;
          nextNodes.push(created);
        }
      }
    } else {
      const part = seg.name;
      const pushValue = (v: unknown): void => {
        if (Array.isArray(v) && !keepArray) nextNodes.push(...v);
        else nextNodes.push(v);
      };
      const pushFrom = (obj: unknown): void => {
        if (!isObject(obj)) return;
        if (obj[part] !== undefined) pushValue(obj[part]);
      };
      const isPayloadPart = PAYLOAD_KEYS.has(part);

      for (const node of currentNodes) {
        if (isPayloadPart && isObject(node)) {
          const visited = new Set<unknown>();
          const collect = (obj: unknown): void => {
            if (!isObject(obj) || visited.has(obj)) return;
            visited.add(obj);
            if (obj[part] !== undefined) {
              pushValue(obj[part]);
            } else if (part === DAMAGE_ALIAS.key) {
              for (const src of DAMAGE_ALIAS.sources) {
                if (obj[src] === undefined) continue;
                const list = Array.isArray(obj[src]) ? (obj[src] as unknown[]) : [obj[src]];
                for (const it of list) {
                  if (it && DAMAGE_ALIAS.isDamagePayload(it as MechanicNode)) nextNodes.push(it);
                }
              }
            }
            if (Array.isArray(obj[BLOCKS_KEY])) (obj[BLOCKS_KEY] as unknown[]).forEach(collect);
          };
          collect(node);
        } else if (Array.isArray(node)) {
          node.forEach(pushFrom);
        } else if (isObject(node)) {
          if (node[part] !== undefined) pushFrom(node);
          else if (Array.isArray(node[BLOCKS_KEY])) (node[BLOCKS_KEY] as unknown[]).forEach(pushFrom);
        }
      }

      if (nextNodes.length === 0 && createMissing) {
        for (const node of currentNodes) {
          if (isObject(node) && !Array.isArray(node)) {
            if (isCreateBlocked(node, part)) continue;
            const created = {};
            node[part] = created;
            nextNodes.push(created);
          }
        }
      }
    }

    currentNodes = nextNodes;
    if (currentNodes.length === 0) return [];
  }

  const results: Resolution[] = [];
  for (const node of currentNodes) {
    if (Array.isArray(node)) {
      if (final.kind === 'index') {
        results.push({ parent: node as unknown as Obj, key: String(final.index) });
        continue;
      }
      for (const item of node) {
        if (isObject(item)) results.push(...resolveArrayItem(item, final.name));
      }
    } else if (isObject(node)) {
      const key = final.kind === 'index' ? String(final.index) : final.name;
      results.push(...resolveFinalKey(node, key));
    }
  }
  return results;
}
