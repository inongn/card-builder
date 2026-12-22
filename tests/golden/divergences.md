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

### Step 3a-drift: EN/ES mechanic interpretation unified (baseline regenerated)

Owner-approved decisions from `docs/v2/es-drift.md`. Only the `formatter` corpus changed (146 differing values, base and ui
variants counted separately; 36 baseline files untouched). Allowlist entries were `es-drift: #N` while iterating and are
removed now that the baseline is regenerated.

- #1 ES named succession blocks inline (`**Name.** ...`) like EN: 2 diffs (ES, 1 activity). The first block's name is no
  longer printed in ES (same as EN, which only names blocks from the second on).
  ES before: `**Furia.** _Duración:_ 10 minutos.\n\n> **Furia Divina**: La primera criatura ...\n\n> **Enfoque Fanático**: Una vez ...`
  ES after: `**Furia.** La primera criatura ... adicional. **Enfoque Fanático.** Una vez por Furia activa, ... +2. _Duración:_ 10 minutos.`
- #2 `pattern: text` prints bare text in ES, like EN: 0 diffs in the corpus (covered by a unit test). The describer now
  builds `automatic` only for `pattern: automatic`.
- #3 Top-level trigger on a choice: ES reaction is `_Desencadenante:_ ... _Respuesta:_`, otherwise `_Condición:_ ...`: 36 diffs (ES).
  ES before: `**Furia de las Tierras Salvajes.** _Desencadenante:_ Cuando activas tu Furia. _Efecto:_ Elige una de las siguientes opciones:`
  ES after:  `**Furia de las Tierras Salvajes.** _Condición:_ Cuando activas tu Furia. Elige una de las siguientes opciones:`
- #4 ES space before `_Crítico:_`: 20 diffs (ES).
  ES before: `... 3 de daño._Crítico:_ El objetivo tiene Desventaja ...`; after: `... 3 de daño. _Crítico:_ El objetivo tiene Desventaja ...`
- #5 NOT applied (see report): aligning unknown classifications to EN would turn 160 ES finesse attacks into the untranslated
  `_Ataque Finesse:_`.
- #6 Trailing text on attack/save blocks is a capitalized, terminated sentence in both languages (shared `trailingSentence`):
  0 diffs in the corpus (covered by a unit test).
- #7 EN choice options use the parent clause context: 0 diffs in the corpus (covered by a unit test).
- #13 EN keeps condition `location`/`text` and stat-modifier end rules (ES unchanged apart from the shared phrase table): 88 diffs (EN).
  EN before: `_Failure:_ The target has the Incapacitated condition. _Concentration:_ ...`
  EN after:  `_Failure:_ The target has the Incapacitated condition, banished to a harmless demiplane (or its home plane if native there). _Concentration:_ ...`
  EN before: `... The target gains a +10 bonus to Speed feet.`  after: `... +10 bonus to Speed feet until the end of its next turn.`
  EN before: `... Disadvantage on its next attack roll (start_of_your_next_turn).`  after: `... Disadvantage on its next attack roll until the start of your next turn.`
  (the EN end-rule phrase table now matches the ES one: `end_of_next_turn`, `start_of_*_next_turn` were unmapped and printed the raw code.)

### Step 3d-migrate cluster 1: narrative payload and stable text keys (baseline regenerated)

80 `text: $(summary|description)` mechanics became `{type: narrative, source: summary|description}`; residual text and
labels are looked up in `locales/es/mechanic.json` by compiler-stamped keys (`<topNodeId>/<activityId>:<json path>`,
entries `{text, source}`), the English-text lookup is gone. `mechanic.json`: 490 texts + 110 labels before, 455 + 108 after.

- Formatter corpus (EN and ES): 0 diffs. Engine corpora: `.mechanic` subtrees differ for the converted sites (allowlisted
  as `schema-v2: cluster 1` while iterating, removed now); `$k` keys are stripped from the corpora.
  Before: `text: $(summary)`. After: `type: narrative, source: summary`.

### Step 3d-migrate cluster 2: duration, action, cast (baseline regenerated)

51 codemod-proposed sites plus 5 manual (cunningAction, blessingOfMoonlight split, spiritChanneling, instantSlip,
bolsteringPrecognition) now use `duration`, structured `action` and `cast`. ES for converted sites comes from structure
(`mechanic.json`: 419 texts + 109 labels/phrase keys incl. one new moon entry, orphans removed). Formatter corpus: 172 EN values
and 84 ES values changed in total (full EN list: `docs/v2/schema-v2-en-changes.md`).

- finesse attack classification renders as a melee attack (172 EN values; ES already printed
  `Ataque Cuerpo a Cuerpo` for it).
  EN before: `_Finesse Attack Roll:_ +3, range 20 feet.`  after: `_Melee Attack Roll:_ +3, range 20 feet.`
- Counts as words: EN `The spirit makes 2 Rend attacks.` -> `The spirit makes two Rend attacks.`;
  ES `El espíritu realiza 2 ataques de Desgarrar.` -> `El espíritu realiza dos ataques de Desgarrar.`
- Duration after the clause: EN `Until the end of your next turn, any creature that hits ... takes 1d8 Force damage.` ->
  `Any creature that hits ... takes 1d8 Force damage until the end of your next turn.`;
  ES `Hasta el final de tu siguiente turno, cualquier criatura ...` -> `Cualquier criatura ... hasta el final de tu siguiente turno.`
- ES spell names are the official ones: `Lanzas Haz de Luna` -> `Lanzas Rayo de luna`, `Lanzas Orden` -> `Lanzas Orden imperiosa`,
  `Lanzas Paso Brumoso` -> `Lanzas Paso brumoso`.
