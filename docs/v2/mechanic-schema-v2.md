# Mechanic schema v2: schematizing the text fallbacks

Status: approved by the owner; scheduled as Phase 3d (see `phase-3-i18n.md`).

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

- `text: $(summary)` / `$(description)` becomes `{ type: narrative, source: summary|description }`. The renderer uses the activity's already-localized summary, so Spanish gets the translated summary for free (80 activities).
- Every remaining free text gets a stable key derived by the compiler (`<activityId>:<json path>`); `locales/<lang>/mechanic.json` is keyed by that id and stores a hash of the English source, so an edited English text marks its translation stale instead of silently missing. This replaces the English-text-keyed map and the regex fallback (`cleanEnglishPhrasesEs`). Aura content labels, target filters and upcast labels use the same mechanism.
- `npm run i18n:check` fails on missing or stale translations.

## Rules for the migration

1. English output must stay byte-identical: the EN fields of the formatter golden corpus are the guard. The EN renderer is written to reproduce the existing sentences from the structure.
2. Spanish output is expected to change where it previously came from regex translation; those diffs are reviewed per cluster and recorded in `tests/golden/allowed-diffs.json` with reason `schema-v2: <cluster>`.
3. Migrate cluster by cluster with a codemod under `tools/codemods/` that proposes structured replacements for matching text; anything the codemod cannot match exactly stays text (Tier 2). No hand-waving: if a sentence has a clause the structure cannot express, it stays text.
4. Schema (`data/schema/activityMechanic.schema.json`), describer IR, both renderers and the data change in the same commit per cluster.

## Sequencing

Phase **3d**, after 3a (describer + renderers) is merged, since the new types are implemented once in the describer instead of twice in the legacy formatters. Order: (1) Tier 2 keying and `narrative` (largest translation win, no EN risk), (2) `duration` + `action` + `cast`, (3) `rollModifier` + `damageReduction` + `restriction`, (4) damage timing, speed, light, senses, (5) triggers and choice prompts. Expected end state: roughly 60% of today's free text becomes structure; the rest is keyed narrative with complete, checked translations.
