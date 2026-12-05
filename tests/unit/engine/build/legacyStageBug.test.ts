// Proves, mechanically, that the allowed difference in tests/golden/allowed-diffs.json
// (sample_ranger_winterWalker: attributes.ac) is the legacy-stage bug: legacy evaluated the
// Medium Armor Master condition `$(stats.dex.mod >= 3)` while `stats.dex.mod` was still the unresolved
// string `$(Math.floor(...))`, so the +1 AC "Dexterous Wearer" effect was never applied.
import { describe, expect, it } from 'vitest';
import { buildCharacter } from '../../../../src/engine/build';
import { createLibrary } from '../../../../src/engine/library';
import { SAMPLE_CHARACTERS } from '../../../../src/data/sampleCharacters.js';
import { db, makeLegacyLibrary } from '../support/legacy';
import { CharacterBuilder } from '../../../../src/engine/CharacterBuilder.js';
import { collectUnresolvedReads } from '../support/unresolvedReads';
import { withLevel } from '../../../../tools/golden/corpora.mjs';

const sample = (SAMPLE_CHARACTERS as any[]).find((s) => s.id === 'sample_ranger_winterWalker');

describe('legacy-stage bug: Medium Armor Master condition read an unresolved value', () => {
  for (const level of [4, 6, 8]) {
    it(`level ${level}`, async () => {
      const recipe = withLevel(sample.recipe, level);
      const legacy = new CharacterBuilder(makeLegacyLibrary());
      await legacy.initialize();
      const { reads } = collectUnresolvedReads(() => legacy.applyRecipe(JSON.parse(JSON.stringify(recipe))));

      // 1. legacy evaluated the condition against an unresolved stats.dex.mod
      const hit = reads.filter((r) => r.expr.includes('stats.dex.mod >= 3'));
      expect(hit.length).toBeGreaterThan(0);
      expect(hit.every((r) => r.path === 'stats.dex.mod' && r.value.startsWith('$('))).toBe(true);

      // 2. the resolved value really satisfies the condition (dex mod >= 3 once resolved)
      const lib = createLibrary(JSON.parse(JSON.stringify(db)));
      const fresh = buildCharacter(lib, recipe).character;
      expect((fresh.stats.dex as any).mod).toBeGreaterThanOrEqual(3);

      // 3. the only consequence is +1 AC
      expect(fresh.attributes.ac).toBe((legacy.getCharacterData().attributes as any).ac + 1);
    });
  }
});