- ES person/wording: `Realiza dos Ataques Bestiales.` -> `Realizas dos Ataques Bestiales.` (Wild Shape multiattack, 15 + 3 values);
  `hasta el comienzo de su siguiente turno` -> `hasta el inicio de su siguiente turno`.
- EN `Blessing of Moonlight`: `You cast Moonbeam and glow ...` -> `You cast Moonbeam, and glow ...`; `You gain a 1d8 to your AC` -> `You gain 1d8 to your AC`.

### Step 3d-migrate clusters 3-5: rollModifier/damageReduction/restriction, statModifier/damage timing/light/sense/defense, triggers/prompts (baseline regenerated)

Describer IR and both renderers implement the new shapes; 33 + 24 + 12 sites converted (codemod proposals plus manual splits in
`tools/codemods/mechanic-v2/conversions/cluster{3,4,5}.json`), seer `temporalGlitch` trigger reshaped (`range` added to TriggerSpec,
known issue removed). `locales/es/mechanic.json` went from 420 texts + 108 labels to 358 + 108 (converted sites and orphans removed, ES
now from structure). Formatter corpus: 53 EN and 62 ES sentence groups changed (full EN list in `docs/v2/schema-v2-en-changes.md`).
Engine corpora: `.mechanic` subtrees of the converted sites (allowlisted as `schema-v2: clusters 3-5` while iterating, removed now).

- Side fixes. EN spell/actor names now come from the loaded data (`ctx.data.en`) instead of humanized ids; the golden formatter passes the
  same names (no sentence changed). EN joiner: two predicates of one subject take no comma (`You cast Moonbeam, and glow faintly` becomes
  `You cast Moonbeam and glow faintly`); independent clauses and lists of three or more keep it.
- Roll modifiers. `gain Advantage` becomes `have Advantage` (Rage, Reckless Attack); `Strength-based attack damage` becomes `Strength-based damage rolls`;
  `against creatures other than you` becomes `against targets other than you`; Uncanny Dodge no longer says `against you`.
- Restrictions. `cannot regain hit points` becomes `can't regain Hit Points`; `can't take reactions` becomes `can't take Reactions`;
  `can't speak a deliberate lie` becomes `can't knowingly tell a lie` (ES `no puede decir una mentira deliberadamente` becomes `no puede mentir a sabiendas`).
- Stat modifiers. The EN bug `gains a +10 bonus to Speed feet` is gone: `has its Speed increased by 10 feet` (self: `Your Speed increases by 10 feet`);
  `Speed is halved` becomes `has its Speed halved`; ES `gana un bonificador de +10 pies a su velocidad` becomes `ve su Velocidad aumentada en 10 pies`.
- Damage. `takes an additional 5d4 Acid damage` becomes `takes an extra 5d4 Acid damage`; Ensnaring Strike now repeats each turn
  (`at the start of each of its turns`).
- Light, defense. `emits Dim Light` becomes `sheds Dim Light`; Djinni's Escape reads `teleport ..., gain Resistance to ... and gain Immunity ...`;
  ES drops the stray `Tú` before a verb (`Tú ganas una Velocidad de Vuelo` becomes `Ganas una Velocidad de Vuelo`); ES condition names come from the terms
  table (`Apresado, Derribado y Restringido` becomes `Agarrado, Derribado y Apresado`).
- Durations shared by several predicates of one clause are said once (`... and can't benefit from the Invisible condition until the end of your next turn`).
- Triggers and prompts. `Influenciar` becomes `Influir`; ES triggers are indicative (`cuando realizas la acción de Buscar`); choice prompts come from
  structure (`Roll 1d6 to determine the effect:` after `_Condition:_ When you finish a Long Rest.`; Envenom Weapon puts `Choose one of the following:`
  on its own sentence).
- Kept as keyed text (cannot be said without losing meaning): faerieFire, Light cleric:82, aberrantSpiritSlaad, distractingStrike, greatOldOne:75,
  shadows:40, trickery:24, lucky, heatMetal, wildMagic, bless and other block-level multi-target texts, astralEntityCrystal:68, enfeeblingShot and
  rayOfEnfeeblement (damage dealt halved), searingSmite, bestowCurse, wardingBond, most trigger sentences with positional detail.

### Phase 3 follow-up: Spanish short-rest line (no golden file changes)

The short-rest activity's resource lines (`Restore a Rage charge.`) were English in ES. They now come from
`restoreChargeOne/Many/All` in `locales/es/terms.json`, and the resource name is localized by id. The golden corpora do not
cover this line (0 diffs); approved as an ES improvement. EN unchanged.
ES before: `Restore 2 Rage charges.`  after: `Restaura 2 cargas de Furia.` (also `Restaura una carga de Furia.`, `Restaura todas las cargas de Furia.`).

### Phase 3 follow-up: data-review B2, Extra Attack lines (baseline regenerated)

Five effects (`extraAttackCantrip`, `pactOfTheChainExtraAttack`, `extraAttackSteelDefender`, `commandCompanionExtraAttack`,
`vestigeCompanionExtraAttack`) replaced `per turn.` inside `traits[id=extraAttack].description`. They now push a structured line
`{ id, name, description }` to `traits[id=extraAttack].extra`; `resolveTraits` lays the lines out with the `extraAttackExtra` pattern
and localizes each by id (ES entries added to `locales/es/data.json`). Two effects on one character now both show (the second used to do nothing).

- Engine corpus (9 files: 6 samples, 3 fuzz; every level that has the trait): `character.traits[extraAttack].description` is the base sentence and
  `character.traits[extraAttack].extra` is the new array of lines.
  Before: `description: "You can attack twice per turn, and you can replace one attack with a cantrip."`
  After:  `description: "You can attack twice per turn."`, `extra: [{ id: extraAttackCantrip, name: Cantrip, description: a cantrip }]`.
