# Mechanic schema v2: schematizing the text fallbacks

Migration progress: all five clusters are done (1 narrative and stable text keys, 2 duration/action/cast, 3 rollModifier/damageReduction/restriction, 4 statModifier/damage timing/light/sense/defense, 5 triggers and choice prompts); see `tests/golden/divergences.md` and `schema-v2-en-changes.md`. Final coverage of the 555 free-text sites found by 3d-prep: 80 (14.4%) became `narrative` payloads, 98 (17.7%) became structured payloads, triggers or prompts, and 377 (67.9%) stay keyed text (Spanish from `locales/es/mechanic.json`, 358 texts + 108 labels, checked by `i18n:check`). Left as text on purpose: compound or conditional wording the shapes cannot say without losing meaning (for example faerieFire, lucky, heatMetal, bestowCurse, searingSmite, the block-level multi-target texts of bless and similar spells, most trigger sentences with positional or conditional detail). Regenerate the report with `npx tsx tools/codemods/mechanic-v2/index.ts`.

Status: done (clusters 1–5 merged; EN and ES changes approved by the owner after review); scheduled as Phase 3d (see `phase-3-i18n.md`). **English wording changes approved** for converting near-structured sites (canonical phrasing, splitting compound sentences into several payloads); each changed EN sentence is reviewed in the golden diff and recorded as `schema-v2: <cluster>` before being baked into the baseline.

## Inventory (at `d5d70d3`)

526 free-text sites inside `mechanic:` blocks, plus 80 activities whose whole mechanic is `text: $(summary)` / `$(description)`.

| Where | Sites | Typical content |
|---|---|---|
| payload `text` (`type: text`) | 184 | "take the Disengage action…", "the target's Speed is halved until the start of your next turn", "add 1d$(superiorityDie) to…" |
| mechanic-level `text` | 147 | 80× `$(summary)`; intros of choice blocks ("choose one of the following:", "When you finish a Long Rest, roll 1d6…"); whole-effect prose |
| typed payload with a `text` override | 85 | `action` (33, mostly multiattack/commands), `rollModifier` (25), `movement` (8)… — the type exists but cannot express the case, so text overrides rendering |
| aura `blocks.text` | 45 | noun phrase for aura contents ("weeds and vines") |
| `trigger.text` | 36 | "while Raging, when you hit…", "when you take the Search action" |
| `target.filter` | 29 | "ally", "willing creature", "Large or smaller creature" |
| upcast `label` | 22 | "longer Concentration (…)", "+2 affected ammo" |
| `end.text`, `saveFilter.text`, `target.text` | 7 | |

A regex classification of the 526 sites shows recurring 5e structures: durations ("until the start of your next turn", 52), advantage/disadvantage with a scope (39), taking or commanding actions (37), dice bonuses to rolls (24), light/senses/telepathy (23), speed changes (18), damage reduction/halving (17), delayed or recurring damage (17), resistances (14), choice/table intros (12), free casting (8), action-economy restrictions (8). Roughly 40% remains genuinely narrative (Command, Suggestion, Zone of Truth, metamagic specifics, Wild Shape rules…).

## Design

### Tier 1: structure (new or extended payload types)

Every payload gains an optional common **`duration`** using the existing `end:` vocabulary plus `{ for: { amount, unit } }` and `{ while: raging|concentrating|active }`.

