import { beforeAll, describe, expect, it } from 'vitest';
import { parseTarget, resolveTarget } from '../../../../src/engine/selector';
import {
  buildSamples,
  collectEffectTargets,
  legacyEvaluator,
  makeLegacyLibrary,
  newLegacyBuilder,
  resolutionKeys,
  type Json,
  type Sample,
} from '../support/legacy';

let samples: Sample[];
let lib: any;

beforeAll(async () => {
  samples = await buildSamples();
  lib = makeLegacyLibrary();
});

describe('resolveTarget parity with CharacterBuilder.resolvePaths', () => {
  it('equals legacy for every effect target, on every sample, with and without createMissing', () => {
    const targets = collectEffectTargets();
    let comparisons = 0;
    let nonEmpty = 0;
    let mutating = 0;

    for (const target of targets) {
      const parsed = parseTarget(target);
      for (const s of samples) {
        for (const createMissing of [false, true]) {
          const legacyRoot = structuredClone(s.characterData) as Json;
          const newRoot = structuredClone(s.characterData) as Json;
          const before = JSON.stringify(newRoot);

          const legacy: Array<{ parent: unknown; key: string }> = newLegacyBuilder(legacyRoot, lib).resolvePaths(
            parsed.path,
            createMissing,
            legacyEvaluator(legacyRoot),
          );
          const ev = legacyEvaluator(newRoot);
          const mine = resolveTarget(parsed, newRoot, {
            createMissing,
            evaluate: (e, scope) => ev.evaluate(e, scope),
          });

          const ctx = `${s.id} ${createMissing ? 'create' : 'noCreate'} ${target}`;
          expect(resolutionKeys(mine, newRoot), ctx).toEqual(resolutionKeys(legacy, legacyRoot));
          expect(newRoot, `${ctx} (mutated root)`).toEqual(legacyRoot);
          comparisons++;
          if (mine.length) nonEmpty++;
          if (JSON.stringify(newRoot) !== before) mutating++;
        }
      }
    }
    expect(nonEmpty).toBeGreaterThan(500);
    console.log(
      `selector parity: ${targets.length} distinct targets x ${samples.length} characters x 2 modes = ${comparisons} comparisons; ${nonEmpty} resolved something, ${mutating} mutated the character`,
    );
  }, 300_000);

  it('data uses no numeric segments and no brackets in the final key (so extensions cannot shadow legacy)', () => {
    for (const t of collectEffectTargets()) {
      const p = parseTarget(t);
      expect(p.final?.kind, t).toBe('key');
      expect(p.segments.some((x) => x.kind === 'index'), t).toBe(false);
    }
  });
});