- Formatter corpus, EN (6 samples): the golden EN localizer overrides the built trait text with the unmodified English `data.json` description,
  so the baseline never showed the replaced sentence; the sheet (whose EN localizer is the identity) did.
  Before (golden EN): `You can attack twice per turn.`  After: `You can attack twice per turn, and you can replace one attack with a cantrip.`
  The text the app shows in EN is byte-identical to before.
- Formatter corpus, ES (6 samples), visible improvement: the ES trait text used to ignore the replacement entirely; now it names the options.
  Before: `Cuando lleves a cabo la acción de atacar en tu turno, podrás hacer dos ataques en lugar de uno.`
  After:  `... dos ataques en lugar de uno. Puedes reemplazar uno de esos ataques con un truco.`

### Data cleanup: reference typos fixed (baseline regenerated)

Four references pointed at ids that do not exist; they now resolve, so the characters that use them gain the spell
(data-review D2): `tropicalLand.yml` `acidSpash` -> `acidSplash` (Circle of the Land: Tropical druids), `druid.yml`
`SpeakWithAnimals` -> `speakWithAnimals` (all druids), `undeadPatron.yml` `blindnessDeafness` -> `blindnessdeafness`
(Undead warlock, 2nd-level always-prepared; the spell id itself is unchanged), `celestialPatron.yml` `light` ->
`lightSpell` (Celestial warlock gains the Light cantrip for free; the cantrip slot no longer offers it, so a character that had
picked it in that slot now has the slot pending). D3: the duplicate Effect id in `oathOfGlory.yml` is two halves of one feature
(+10 speed, and a payload push on Aura of Protection) with different targets, so the speed half was renamed
`auraOfAlacritySpeed` (the named half keeps `auraOfAlacrity`, which the ES locale keys); no output change.

- Files: engine, formatter and builder corpora for `sample_druid_*` (titan, land, moon, sea, stars), `sample_warlock_celestial`,
  `sample_warlock_undead` (engine + formatter), and `engine/fuzz/fuzz_04`. All differences are the added activities/spell entries,
  shifted array indices after them, and the Celestial cantrip slot change. No other file changed.

### Data cleanup: lunar Wild Shape forms no longer tagged `classOption`; "Blessed Strikesp" typo (baseline regenerated)

The 12 `data/statblocks/wildShape/lunar/*.yml` statblocks were tagged `[lunarWildShape, classOption]`, the only nodes tagged
`classOption`, so every slot with a `... OR classOption` target (Blessed Strikes, Elemental Fury, Maneuver, Aspect of the Wilds,
circleLand, ...) offered all 12 Wild Shape forms. The tag was removed; the Moon druid's `classOption OR lunarWildShape` slot still
matches them through `lunarWildShape` (its builder `slotOptions` entry is unchanged in every Moon sample: the only Moon-sample diff
is the Elemental Fury slot losing the 12 forms). `cleric.yml` slot name `Blessed Strikesp` -> `Blessed Strikes` (no ES entry existed).

- Builder corpus (46 sample files, 20 fuzz files): wrong options removed from non-Moon slots; where the sample autoPick or fuzz recipe
  had picked a Wild Shape form into such a slot, that slot is now unfilled, autoPick picks a proper option (e.g. Divine Strike for the
  Blessed Strikes slot) and category pending counts change accordingly.
- Engine corpus (15 fuzz files): recipes whose random fill chose a Wild Shape form in a non-Moon slot lose that statblock and the slot
  is `filled: null`. No sample engine file changed.

### Data cleanup: expression branches only reachable above level 8 simplified (baseline regenerated)

120 template strings in 50 data files lost ternary branches whose tests are constant over levels 1-8
(`$(meta.level >= 17 ? 4 : meta.level >= 11 ? 3 : meta.level >= 5 ? 2 : 1)` -> `$(meta.level >= 5 ? 2 : 1)`, `$(meta.level >= 9 ? 4 : 2)` -> `$(2)`,
`(meta.level >= 9 ? 1 : 0)` -> dropped term, and templates inside longer text that became a constant were inlined:
`$(meta.level >= 13 ? 60 : 5) feet` -> `5 feet`). Four Spanish mechanic texts that embed the same templates were edited the same way
and re-stamped with the new English source hash.

- Engine corpus only (120 files, `~` changes of raw template strings, no additions or removals): the engine corpus stores unevaluated
  `mechanic.*` strings and activity descriptions (`dice.count`, `target.range`, `payloads.value`, `text`, ...). Every old/new pair
  evaluates identically (same value and same type through `legacyEvaluate`) at levels 1-8 (checked for all 120 pairs).
- Formatter corpus (evaluated text, EN and ES), builder and codec corpora: identical.

## Third-caster dead slot References removed (PM, after the level-8 cleanup)

`data/core/spellcasting/oneThirdCaster.yml`: the level 3 and 4 spell-slot References (gated at levels 13 and 19, unreachable under the level-8 cap) are deleted. The only output change is the positional key of the file's anonymous Attribute: `attributes.child_4` → `attributes.child_2` (same value; nothing reads it) in sample_fighter_eldritchKnight, sample_monk_mysticArts, sample_rogue_arcaneTrickster, fuzz_05, fuzz_24.

## Sample characters completed (baseline regenerated)