| Type | New/extended fields | Replaces text like |
|---|---|---|
| `action` (extend) | `action: dash\|disengage\|dodge\|hide\|search\|help\|influence\|study\|utilize\|magic\|attack\|unarmedStrike\|opportunityAttack`, `options: [...]` (one of), `count`, `actor: you\|target\|ally\|companion` (companion id), `free: true` (no action cost) | "take the Dash, Disengage, or Hide action", "make two Rend attacks", "command your Steel Defender to take an action" |
| `cast` (new) | `spell: <id>`, `noSlot`, `noMaterial`, `castingTime` | "cast Misty Step", "cast Command as a Bonus Action without expending a spell slot" — spell names then localize by id |
| `rollModifier` (extend) | `mode: advantage\|disadvantage\|bonus\|penalty\|reroll\|floor`, `dice`/`value`, `rolls: [{ kind: attack\|save\|check\|initiative\|d20Test\|damage, ability?, skill? }]`, `who: bearer\|attackersAgainst`, `scope: next\|all` | "add 1d8 to a Dexterity (Stealth) check or Initiative roll", "attack rolls against you have Advantage until…" |
| `damageReduction` (extend) | `amount: dice \| 'half' \| 'all'`, `then: { setHp: 1 }` | "reduce the damage by 1d10+…", "halve the attack's damage", "drop to 1 Hit Point instead" |
| `damage` (extend) | `timing: { at: startOfTurn\|endOfTurn\|onHit, of: target\|you, recurring }`, `extra: true` | "takes 1d6 Fire damage at the start of each of its turns", "your attacks deal an extra 1d6 Force damage" |
| `statModifier` (extend) | `operation: multiply`, stats `speed\|flySpeed\|jump\|reach\|ac`, `duration` | "Speed is halved", "jump distance is doubled", "reach increases by 5 feet" |
| `restriction` (new) | `blocks: [reactions\|opportunityAttacks\|bonusAction\|actionOrBonusAction\|regainHitPoints\|benefitFromInvisible\|benefitFromCover\|lie\|verbalSpells]` | "can't take Reactions", "can't make Opportunity Attacks until…" |
| `light` (new) | `bright`, `dim` (feet) | "sheds Bright Light in a 10-foot radius and Dim Light for an additional 10 feet" |
| `sense` (new) | `kind: telepathy\|knowLocation\|perceiveThrough`, `range`, `count` | "speak telepathically with up to N creatures", "you know the target's location" |
| `defense` (existing) | add `duration`, `except` | "Resistance to every damage type except Force, …" |
| trigger (extend) | events `takeAction(action)`, `hitWithAttack{ filter }`, `takeDamage`, `restoreHitPoints`, `longRestEnd`, `failSave`; modifiers `while: raging`, `frequency: oncePerTurn` | most of the 36 `trigger.text` |
| choice (extend) | `prompt: chooseOne\|rollTable{ dice }\|transformation`, plus the existing trigger | the 11 choice intros |

### Tier 2: narrative text that stays text, translated robustly

- `text: $(summary)` / `$(description)` becomes `{ type: narrative, source: summary }` (the `description` source was removed when Activity descriptions were dropped). The renderer uses the activity's already-localized summary, so Spanish gets the translated summary for free (80 activities).
- Every remaining free text gets a stable key derived by the compiler (`<topNodeId>/<activityId>:<json path>`, always prefixed, so a key never changes when another file adds the same activity id); `locales/<lang>/mechanic.json` is keyed by that id and stores a hash of the English source, so an edited English text marks its translation stale instead of silently missing. This replaces the English-text-keyed map and the regex fallback (`cleanEnglishPhrasesEs`). Aura content labels, target filters and upcast labels use the same mechanism.
- `npm run i18n:check` fails on missing or stale translations.

## Rules for the migration

1. English output stays byte-identical except where a site is converted under the approved wording change: those EN diffs are listed per cluster (old sentence → new sentence) for review. Meaning must not change; only phrasing and sentence boundaries.
2. Spanish output is expected to change where it previously came from regex translation; those diffs are reviewed per cluster and recorded in `tests/golden/allowed-diffs.json` with reason `schema-v2: <cluster>`.
3. Migrate cluster by cluster with a codemod under `tools/codemods/` that proposes structured replacements for matching text; anything the codemod cannot match exactly stays text (Tier 2). No hand-waving: if a sentence has a clause the structure cannot express, it stays text.
4. Schema (`data/schema/activityMechanic.schema.json`), describer IR, both renderers and the data change in the same commit per cluster.

## Sequencing

