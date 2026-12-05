// Test support: legacy engine as oracle, data walkers, sample characters.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// @ts-expect-error legacy JS, untyped
import { PropertyLibrary } from '../../../../src/engine/PropertyLibrary.js';
// @ts-expect-error legacy JS, untyped
import { CharacterBuilder } from '../../../../src/engine/CharacterBuilder.js';
// @ts-expect-error legacy JS, untyped
import { ExpressionEvaluator } from '../../../../src/engine/ExpressionEvaluator.js';
// @ts-expect-error legacy JS, untyped
import { SAMPLE_CHARACTERS } from '../../../../src/data/sampleCharacters.js';

export type Json = Record<string, unknown>;

export const db: Json[] = JSON.parse(
  readFileSync(resolve(__dirname, '../../../../public/db.json'), 'utf8'),
) as Json[];

export function makeLegacyLibrary(): any {
  const lib = new PropertyLibrary();
  for (const prop of db) if (prop.id) lib.addParsedProperty(prop);
  return lib;
}

export interface Sample {
  id: string;
  characterData: Json;
}

/** One sample per class (+ a second druid and warlock for forms / upcast). */
export async function buildSamples(): Promise<Sample[]> {
  const lib = makeLegacyLibrary();
  const seen = new Map<string, number>();
  const picked = (SAMPLE_CHARACTERS as any[]).filter((s) => {
    const n = seen.get(s.class) ?? 0;
    seen.set(s.class, n + 1);
    return n === 0 || (n === 1 && (s.class === 'Druid' || s.class === 'Warlock'));
  });
  const out: Sample[] = [];
  for (const s of picked) {
    const builder = new CharacterBuilder(lib);
    await builder.initialize();
    builder.applyRecipe(s.recipe);
    out.push({ id: s.id, characterData: builder.getCharacterData() });
  }
  return out;
}

export function newLegacyBuilder(characterData: Json, library: any = makeLegacyLibrary()): any {
  const b = new CharacterBuilder(library);
  b.characterData = characterData;
  return b;
}

export function legacyEvaluator(ctx: Json): any {
  return new ExpressionEvaluator(ctx);
}

/** Walk every node (any depth) of the db. */
export function walkNodes(visit: (n: Json) => void, root: unknown = db): void {
  if (Array.isArray(root)) {
    root.forEach((x) => walkNodes(visit, x));
    return;
  }
  if (!root || typeof root !== 'object') return;
  visit(root as Json);
  for (const v of Object.values(root)) walkNodes(visit, v);
}

export function collectEffectTargets(): string[] {
  const set = new Set<string>();
  walkNodes((n) => {
    if (n.type === 'Effect' && typeof n.target === 'string') set.add(n.target);
  });
  return [...set];
}

/** Slot `target`/`tags` values, arrays joined with ' OR ' (legacy getSlotTagExpression). */
export function collectSlotQueries(): string[] {
  const set = new Set<string>();
  walkNodes((n) => {
    if (n.type !== 'Slot') return;
    for (const k of ['target', 'tags']) {
      const v = n[k];
      if (typeof v === 'string') set.add(v);
      else if (Array.isArray(v)) set.add(v.join(' OR '));
    }
  });
  return [...set];
}

/** Structural JSON path of every object reachable from root (first occurrence wins). */
export function pathIndex(root: unknown): Map<object, string> {
  const map = new Map<object, string>();
  const visit = (v: unknown, path: string): void => {
    if (!v || typeof v !== 'object' || map.has(v)) return;
    map.set(v, path);
    if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${path}[${i}]`));
    else for (const [k, x] of Object.entries(v)) visit(x, `${path}.${k}`);
  };
  visit(root, '$');
  return map;
}

export function resolutionKeys(res: Array<{ parent: unknown; key: string }>, root: unknown): string[] {
  const idx = pathIndex(root);
  return res.map((r) => `${idx.get(r.parent as object) ?? '<detached>'}|${r.key}`);
}