`src/data/sampleCharacters.json` is a golden input. The 30 samples that failed `npm run samples:check` (stale `lunarBeast*` ids, unfilled
sub-choices, expertise, fighting styles, invocations, maneuvers, Lunar Wild Shape forms, one level-8 feat, one armament) were repaired by
`tools/generateSamples.mjs`, which now seeds each build from the committed recipe (valid picks kept, invalid dropped, gaps filled). All 84 now pass.
Seed-and-fill touched 31 samples (the 30 that failed plus `sample_cleric_knowledge`, whose duplicate Religion proficiency was swapped); the other 53
samples are byte-identical in the recipe and in every golden file.

- Changed baseline files: exactly the files of those 31 samples in `engine/samples`, `builder/samples`, 14 of them in `formatter/samples` (the ones whose
  visible text changes), plus `codec/recipes.json.gz` (it encodes the sample recipes) and `manifest.json`. No other corpus file changed.
- Every difference follows from a changed pick: slot lists/paths (a new or replaced entry shifts the following `recipe.slots[n]`), `filled` ids, the
  builder `categoryStats`/`isComplete`/`autoPick` entries that flip to complete, and formatter text that appears because of the new pick
  (e.g. Divine Strike adds "plus 1d8 Necrotic or Radiant damage" to cleric weapon attacks). No engine or formatter output changed for an unchanged pick.
- Picks added per sample (removed = stale or replaced): druid_moon -9/+10 (eight wild shape forms, Saving Throw Proficiency, Elemental Fury), fighter_battleMaster
  -5/+5 (maneuvers), ranger x6 +3..+4 (fighting style, Deft Explorer Expertise, Druidic Warrior cantrips), clerics blessedStrikes, druids elementalFury,
  barbarian_wildHeart aspectOfTheWilds, bard Skill Expertise, keen-observer / saving-throw-proficiency feat sub-choices, warlock invocation, and so on.

## Card view removed (ui-polish)

The activity card view (`ActivityCard`) was removed, so the `formatter` corpus no longer records what only it rendered: the per-activity `ui` field
(en and es) and `sortedExtra`. Only the `formatter` corpus changed (all 85 files plus `manifest.json`); with those two fields stripped from the old
files, every file is byte-equal in content to the new one. Statblock `ui` (StatblockCard) is kept. No engine, builder or codec file changed.

## Statblock `cr` / `challenge` dropped (ui-polish)

`cr` and `challenge` (never rendered, never in the schema) were removed from the five statblocks that carried them (beastOfLand, beastOfTheSea,
beastOfTheSky, reanimatedCompanion, steelDefender). Engine corpus only: `statblocks[n].cr` / `.challenge` disappear in
sample_ranger_beastMaster, sample_artificer_reanimator, sample_artificer_battleSmith and fuzz_54 (4 files, removals only). Formatter, builder and
codec corpora: identical. The new `languages` / `vulnerabilities` lines are rendered by `StatblockCard` only, which no corpus covers.

## Activity prose descriptions removed (ui-polish)

438 Activities that have a structured `mechanic` (and no `narrative` payload) lost their prose `description` (147,905 characters of English; 175 of them are
Activities nested in class/species/feat features, 263 are top-level). The sheet renders from the mechanic; the only reader of the prose was the builder
option card, which prefers `summary` (every such Activity that a Slot can offer already has one; the 38 weapon attacks and Unarmed Strike carried
only the suppressed "You strike with your ..." boilerplate). No summaries were added. `locales/es/data.json` had no `description` for these ids, so it is unchanged.

- Engine corpus only (144 files: 84 samples + 60 fuzz): `character.activities[n].description` becomes `""` (10,544 differences, all of that one field,
  checked mechanically: nothing else differs).
- Formatter, builder and codec corpora: identical.

## Legacy compat removed: pre-v2 sample migration and old share-code decoders (ui-polish)

`recipeCodec.decodeRecipe` now accepts only the current format (Base62 of raw DEFLATE of `{ "v": 1, inputs, slots }`). Raw JSON, Base64 / Base64URL,
zlib / gzip payloads, unversioned and `{ recipe }`-wrapped payloads are rejected with the normal "Invalid or corrupted character recipe string" error
(the import dialog shows it as before). Codec corpus only (`codec/recipes.json.gz`; raw 6.33 MB -> 0.28 MB, gz 1.08 MB -> 0.10 MB):

- The 16 legacy `forms` per recipe are removed (144 recipes, 2,304 forms); the one current form (`base62DeflateRawManual`) is identical, and `encoded`,
  `storedEncodedDecodesToRecipe`, `meta` and `metaEdge` are unchanged (checked mechanically).
- 9 `invalid` cases are added (`legacy_*`: the removed formats for an empty recipe); all decode to `ok: false`. The earlier `invalid` cases are unchanged.
- The producer's unhandled-rejection guard for zlib errors is gone: the decoder now handles the stream rejections itself.
- Engine, formatter and builder corpora: identical. `takeLegacySamples` / the legacy branch of `ensureSampleState` are app-level (unit tests only).

## Mechanic renderer gaps closed, trigger subject/filters, flat areas, Activity description cleanup (ui-polish)

Formatter corpus (`activities[n].en|es.base` and `upcast.*`, 226 changed golden files in total), by category, all intended:

- **Areas are flat sizes.** Cone, cube, square, emanation, line and wall print the side/length, not a radius: "15-foot-radius Emanation" -> "15-foot Emanation"
  (Thunderwave, Spirit Guardians, Aura of Vitality, Turn Undead, ...), "15-foot-radius Cone" -> "15-foot Cone" (Burning Hands, Fear, Flamethrower),
  "20-foot-radius Cube" -> "20-foot Cube" (Faerie Fire, Hypnotic Pattern). ES: "emanación de 15 pies de radio" -> "emanación de 15 pies". Spheres and cylinders keep "-radius".
