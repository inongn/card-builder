# Golden corpus: divergences

The files under `tests/golden/` are the output of the **legacy** implementation (`src/`), captured
before the rewrite. `npm run golden:check` recomputes everything with the active producer
(`tools/golden/producer.mjs`) and fails on any difference.

```
npm run golden:check                         # everything
npm run golden:check -- --corpus formatter   # engine | formatter | builder | codec
npm run golden:check -- --only wizard        # files whose path contains the substring
npm run golden:generate                      # rewrite the baseline (see rules below)
```

## Rules

1. The new implementation must reproduce the baseline exactly. Do not run `golden:generate`
   to make a failing check pass.
2. A difference is either a bug in the new code (fix it) or an **intended** change. Intended
   changes are the only thing that may go in this process; there are two expected kinds:
   the owner decisions in `docs/REARCHITECTURE.md` section 7, and places where the old engine
   was wrong through its string-rewriting evaluation (E1/E2).
3. For an intended change, add an entry to `tests/golden/allowed-diffs.json` in the same
   commit as the code change, and add a section below that explains the cause. Reviewers
   read this file, not the allowlist.
4. Entries should be as narrow as possible: one file pattern and one path pattern. Allowed
   differences are still printed by `golden:check` as `ALLOWED`, never silently.

## allowed-diffs.json

An array of objects:

```json
[
  {
    "file": "engine/samples/sample_wizard_*.json.gz",
    "pathRegex": "^levels\\.\\d+\\.character\\.attributes\\.somefield$",
    "reason": "Section 7, decision D2: field renamed in data"
  }
]
```

- `file`: path relative to `tests/golden/`; `*` is a wildcard.
- `pathRegex`: JavaScript regular expression tested against the JSON path of each differing
  value. Paths look like `levels.8.character.activities[3].description` (dots for keys,
  `[n]` for array indexes).
- `reason`: required, one line. Point at the section below or at the owner decision.

The file starts empty (`[]`). `golden:check` warns about entries that matched nothing.

## Known divergences

### legacy-stage bug: dexterousWearer condition read unresolved `stats.dex.mod`

`feats/general/mediumArmorMaster.yml` "Dexterous Wearer" (`+1 attributes.ac` when `$(stats.dex.mod >= 3)`)
was never applied by legacy: its condition is evaluated in the Attributes stage while `stats.dex.mod` is still
the string `$(Math.floor(...))` (lazy evaluation skips strings mentioning `stats.`), so the comparison is
always false. The cell engine evaluates the condition against the resolved value, so `sample_ranger_winterWalker`
(dex mod 5) gets AC 19 instead of 18 from level 4 on. Proof (recorded before the legacy engine was deleted in Phase 2f):
a test instrumenting the legacy evaluator recorded every evaluation that read a value still containing `$(` and
showed this condition is in that set; across all 84 samples it was the only such evaluation that changed an
output. APPROVED: the committed baseline `engine/samples/sample_ranger_winterWalker.json.gz` now contains the
corrected AC (no allowlist entry remains).

### Phase 2f data reshapes (baseline regenerated, additive only)

- E4: new `attributes.maxSpellLevel` on every caster character; 10 `slots[n].tagExpression` strings of hidden
  (`visible: false`) subclass-spell slots at levels 1-2 changed (attributes of an invisible subclass are not
  collected, so the string is built with an unset max level).
- E5: new `attributes.wieldsLight`; the 8 Light weapon activities carry a `children` Effect;
  `offHandAttack.condition` is `$(attributes.wieldsLight)`.
