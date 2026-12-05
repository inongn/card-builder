# Data review: nodes that bend the engine

Scope: patterns in `data/` that only work because the engine has a special case, an ordering accident or text surgery. Found by a structural scan of all 3,847 nodes at `11a0f28`. Each item has a recommendation: **Fix** (a real bug today), **Reshape** (small data change that lets the engine drop a special case, invisible to users), **Compiler** (no data change; the data compiler gives it structure), or **Keep**.

## Bugs today

| # | Pattern | Where | Effect today | Recommendation |
|---|---|---|---|---|
| B1 | Condition without `$()` | `feats/general/mediumArmorMaster.yml:21` `condition: "stats.dex.mod >= 3"` | Ancestor conditions are merged into the child as `$(parent && stats.dex.mod >= 3)`, so it is evaluated as an expression anyway; but it runs in the legacy Attributes stage while `stats.dex.mod` is still an unevaluated string, so it is always false: **the +1 AC is never granted**, even at Dex 16+. Fixed in data (`$()`); the stage bug itself is fixed by the new engine (expected, approved golden divergence). |
| B2 | Chained substring replace on English prose | `traits[id=extraAttack].description["per turn."]` in 5 files (Pact of the Chain, Battle Smith, Beast Master, Vestige patron, Extra Attack cantrip) | Each effect replaces `per turn.` with a longer sentence. If two apply to one character, the second finds no `per turn.` and **silently does nothing**. The appended text is English inside a translated trait. | Reshape: push structured lines to the trait (`traits[id=extraAttack].extra`, `{ id, name, description }`) so each is independent and localizable by id. Needs the trait card to render `extra` lines; design it to match today's sentence layout and verify with the visual baseline. |
| B4 | Unbalanced `$(` | `classes/subclasses/fighter/champion.yml:11` `$(Math.floor(attributes.movement.walk / 2) feet` | Champion's Improved Critical trait shows raw `$(Math.floor(...` text on the sheet. | Fix: close the paren. The compiler rejects unbalanced templates. |
| B3 | Logic on display names | `meta.class == 'Fighter'` (arcaneWarrior, blessedWarrior, druidicWarrior, ASI 2/3), `meta.sub == 'Necromancer'` (findFamiliar) | Works only because `meta.class`/`meta.sub` hold the English YAML name (and `sub` after prefix-stripping regexes). Any rename or a localized name breaks them silently. | Reshape: use `meta.classId == 'fighter'`, `meta.subId == '...'`. |

## Found by the data compiler and the new engine (Phase 1–2)

| # | Pattern | Where | Effect today | Recommendation |
|---|---|---|---|---|
| D1 | Dangling references | 89 (`tools/data-compiler/known-issues.ts`): ~40 missing spells in subclass/domain lists (Modify Memory, Flame Strike, Wall of Force, Raise Dead…), `simpleWeaponProficiency` ×14, `level5–9SpellSlot`, `calligraphersTools`, `weaponProperties`, `telepathyLanguage`, `primordialLanguage` | Silently skipped: the feature is just missing | Owner: write the missing content, or remove the references |
| D2 | Typos in references | `tropicalLand.yml:8` `acidSpash`; `druid.yml:45` `SpeakWithAnimals` | Spell silently not granted | Fix (pending owner OK) |
| D3 | Duplicate Effect id | `oathOfGlory.yml:70,76` `auraOfAlacrity` | Second one shadows the first in id lookups | Rename or merge (pending owner OK) |
| D4 | Mechanic fails schema | `seer.yml:70` `temporalGlitch` | Renders, but outside the schema | Reshape during Phase 3d |
| D5 | Sample selects missing nodes | samples select `lunarBeast*` ids | Selection silently ignored | Regenerate or fix the samples |
| D6 | Mutual condition | `arcaneArcher` grants Arcana or Nature with `!skills.arcana.proficiency && !skills.nature.proficiency` on both | Each skill depends on the other; works by evaluation order (engine emits a `cycle` warning, matches legacy) | Reshape as a Slot choice, or a single Effect with one condition |

## Engine special cases the data forces