- **Trigger attack filter.** "When you hit a creature with an attack" -> "... with a melee weapon or Unarmed Strike" (Divine Smite), "... with a ranged weapon attack"
  (Bursting Shot, Curving Shot, the Arcane Archer shots); Parry "When you are hit by a melee attack".
- **Trigger spell filter.** "When you cast a spell" -> "When you cast an Enchantment or Illusion spell" (Beguiling Magic), "an Abjuration spell" (Arcane Ward),
  "a Necromancy spell" (Grim Harvest), "Divine Smite" (Inspiring Smite), "a Necromancy or Transmutation spell" (Biofeedback).
- **Trigger save filter / subject.** "When you make a saving throw" -> "... a Dexterity saving throw" (Interpose Shield); Guarded Mind names Intelligence, Wisdom or Charisma;
  Riposte "When you miss with an attack" -> "When a creature misses you with a melee attack" (`subject: creature`).
- **Wording.** Damage reduction "reduce damage taken by" -> "reduce the damage taken by"; "Same type damage" -> "damage of the same type" (Redirect Attacks).
- **Blade Ward** is now the structured `rollModifier` (`who: attackersAgainst`, penalty 1d4): "Attack rolls against you are reduced by 1d4" (ES "Las tiradas de ataque contra ti se reducen en 1d4"),
  replacing the prose copy of the description.
- Engine corpus (all 144 files plus debug-all-activities): Activities lose `description` entirely (91 Activities in `data/`; the 438 prose descriptions were already removed earlier),
  13 of them gain the moved `summary` (core actions, rests, Fast Crafting); `mechanic` gains `attackFilter` (58) and `subject` (7) on the touched triggers, and Blade Ward's payload changes
  (185 occurrences). Nothing else differs.
- Builder and codec corpora: no text changes.

## Data bug-fix and missing-feature pass (ui-polish)

Baseline regenerated (`golden:generate`, 282 files: engine 145, formatter 82, builder 53, codec 1, manifest) after a data-first pass over the 2024-rules
comparison (`docs/authoring/5e-comparison.md`). Every difference is the consequence of a data or engine change listed here; nothing else moved.
Compared per level against the previous baseline, keyed by activity / resource / trait id (not by array index):

- **Armor and AC.** Each armor Folder now sets `attributes.armorWorn` (new Attribute, default false; present on all 84 samples). Unarmored Defense (Barbarian,
  Monk, Dance, Genies, Draconic, Psion Seer) only applies while `!armorWorn` (Monk and Dance also `!shieldEquipped`). Before, the unarmored formula replaced worn
  armor whenever it was higher: `sample_barbarian_lament` (Hide Armor) 14 -> 13, `sample_bard_dance` (Studded Leather) 17 -> 14, `sample_paladin_nobleGenie`
  (Plate + Shield) 16 -> 20. Leather Armor AC was `10 + dex`, now `11 + dex`: Bard and Druid samples +1 (bard_glamour, bard_lore, bard_moon, druid_*).
  Fighting Style Defense is gated on `armorWorn`. Archery now targets `attributes.ranged.attack` (7 samples: `ranged.attack` and `ranged.roll` change).
- **Dwarven Toughness** grants `meta.level` HP, not 1 (HP +7 at level 8: artificer_armorer, ranger_gloomStalker, sorcerer_clockwork, warlock_celestial, wizard_abjurer).
- **Spellcasting tables.** Half-caster level 1 slots 2 (was 1): `level1SpellSlot.quantity` changes in 18 samples. Druid prepared spells follow the class table
  (4, 5, 6, 7, 9, 10, 11, 12): extra prepared-spell activities such as `thunderwave`, `fogCloud`. Knowledge Domain gains `arcaneEye`.
- **Bard** Bardic Inspiration `sr` is now `all` from level 5 (Font of Inspiration), 6 samples.
- **New activities and resources** (always together with their Resource where one is needed), each in the 6 samples whose class has it at level 8:
  `fontOfInspiration`, `uncannyMetabolism`, `convertSlotToPoints`, `createSpellSlot`, `sorcerousRestoration`, `sorceryIncarnate`, `magicalCunning`, `arcaneRecovery`,
  `wildResurgenceWildShape/SpellSlot`, `magicItemTinker`; subclass: `naturalRecoveryCast/Restore`, `mysticFocusPoints/Slots`, `telepathicSpeech`;
  resources `paladinsSmite`, `faithfulSteed` (Divine Smite / Find Steed now list a free-cast resource: `divineSmite`, `findSteed`, `huntersMark` `resource` becomes a list).
  `IGNORED_ACTIVITY_IDS` (which silently dropped `fontOfInspiration` and `arcaneRecovery`) was removed from the engine.
- **New traits** (`traits` list): Thieves' Cant (Rogue), Ritual Adept, Memorize Spell and the school Savants (Wizard), Telepathic Utterance (Telepathic feat),
  Primordial (Triton), Psionic Sorcery (Aberrant). Telepathic and Triton lost a dangling `Reference` in exchange.
- **Spell data.** `mageArmor` base AC is the expression `13 + dex` (16 samples, activity text), `mindSliver` duration 1 round, `flameBlade` bonus action, `flamingSphere` school
  evocation (tags), `findFamiliar` (time / range / Wild Companion cost and Fey type for Druids; `meta.familiarType` Fiend -> Fey on the 5 druid samples) and `findSteed`.
  Graze mastery adds the ability modifier (`greatsword`, `glaive` mechanic, 7 + 1 samples). Healing Light and Bladesong used `Math.min(1, ...)` and now `Math.max(1, ...)`;
  Valor and Bladesinger Extra Attack is at level 6.