Phase **3d**, after 3a (describer + renderers) is merged, since the new types are implemented once in the describer instead of twice in the legacy formatters. Order: (1) Tier 2 keying and `narrative` (largest translation win, no EN risk), (2) `duration` + `action` + `cast`, (3) `rollModifier` + `damageReduction` + `restriction`, (4) damage timing, speed, light, senses, (5) triggers and choice prompts. Measured by 3d-prep (`docs/v2/mechanic-schema-v2-report.md`): of 555 sites, 80 summary payloads become `narrative` and 80 more convert exactly to structure (29% in all; the earlier ~60% estimate was wrong). About 140 more look structured but are compound or worded irregularly; converting them requires changing English wording (canonical phrasing, splitting compound sentences into several payloads), which needs owner approval. The remaining ~255 are genuinely narrative. Translation completeness does not depend on that number: every residual text is keyed and checked.

## Schema decisions (3d-prep)

Implemented in `data/schema/primitives.schema.json` (payload and trigger definitions live there) and `data/schema/activityMechanic.schema.json` (`prompt` on multi-block mechanics). Everything is optional or a new `Payload` branch; `npm run data:check` is unchanged (0 errors, 94 warnings). Unit tests: `tests/unit/data-compiler/schema-v2.test.ts`. Dry-run codemod and its report: `tools/codemods/mechanic-v2/`, `docs/v2/mechanic-schema-v2-report.md`.

1. **`duration` (DurationSpec)** is on every payload type except `choice`. Strings reuse the `EndSpec` enum and add `start_of_your_next_turn`, `start_of_its_next_turn`, `end_of_current_turn` (the formatter already knew the first; the data uses all three). Objects: `{ for: { amount, unit: turn|round|minute|hour|day } }` and `{ while: raging|concentrating|active }`. Payloads that already have `end` (condition, statModifier, defense, rollModifier) keep it for legacy data; new data uses `duration`, and the migration moves `end` to `duration` per cluster. Only "this turn" / "the current turn" wording differs in the data; the schema has one value (`end_of_current_turn`), the text "until the end of this turn" stays narrative until normalized.
2. **`action`**: `action` (ActionName enum), `options` (one of, min 2), `count`, `actor`, `free`, plus two additions the data needs: `all` ("take both the Disengage and Dodge actions") and `attackName` ("make two Rend attacks"; a display name, to become an id once statblock attacks are referenced by id). `actor` is a free string: `you` (default), `target`, `ally`, or a companion id. The legacy `actionType` stays.
3. **`cast`** (new payload): `spell` is a spell id, `noSlot`, `noMaterial`, `castingTime` (`action|bonus_action|free_action|reaction`, the `RepeatSpec` vocabulary). `while: active` is expressed with `duration`. "Cast one of the following spells ..." (a list) is not covered; it stays narrative.
4. **`rollModifier`**: new `mode` (`advantage|disadvantage|bonus|penalty|reroll|floor`; legacy `modifierType` `add`/`subtract` map to `bonus`/`penalty`), `value`, `rolls: [{ kind, ability?, skill? }]` (ability and skill may be arrays: "Charisma (Intimidation, Performance, or Persuasion) check"), `who`, `scope`. The design's `who: attackersAgainst` covers "attack rolls against you have Advantage". The data also has "has Disadvantage on attack rolls against targets other than you", which `who` cannot express, so a new field `attackTarget: you|othersThanYou` was added. It is not called `against` because the legacy `against: target|self` already exists on this payload.
5. **`damageReduction`**: `amount` (dice, number, `half`; `all` is reserved, no data sentence needs it), `then: { setHp }` ("drop to 1 Hit Point instead" has no amount, so `amount` is optional), plus `source: taken|triggering|incomingAttack|fall` and `cancelsCriticalHit`. `source` exists because the data has four distinct sentence forms for the same reduction ("reduce the damage taken by", "reduce the damage by", "reduce incoming attack damage by", "reduce any fall damage you take by"); the describer needs to know which one it is.
6. **`damage`**: `timing: { at: startOfTurn|endOfTurn|onHit, of: target|you, recurring, next, oncePerTurn }` and `extra`. `next` ("at the end of its next turn") and `oncePerTurn` ("once per turn, deal an extra ...") are additions: without them "next turn" and "each of its turns" cannot be told apart.
7. **`statModifier`**: `operation: multiply` already existed; `stat` stays a free string, documented to include `speed|flySpeed|jump|reach|ac`. For multiply, `value` is the factor (0.5 halves, 2 doubles). `duration` added.
8. **`restriction`** (new): `blocks` list as designed (non-empty enum), `duration`.
9. **`light`** (new): `bright` is the Bright Light radius; `dim` is the Dim Light distance *beyond* the bright radius, or the whole radius when `bright` is absent (matches "Bright Light in a 10-foot radius and Dim Light for an additional 10 feet" and "Dim Light in a 5-foot radius").
10. **`sense`** (new): `kind: telepathy|knowLocation|perceiveThrough`, `range`, `count`.
11. **`defense`**: `duration`, `except` (array of damage types, used with `damageTypes: all`; `damageTypes` still accepts a string or array, so `all` is a string value, not an enum, in the schema).
12. **Triggers**: the design wrote camelCase events (`takeAction`, `hitWithAttack`, ...), but the existing `TriggerEventEnum` is snake_case with `hit_with_attack`, `take_damage` and `fail_save` already present. New events follow the existing convention: `take_action` (with `actionFilter: { action }`), `restore_hit_points`, `finish_long_rest` (the enum already has `long_rest`, which has no phrase and is ambiguous between start and end). Modifiers: `while: raging`, `frequency: oncePerTurn`. A `subject: you|creature` field was added ("when a creature takes damage"). "Hit a creature with a weapon or Unarmed Strike" is `attackFilter: { type: weaponOrUnarmed }` (`AttackSpec.type` is a free string).
13. **Choice `prompt`**: `chooseOne`, `transformation`, or `{ rollTable: { dice } }`, on multi-block mechanics (`mode: choice`) and on `choice` payloads.
14. **`narrative`** (new payload): `{ type: narrative, source: summary }`. The 80 whole-mechanic `text: $(summary)`/`$(description)` blocks become `payloads: [{ type: narrative, source }]` and drop `text` (the codemod proposes exactly that, only for `automatic`/`text` blocks without existing payloads).
15. **Proposal granularity**: proposals replace one payload (or trigger, or patch one block). Clauses of one sentence joined by ", and" / ";" are not split.