| # | Pattern | Count | Why it hurts | Recommendation |
|---|---|---|---|---|
| E1 | One id reused across node types in one folder (`rage` is an Activity, a Form and a Resource; `secondWind`, `actionSurge`, `layOnHands`, `bardicInspiration`, …) | 25 | "id" is not an identity: tree lookup, uniqueness pruning and HMR replacement all match by id and can hit the wrong node. It is also the mechanism that links an activity to its resource (`resource: rage`). | Compiler: identity is `(type, id)` everywhere in the engine; same-type duplicates are errors. No data change, and recipes are unaffected (they address Slots and Inputs only). |
| E2 | `resource:` is a mini-language: an id (`rage`), a cost (`1 focusPoints`), a slot (`level3SpellSlot`), or the magic word `limited` | 549 activities; `limited` ×11 | Parsed ad hoc by UI code. | Compiler: parse into `{ kind: 'resource', id, cost } \| { kind: 'spellSlot', level } \| { kind: 'limited' }`; unknown forms are errors. No data change. |
| E3 | Slot queries assembled by JavaScript: `artificer NOT cantrip $(local.maxLevel < 5 ? 'NOT level5Spell' : '') …` and armor/armament slots built from proficiency ternaries | 18 | Query text exists only at runtime, so it cannot be validated at build time, and option lists cannot be cached. | Reshape (optional): give queries typed parameters, e.g. `artificer NOT cantrip spellLevel<=$maxLevel`, with `spellLevel` derived by the compiler from the `levelNSpell` tags. Same 18 strings, still strings. Worth doing during Phase 2; not urgent. |
| E4 | Max spell level defined twice: per class in slot `variables.maxLevel`, and again in the engine as hard-coded class-name lists (`getMaxSpellLevel`) injected into every evaluation | 7 classes + engine | Two sources of truth; the engine copy keys off display names. | Reshape: one `attributes.maxSpellLevel` Attribute per caster class (additive), referenced by the slot variables; delete the engine lists. |
| E5 | `offHandAttack` condition scans the activity list: `$(activities.some(a => a.tags?.includes('light')))` | 1 | The only expression that reads a collection. It forces the engine to expose a half-built list to expressions, and the result depends on the order in which activities were appended. | Reshape: Light weapons set an Attribute flag (`attributes.wieldsLight`) via an Effect; the condition reads that. Lets the new engine drop `activities` from the expression context. |
| E6 | Engine matcher special-cases the token `weaponMastery` | 0 uses in data | Dead code. | Delete in Phase 2. |
| E7 | Effects that write `meta.*` (familiar type/environment) | 7 | `meta` is meant to be identity (name, level, class); here it doubles as game state. | Keep for now; move to `attributes.familiar*` only if touched anyway. |

## Text-shaped mechanics (i18n debt)

| # | Pattern | Count | Recommendation |
|---|---|---|---|
| T1 | Effects that set display text (`statblocks[...].name`, `activities[...].range/time`) | 18 | Keep the effects. Make sure the localizer translates values (e.g. a statblock renamed by an effect) through the mechanic/term tables, not by node id. Phase 3 item. |
| T2 | `text: $(summary)` / `$(description)` as a mechanic payload | 80 | Keep. It means "this activity has no structured effect"; Phase 3's describer emits a `narrative` clause instead of evaluating a template. |
| T3 | English prose with ternaries inside expressions (`'three' : 'two'`, Patient Defense, Deflect Attacks, Eldritch Blast) | 5 | Keep for English descriptions. Where the same text is a mechanic payload (Trickery Domain's Distract), the ES mechanic map already keys it by template. Low priority. |

## Legitimate patterns (keep)

- `overwrite` on References (68, almost all `resource:`): "grant spell X, usable via resource Y". A real authoring need; the compiler should whitelist which keys may be overwritten.
- Effects that replace whole mechanic subtrees (Martial Arts, Pact of the Blade, 11): genuine overrides, and the documented set-before-add order is sufficient.
- 20-entry `progression(...)` literals (49): readable; levels 9–20 are unused while the cap is 8.
- Per-stat input triplets (`allocated_*`, `origin_*`, `asi_*`): recipes address them, so they stay.
- Boolean Attributes as flags (`pactOfTheBlade`, `weaponMastery`, …): fine as a convention.

## Proposed sequencing

1. B1, B3 now: a few lines of data, no visible change except the Medium Armor Master fix.
2. E4, E5 alongside Phase 2: each lets the new engine drop a special case.
3. E1, E2: in the Phase 1 compiler (no data change).
4. B2, T1: Phase 3, together with the i18n renderer, gated on the visual baseline.
5. E3: optional, after Phase 2 is green.