- **Skills.** Artisan background grants the Crafter feat (was Skilled): `skills` and `tools` change in `sample_artificer_alchemist`, `sample_artificer_artillerist`,
  `sample_sorcerer_clockwork`; `fastCrafting` appears in 3 samples.
- **Proficiency.** New `simpleWeaponProficiency` node: `attributes.proficiencies.simpleWeapons` is true in all 84 samples (was a dangling reference, false).
- **Builder corpus** (53 files): `slotOptions` gain Dueling and Blind Fighting in the Fighting Style options; the Warlock Pact of the Chain familiar slot paths change
  because `pactOfTheChainFolder` is now a Folder (a chosen Folder option is not in the recipe path, an Attribute option is). Saved characters with that pick lose the
  familiar choice. Codec corpus: `encoded` strings of the 6 samples whose recipes changed (`samples:generate`); `storedEncodedDecodesToRecipe` follows.
- **Formatter corpus** (82 files): the text of the activities above; `statblocks` gain the three Giant Insect statblocks (6 samples).

## Follow-up bug list: renderer wording, thrown weapons, rules fixes, Folder summaries (ui-polish)

Baseline regenerated after reviewing every diff (grouped by category; all intended):

- **Thrown melee weapons** (Dagger, Handaxe, Javelin, Light Hammer, Spear, Trident): `range` and `mechanic.target.range` are `5 feet` (was 20/30 feet) and
  `mechanic.attack.thrown {normal, long}` is new. Text: "Melee Attack Roll: +3, range 20 feet" -> "reach 5 feet (thrown, range 20/60 feet)" (ES "alcance de 5 pies (arrojadiza, alcance 20/60 pies)").
  engine corpus (all samples with the weapon, fuzz, debug list) and formatter corpus.
- **Touch attacks** (Chill Touch, formatter only): "reach Touch" -> "Touch" (ES "alcance de Toque" -> "Toque").
- **Chromatic Orb** text: "a different the target" -> "a different target" (EN only; ES already read fine).
- **Mage Armor**: payload `value: $(13 + stats.dex.mod)` -> `value: 13` + `abilityModifier: dex` (engine, 21 files); text "base AC becomes 13" -> "base AC becomes 13 plus its Dexterity modifier" (ES "... de 13 más su modificador de Destreza").
- **Telepathic Speech** (Aberrant Sorcerer): target `single`/`filter` -> `self`, new text "You form a telepathic connection with one creature you can see within 30 feet; you can communicate telepathically with it while ..., N mile(s)/miles ..." (the `mile(s)` is now singular or plural); ES text updated by key.
- **Unarmed damage**: Unarmed Strike dice bonus `Math.max(1, melee.bonus)` -> `1 + melee.bonus`; Martial Arts and Bard Dance `Math.max(1, finesse.bonus)` -> `finesse.bonus`
  (the floor is gone). Texts change only for a negative modifier (druid_sea "1" -> "0 Bludgeoning damage") or, for Unarmed Strike, by +1 for a positive Strength modifier (fighter_banneret 4 -> 5).
- **Fast Movement**: gated on the new `attributes.heavyArmorWorn` flag; the attribute is in every sample's `attributes` (false) and set by Chain Mail, Ring Mail, Splint and Plate. No sample wears Heavy armor with Fast Movement, so no speed changes.
- **Breath Weapon** (Dragonborn, 8 samples): `mechanic` changes from one `save` block to `mode: choice` with a Cone and a Line block; text gains "Choose one of the following:" and the two named blocks (ES labels Cono / Línea).
- **Opportunity Attack / Polearm Master**: trigger event `leave_area` -> `leave_reach` (Polearm Master: `leave_reach`, `enter_reach`); text "When a creature leaves the area" -> "When a creature you can see leaves your reach" (Polearm: "... leaves your reach or enters your reach"). ES "Cuando una criatura que puedas ver abandona tu alcance".
- **Countercharm**: the trigger now prints its `saveFilter.text` ("... fail a saving throw against an effect that applies the Charmed or Frightened condition").
- **Divine Smite** (7 samples + upcast texts): new `text` payload "if the target is a Fiend or an Undead, it takes an extra 1d8 Radiant damage" (ES "si el objetivo es un Infernal o un No Muerto, recibe 1d8 de daño radiante adicional"), also in every `upcast.maxSlotN` / `pactN` text.
- **Unresolved attributes (debug list only)**: an expression that is a bare `$(attributes.x)` which the context character does not have now prints `[x]` (`1d[superiorityDie]`) instead of `1d$(attributes.superiorityDie)` (about 70 activities in `formatter/debug-all-activities`, EN and ES). Sample characters are unchanged.
- **Martial Weapon Training** (new general feat): inserted in the feat options, so the builder corpus (124 files) shifts later `slotOptions[].options[]` entries by one (ids, `requirementText`, `disabledReason`, `isDisabled` compare by index).
- **Folders**: 131 Folders moved `description` -> first-sentence `summary` (the ES `description` became `summary` as well). No golden field changes (the builder corpus does not carry the Folder text).

## System-as-data (recommendations 1-5, 9): data-shape changes only

User-visible text, builder and codec corpora are unchanged. Engine-corpus changes are data-shape changes in the raw node dumps:

- **`minLevel`.** `engine/debug-all-activities.json.gz` dumps the raw source nodes: 526 `condition: $(meta.level >= N)` fields became `minLevel: N`
  (232 differences in that file, Activities only). The engine folds `minLevel` into the identical `condition` string when the library is built, so every built
  character, builder option and formatter output is byte-identical.