### Findings from the dry run (see `mechanic-schema-v2-report.md`)

- The walker finds 555 free-text sites (the inventory counted 526; the walker also covers choice options, `healing.text`, nested `success.payloads`, and counts statblock entries and children the same way).
- Of those, 160 get an exact structured proposal: 80 are the `narrative` conversion; the other 80 (17% of the remaining 475) are structure. The design's "roughly 60% becomes structure" is not reachable by exact conversion. The reasons are in the report: most sentences are compound ("..., and ...", ";"), vary in surface form ("cannot"/"can't", "the target"/"target", capitalized first letter, "its"/"your"), or carry a clause with no schema field.
- Reaching the target needs an owner-approved normalization pass of the English (and ES, which is independent) so sentences collapse onto the canonical phrases, plus clause splitting (one sentence to several payloads) in the migration. Both change how today's strings look and are not done by the codemod.
- Activity ids repeat across files (every summon statblock has its own `multiattack`, 27 files). The stable key `<activityId>:<path>` is therefore not unique; the codemod prefixes the top-level node id (`<topId>/<activityId>:<path>`) exactly when the activity id occurs in more than one file. With this rule all 555 keys are unique.
- Payloads are strict: the legacy untyped `DamageEntry` branch was removed and every payload type declares `required` fields (plus `anyOf` where one of several is needed), so typos and `{ type: sense }`-style stubs fail `data:check`.
