import { beforeAll, describe, expect, it } from 'vitest';
import { createLibraryIndex, findInLibrary, matchQuery, parseQuery } from '../../../../src/engine/query';
import { parseTarget } from '../../../../src/engine/selector';
import {
  buildSamples,
  collectEffectTargets,
  collectSlotQueries,
  db,
  legacyEvaluator,
  makeLegacyLibrary,
  newLegacyBuilder,
  type Json,
  type Sample,
} from '../support/legacy';

let samples: Sample[];
let legacyLib: any;
const stats = { libraryQueries: 0, collectionQueries: 0, collectionComparisons: 0 };

/** Distinct bracket queries of every Effect target in the data. */
function effectBracketQueries(): string[] {
  const set = new Set<string>();
  for (const t of collectEffectTargets()) {
    for (const seg of parseTarget(t).segments) if (seg.kind === 'query') set.add(seg.source);
  }
  return [...set];
}

beforeAll(async () => {
  samples = await buildSamples();
  legacyLib = makeLegacyLibrary();
});

describe('findInLibrary parity with PropertyLibrary.findByTags', () => {
  it('matches for every Slot target/tags (raw and evaluated against each sample) and every effect bracket query', () => {
    const index = createLibraryIndex(db as Array<{ id: string }>);
    const queries = new Set<string>([...collectSlotQueries(), ...effectBracketQueries()]);

    // Slot strings with $() are resolved the way getSlotTagExpression does, per sample and maxLevel.
    for (const raw of collectSlotQueries().filter((q) => q.includes('$'))) {
      for (const s of samples) {
        for (const maxLevel of [1, 3, 5, 9]) {
          queries.add(legacyEvaluator(s.characterData).evaluate(raw, { maxLevel }));
        }
      }
    }

    for (const q of queries) {
      const expected = legacyLib.findByTags(q).map((p: Json) => p.id);
      const actual = findInLibrary(parseQuery(q), index);
      expect(actual, q).toEqual(expected);
      stats.libraryQueries++;
    }
    expect(queries.size).toBeGreaterThan(200);
    console.log(`library parity: ${queries.size} distinct queries (${collectSlotQueries().length} raw slot strings)`);
  });
});

/** Every array/collection reachable on a character that a `[query]` may be applied to. */
function collectionsOf(ch: Json): Array<{ name: string; items: unknown[] }> {
  const out: Array<{ name: string; items: unknown[] }> = [];
  const add = (name: string, v: unknown) => {
    if (Array.isArray(v)) out.push({ name, items: v });
    else if (v && typeof v === 'object') out.push({ name, items: Object.values(v) });
  };
  for (const k of ['activities', 'statblocks', 'traits', 'resources', 'skills', 'saves']) add(k, ch[k]);
  for (const sb of (ch.statblocks as Json[]) ?? []) {
    add(`statblock:${sb.id}.actions`, sb.actions);
    add(`statblock:${sb.id}.traits`, sb.traits);
  }
  for (const a of (ch.activities as Json[]) ?? []) {
    const mech = a.mechanic as Json | undefined;
    if (!mech) continue;
    for (const k of ['hit', 'failure', 'payloads', 'healing']) if (Array.isArray(mech[k])) add(`${a.id}.${k}`, mech[k]);
  }
  return out;
}

describe('matchQuery parity with legacy resolvePaths matcher', () => {
  it('selects the same items for every effect bracket query over every collection of every sample', () => {
    const queries = effectBracketQueries();
    let nonEmpty = 0;
    for (const s of samples) {
      for (const col of collectionsOf(s.characterData)) {
        for (const q of queries) {
          // Oracle: legacy resolvePaths on a wrapper; key `blocks` lands on every plain item.
          const wrapper: Json = { col: col.items, attributes: s.characterData.attributes };
          const builder = newLegacyBuilder(wrapper, legacyLib);
          const ev = legacyEvaluator(s.characterData);
          const res: Array<{ parent: unknown }> = builder.resolvePaths(`col[${q}].blocks`, false, ev);
          const legacyMatched = new Set(res.map((r) => r.parent));
          const ast = parseQuery(q);
          const mine = col.items.filter((it) =>
            matchQuery(ast, it, {
              evaluate: (e, scope) => ev.evaluate(e, scope),
              attributes: s.characterData.attributes as Json,
            }),
          );
          expect(new Set(mine), `${s.id} ${col.name} [${q}]`).toEqual(legacyMatched);
          if (mine.length) nonEmpty++;
          stats.collectionComparisons++;
        }
      }
    }
    stats.collectionQueries = queries.length;
    expect(nonEmpty).toBeGreaterThan(100);
    console.log(
      `collection parity: ${queries.length} queries x ${samples.length} characters = ${stats.collectionComparisons} comparisons, ${nonEmpty} non-empty`,
    );
  }, 120_000);
});