- **Content-id special cases become node fields** (recommendation 2). Added keys, all in the engine corpus only (text output is unchanged):
  `coreAction: true` on the 9 core activities (`dash` ... `influence`; was `PLAY_CORE_IDS` in the sheet code), `collects: sr` on `shortRest` (the Resource `sr` line
  goes to the activity that collects it; was the literal id `shortRest`), `group: companions | wildshapes` and `subject: <statblockSubjects key>` on the statblocks
  (was tag and id matching in `groupStatblocks`, `isWildShape` and `getStatblockSubject`; 843 `subject` and 371 `group` additions in the character statblocks and in the
  activities that carry them as children), `hitDie: true` on the `hitDice` Resource (`resources[].hitDie`; was a match on the id or the translated name).
- **Wild Shape saving throws.** The Moon Druid rule (+ Wisdom modifier on the Constitution save of a form from level 6) moved from `statblockStatRows` into the data:
  the Wild Shape statblocks declare `saveBonus: { con: 0 }` and the Circle of the Moon has the Effect `moonFormConSave`. Moon characters of level 6+ now carry
  `statblocks[].saveBonus.con` equal to the Wisdom modifier (17 statblocks; the Bastion form adds it to its own `floor(level / 2)`), everyone else `con: 0`. The values the sheet shows are the same.
- **Unarmored Defense abilities** (recommendation 3). New attribute `attributes.unarmoredAbilities` (base default `[dex]`; Barbarian `[dex, con]`, Monk `[dex, wis]`,
  Dance `[dex, cha]`, Draconic `[dex, cha]`): present in every character of the engine corpus (732 additions). The builder's Unarmored chip reads it instead of
  branching on the class name; the chip text is unchanged. Oath of the Genies and the Psion Seer also grant an unarmored AC formula (Cha, Int) but kept the plain
  `10 + Dex` chip before and keep it now (no `unarmoredAbilities` on them; a data decision for the owner).
- **Spell level as data** (recommendation 4). Every spell Activity (266) has a numeric `spellLevel` (0 = cantrip; checked against its `cantrip` / `levelNSpell` tag and
  slot resource by `data:check`). Engine corpus: `spellLevel` appears on every spell activity of the characters (8,722 additions). Builder corpus: the same field in the option
  records, and `slotOptions[].tagExpression` changed for the 14 spell-list slots, because their targets no longer unroll `NOT levelNSpell` per level but say
  `NOT spellLevel>$(local.maxLevel)` (4,632 strings). Option ids, their number and their order are identical (the `NOT` form keeps the class-list order of the old query).
  Warlock: new attribute `attributes.pactSlotLevel` (`min(5, ceil(level / 2))`; was computed in `upcast.ts`), present in the warlock samples; formatter output is unchanged
  (the producer's synthetic warlock context sets the attribute instead of the Pact Magic resource).
- **Engine core boundary** (recommendation 9). `engine/debug-all-activities.json.gz` no longer lists `attributes.proficiencies` of the empty character: the engine used to seed
  the eight flags, now only `data/base.yml` defines them (every real character already had them from the data).
- **Skill and saving throw bonuses** (recommendation 5). The 24 `bonus: $(Math.floor(stats.X.mod + attributes.prof * ...proficiency))` lines of `data/base.yml` are gone: the
  engine derives the `bonus` of a Skill or Save that has none from its `stat` and `proficiency` (`engine/dnd5e/checks.ts`). Character values are identical (no golden change).
  The 45 `Math.floor((stats.wis.score - 10) / 2)` in the lunar statblocks became `stats.wis.mod`: `engine/samples/sample_druid_moon.json.gz` lists the statblock action
  expressions (`attack.bonus`, `hit[].dice.bonus`) that way; the evaluated numbers and all text are unchanged.

## Unarmored AC formula for Oath of the Genies and Psion Seer (ui-polish)

Owner decision: Genie's Splendor and Precognitive Defense now set `attributes.unarmoredAbilities` (`[dex, cha]` and `[dex, int]`), so the builder's
Unarmored AC chip names the ability they add. Engine corpus only: `sample_paladin_nobleGenie`, `sample_psion_seer` and fuzz_13/44/57 gain the attribute value.

## Known-bug quick fixes (2026-12-22)

Baseline (engine and formatter corpora) regenerated after reviewing every diff; all intended. The numbers are the old `docs/known-bugs.md` entries.

- **Reach weapons** (16): Glaive, Halberd, Lance, Pike and Whip have `range` and `target.range` of 10 feet and the `reach` tag. Text: "reach 5 feet" -> "reach 10 feet".
- **Ice Knife** (17): the burst's target is `inherit: prev_step`. Text: "centered on a point within inherit" -> "centered on the target".
- **Counterspell**: trigger `subject: creature`, `range: 60`. Text: "When you cast a spell" -> "When a creature within 60 feet casts a spell".
- **Aid**: upcast label "+5 Hit Points" (was "0 targets").
- **Spike Growth**: "2d4 Piercing damage. Per 5 feet traveled." -> "2d4 Piercing damage per 5 feet traveled."
- **Reactions that open with a label** (Hellish Rebuke, Counterspell, Ego Whip, Branches of the Tree, Beguiling Twist): no "Response:" ("Efecto:") before the saving throw label.
- **Choice prompts** (Celestial Revelation, Form of Dread): the duration goes before "Choose one of the following:".
- **Shared condition end rules** (Turn Undead, Dao's Crush, Beguiling Twist): written once, after the last condition.
- **Condition end codes** (Banshee's Wail, Fear; EN only, ES had the phrases): "(1_minute)" -> "for 1 minute", "(break_line_of_sight)" -> "(repeats save if the target breaks line of sight)".
- **Branches of the Tree**: the trigger names its distance, "when a creature you can see starts its turn within 30 feet of you" (was "when a creature within starts its turn").
- **Aid** (ES): "Aumentas sus puntos de golpe ..." -> "Hasta 3 criaturas a 30 pies aumentan sus puntos de golpe ...", as the English text says.

## Spiritual Guardian and Circle of Vermin (2026-12-22)

Owner decision: Path of the Spiritual Guardian replaces Path of the Ancestral Guardian, and Circle of Vermin replaces Circle of Preservation. Baseline regenerated after
reviewing the diffs; all intended.

- **Samples**: `sample_barbarian_spiritualGuardian` and `sample_druid_vermin` replace `sample_barbarian_ancestralGuardian` and `sample_druid_preservation`.
- **Find Familiar** has a new Slot, `familiarShape`, hidden unless the character is a level 3 Circle of Vermin druid. Every other character with the spell gains the hidden Slot
  (engine corpus only), which shifts later slot indices. No existing sample's formatted text changes.
- **Builder**: the Barbarian and Druid subclass lists change, and Conjure Vermin joins the Druid and Ranger spell lists (so also Magical Discoveries).
- **Debug and codec corpora**: new, removed and reordered entries only.

### Tibbet Gutterwhisk's species (2026-12-22)

`sample_druid_vermin` is now a copper Dragonborn (was a Halfling), to match the Circle of Vermin art. Only that sample's files and its codec entry change.

## Activity text audit (2026-12-22)

Owner request: fix the errors found in the audit of activity text. Baseline (engine and formatter corpora) regenerated after reviewing every changed English and Spanish
sentence; all intended. One commit per part.

### Wrong or missing meaning

- **Rage** (Zealot, World Tree): the subclass effects pushed to `mechanic.blocks`, which Rage doesn't have, and so replaced its base text. They push to `payloads` now. `data:check`
  has a new rule, `push-into-missing-blocks`, that rejects this.
- **Several conditions**: a list of conditions means all of them ("the Grappled and Restrained conditions"); `chooseOne: true` gives "or" (Blindness/Deafness and the like).
- **Triggers**: `start_your_turn`, `long_rest`, `short_rest`, `activate_rage`, `drop_to_zero` and `fall` have phrases; `start_turn` stays the area event. A trigger's distance is printed.
- **"same" damage type** names the type of the first damage, also for a miss or a critical hit.
- **Damage reduction for somebody else**: "you reduce the damage the target takes".
- **Healing upcasts** say whether they add dice, Hit Points or Temporary Hit Points.
- Data fixes in single activities: targets, triggers, durations and riders that were missing or wrong.

### English sentence building

- One list of verbs per subject, and a new sentence when the subject changes a second time, instead of one long chain of ", and".
- Plural subjects take plural verbs ("Up to 3 creatures ... add 1d4"); a target count of one reads "one", not "up to 1".
- Cones originate from you, as lines do. A range that the sentence, the trigger or every option already states is not repeated.
- Capitals and number after labels ("_Trigger:_ When", "_Failure or Success:_ You"), and "+1d8 healing" / "Temporary Hit Points" in upcasts.

### English data text

- Spelling, rules capitals, missing subjects and articles, and the repeated or cut-off phrases in single activities, core actions and choice options.
- `healing.perCharge` replaces the loose text "per charge expended", so it reads after the amount.
- Options of a choice end with a period. The insect summon has a subject ("The insect").

### Spanish

- Same structure as the English sentences: verbs agree with their subject, lists of conditions, one sentence per subject, "y" to "e" and "o" to "u" before the same sound, and
  second person for what you do ("Realizas", not "Realiza").
- A reaction always reads "_Efecto:_" (some read "_Respuesta:_"), and a condition for a saving throw reads "_Condición:_".
- Missing translations: Elemental Rend, Shock Wave, Harmonic Conduit, the insect summon.
- One name per term: Desengancharse (Disengage), Ataque sin Armas (Unarmed Strike), Muerto Viviente (Undead), Malherido (Bloodied), Ocultación Total (Heavily Obscured).
- Bless, Water Breathing, Water Walk and Freedom of Movement say how many creatures they affect (known bug 30).
- Countercharm (EN and ES): "rerolls the saving throw with Advantage" in one phrase. Five Spanish texts are shorter, so every sample keeps its print page count.

## Activity rules fixes (2026-12-22)

Owner request: the rules errors logged during the activity text audit (known bugs 35 to 38), checked against dnd2024.wikidot, D&D Beyond's weapon mastery guide and the
Psion playtest update (October 2025; there is no official Psion). Baseline regenerated after reviewing every changed sentence; all intended.

- **Healing Light**: "regains 1d6 Hit Points per charge expended (up to 4)" (was the maximum number of dice per charge). `healing.maxCharges` is new.
- **Effects that end**: Ray of Frost and the Slow mastery until the start of your next turn; Color Spray and Ray of Sickness until the end of your next turn.
- **Vex**: "you have Advantage on your next attack roll against the target before the end of your next turn" (was every attack roll against the target).
- **Guiding Bolt, Stunning Strike**: "the next attack roll against the target before the end (start) of your next turn has Advantage" (was every attack roll, with no end).
  Stunned from Stunning Strike ends at the start of your next turn (was the end).
- **Thunderwave**: a 15-foot Cube originating from you (was an Emanation).
- **Ranged weapons**: normal and long range, "range 80/320 feet". `attack.longRange` is new.
- **Telekinetic Propel**: moved 5 feet, or 5 times the Psionic Energy Die (was "pushed up to 5d6 feet").
- **Ego Whip**: triggers on another creature's Charisma check or save; Charisma save, subtract 1d8 (was your own roll, Intelligence save, 3d8 Psychic damage).
