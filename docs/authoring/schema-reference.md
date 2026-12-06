# Schema reference: data nodes, expressions, queries

Part of the [authoring docs](README.md). This file describes the node tree
and everything that lives outside an activity's `mechanic` block. The
`mechanic` block has its own file: [mechanic-reference.md](mechanic-reference.md).
Worked recipes for turning rules text into these nodes are in
[patterns.md](patterns.md).

Everything below was checked against the compiler (`tools/data-compiler/`),
the engine (`src/engine/`) and real files under `data/`. Where the code and
the data disagree, the disagreement is listed in
[open-questions.md](open-questions.md) instead of being resolved here.

Settled rules: there is no card view; an Activity's text is its `summary`
(narrative) or its `mechanic` block, and `description` is not used on
Activities (`data:check` rejects it). Pending changes owned by other work:
statblock `cr`/`challenge` is being dropped while `languages` and
`vulnerabilities` get rendered. The level cap is 8 (no content above level
8; every `progression(...)` list has 8 entries).

## 1. Files and identity

- One top-level node per YAML file under `data/`. The folder layout is for
  humans; the engine only sees ids and tags. `data/schema/` is skipped by
  the loader.
- If a node has no `id`, the filename (without `.yml`) is used
  (`druid.yml` works even though its first key is the typo `zid`; see
  open questions).
- YAML merge keys (`<<: *anchor`) are enabled.
- A node's identity is the pair `(type, id)`. The same id may appear under
  different types and this is intentional. The Barbarian has `rage` as an
  Activity, a Form and a Resource (`data/classes/barbarian.yml`), and an
  Activity points at its Resource with `resource: rage`.
- Duplicate `(type, id)` inside one file is the error `duplicate-node`.
  Two files whose top-level ids collide is `duplicate-top-level-id`.
- Ids are camelCase and globally unique per type. An id with no explicit
  `id` and a `name` gets the camelCase of the name; nameless children get
  `child_<index>`. Prefer an explicit `id` on anything that is referenced,
  targeted by an Effect, or translated.
- Translations are keyed by id alone, not by `(type, id)`. A shared id
  therefore shares one translation entry (see [checklist.md](checklist.md)).

## 2. Node types

`KNOWN_TYPES` in `tools/data-compiler/types.ts`: Folder, Reference, Slot,
Input, Stat, Attribute, Skill, Save, Resource, Activity, Effect, Statblock,
Trait, Form, Meta, Extra. A node with no `type` is a `missing-type`
warning. Counts over all nested nodes in the current data: Activity 549,
Effect 531, Reference 402, Folder 300, Slot 179, Attribute 79, Statblock 65,
Resource 56, Trait 42, Input 26, Skill 18, Stat 6, Save 6, Form 1. `Meta`
and `Extra` are accepted by the compiler but unused.

Fields common to every node: `id`, `type`, `name`, `summary`,
`description`, `tags` (array), `condition`, `minLevel`, `variables`,
`overwrite`, `children`, `form`. Not every type reads every one; the table
says which matter.

### 2.1 Folder

Grouping node. Skipped by `collectProps` (it contributes nothing itself) but
its children are visited, inheriting its `condition` and `tags` for query
purposes. The folder's own `tags` are what library queries match, so the
class folder carries `class`, a subclass folder carries `<class>Subclass`,
a fighting style carries `fightingStyle`.

```yaml
# data/classes/subclasses/fighter/battleMaster.yml
id: battleMaster
name: Battle Master
tags:
  - fighterSubclass
type: Folder
children: [...]
```

`hidden: true` appears on the ability-caster folders but no code reads it
(open question).

### 2.2 Reference

Pulls other nodes in by id. The id list is read from `reference`, `target`
or `value` (all three spellings occur; `target` is the common one in new
files, `value` in the older class files). A string or an array.

| Field | Meaning |
| --- | --- |
| `target` / `reference` / `value` | node id(s) to include. A string containing `$(` is not validated at compile time. |
| `condition` | merged with the referenced node's own condition as `$(a && b)`, unless `ignoreCondition` |
| `overwrite` | object merged onto the referenced node (see section 2.14) |
| `form` | puts the effects of the referenced nodes into the named Form |

```yaml
# data/species/elf/drow.yml
- type: Reference
  target: faerieFire
  minLevel: 3
  overwrite:
    resource: limited
```

A Reference to an unknown id is `unknown-reference` (error).
`tools/data-compiler/known-issues.ts` can downgrade listed ids to warnings;
the list is empty now.

### 2.3 Slot

A choice the player makes. The chosen node is expanded in place of the Slot.

| Field | Default | Meaning |
| --- | --- | --- |
| `target` | required | tag/id query (section 5). A string, or an array which is joined with OR. May contain `$(...)`, evaluated with the Slot's `variables`. |
| `quantity` | 1 | number of picks. A value above 1 multiplies the Slot into `"<name> #n"` copies. May be an expression. |
| `name` | none | label in the builder |
| `condition` | none | the Slot exists only when true |
| `variables` | none | scope for dynamic `target` and for the chosen content (e.g. `maxLevel`) |
| `overwrite` | none | applied to whatever the Slot is filled with (e.g. `resource: limited`) |
| `repeatable` | false | the same option may be taken more than once / also elsewhere |
| `tags` | none | extra query; options must match it as well |

```yaml
# data/classes/subclasses/fighter/battleMaster.yml
- id: maneuvers
  name: Maneuvers
  type: Slot
  target: classOption OR maneuver
  quantity: $(progression(0, 0, 3, 3, 3, 3, 5, 5))
```

Rules:

- Every Slot `id` must be registered in `SLOT_STEPS` in
  `src/features/builder/steps.ts` or `tests/unit/features/builder/steps.test.ts`
  fails. This is a code edit; it is not covered by the docs-only rule but a
  port must do it. See [checklist.md](checklist.md).
- A quantity of 0 produces no picks (a Slot that only starts at level 3
  can use `progression(0, 0, 3, ...)` or a `condition`).
- Options are the library nodes matching `target`. An option whose own
  `condition` or `prerequisiteCondition` fails is dropped or disabled. An
  option already active elsewhere is excluded unless `repeatable`.
- The saved recipe stores only `{path, propertyId}` per Slot. Removing an
  option from the data invalidates saved recipes that chose it; the engine
  prunes them (`validateSelections`).
- **Slot paths and the chosen node's type.** A recipe `path` is the chain of
  ids from the root to the Slot (plus `slotIndex` for `quantity > 1`). What a
  Slot is filled with decides whether the chosen node appears in the paths
  below it (`src/engine/build/expand.ts`, `fillSlot`): a **Folder** is
  expanded in the Slot's place, so its own id is elided and its children sit
  directly under the Slot (a Slot declared inside a chosen Folder has the path
  `outerSlot/innerSlot`, not `outerSlot/folderId/innerSlot`); any **other
  type** (Activity, Effect, Trait, Statblock, ...) is itself the one child, so
  anything nested under it carries its id. A **Reference** is flattened into
  its parent and never has a step. So turning an option from a plain node into
  a Folder (or back) changes the paths of the Slots under it and orphans saved
  picks for them; keep the type of a published option stable.

### 2.4 Input

A free value from the player (name, level, ability allocation, image).

| Field | Meaning |
| --- | --- |
| `subtype` | `text`, `number` or `image`. The builder UI reads this. |
| `default`, `min`, `max` | number inputs |
| `name` | label |

The value is exposed as `meta.<lowercased id>` (and also under the raw id).
Every Input id must be registered in `INPUT_STEPS` in
`src/features/builder/steps.ts`.

`inputType` and `label` are accepted but no code reads them (subclass
files use them; open question). Use `subtype` and `name`.

```yaml
# data/classes/subclasses/ranger/beastMaster.yml (inert inputType/label)
- id: beastCompanionName
  type: Input
  name: Beast Companion Name
  inputType: text
  label: Beast Companion Name
```

The value is read as `meta.beastcompanionname` (see pattern P69 in
[patterns.md](patterns.md)).

### 2.5 Stat, Skill, Save

Scalar cells defined once in `data/base.yml`.

```yaml
# data/base.yml
- id: str
  type: Stat
  score: $(8 + meta.allocated_str + meta.origin_str + meta.asi_str)
  mod: $(Math.floor((stats.str.score - 10) / 2))
  name: STR
- id: acrobatics
  name: Acrobatics
  type: Skill
  stat: dex
  proficiency: 0
```

A Skill has `stat`, `proficiency` (0, 0.5, 1 or 2 for none, half, proficient,
expertise); a Save is analogous. `bonus` is **derived by the engine** when
the node does not state one: `floor(stats.<stat>.mod + attributes.prof *
proficiency)`, written once in `src/engine/dnd5e/checks.ts`. An Effect that
changes `proficiency` or `stat` therefore moves the bonus, and `add` on
`.bonus` composes on top. A node that does state `bonus:` keeps it. A Skill
or Save without `stat` is a `data:check` error (`check-no-stat`).
Authors do not add Stats, Skills or Saves; they add Effects that change
`skills.<id>.proficiency`, `.bonus`, `.min`, `.adv` and so on. The
proficiency and expertise nodes live in `data/core/skills/*`
(`skillProficiencies`, `skillExpertise`, `skillHalfProficiencies`,
`skillAdvantages`, `skillDisadvantages`) and `data/core/saves/*`. Reuse
them by id (`athleticsProficiency`, `arcanaExpertise`, `strSave`).

### 2.6 Attribute

A named computed value. Located at `attributes.<id>`.

| Field | Meaning |
| --- | --- |
| `value` | any scalar, boolean, object or expression |
| `condition` | conditional presence |

Used for: numbers that scale with level (`sneakAttackDice`, `rageDamage`),
dice sizes (`superiorityDie`), DCs (`superioritySave`), flags
(`weaponMastery: true`, `wieldsLight`), and the base scaffolding in
`data/base.yml` (`hitDie`, `hp`, `ac`, `prof`, `proficiencies`, `movement`,
`senses`, `spellcasting`, `melee`, `ranged`, `finesse`, `thrown`).

```yaml
# data/classes/rogue.yml
- id: sneakAttackDice
  type: Attribute
  value: $(progression(1, 1, 2, 2, 3, 3, 4, 4))
```

Worn-armor flags (`data/base.yml`, both `false` by default): `armorWorn` is set
to `true` by every armor Folder in `data/equipment/armor/` (not by Unarmored or
the shield); `heavyArmorWorn` is set to `true` only by the Heavy armors (Chain
Mail, Ring Mail, Splint, Plate). Gate a feature on them with a `condition`:
Unarmored Defense uses `!attributes.armorWorn`, Barbarian Fast Movement uses
`minLevel: 5` plus `condition: $(!attributes.heavyArmorWorn)`. A new armor Folder must add the
matching Effects (`id: armorWornFlag`, and `id: heavyArmorWornFlag` for Heavy).

Attributes the sheet and builder read by name (all data-defined):

- `unarmoredAbilities`: the abilities added to the unarmored AC formula,
  shown by the builder AC chip (`base.yml` default `[dex]`; Barbarian
  `[dex, con]`, Monk `[dex, wis]`, Dance, Draconic and Genies `[dex, cha]`, Seer `[dex, int]`). A class
  with a different unarmored formula sets it alongside its `ac` Effect.
- `pactSlotLevel`: the level of Pact Magic slots (Warlock:
  `$(Math.min(5, Math.ceil(meta.level / 2)))`). Present only for classes
  with pact slots; upcasting and the sheet read it instead of parsing the
  slot id.

An Attribute is the only way to make a value that other expressions can
read as `attributes.<id>`. Naming is global: two classes defining the same
attribute id clash at build time only if both are active, so class-specific
ids (`sneakAttackDice`) are used rather than generic ones.

### 2.7 Resource

A pool of uses.

| Field | Meaning |
| --- | --- |
| `quantity` | max uses (expression) |
| `sr` | short rest recovery: absent or 0 = long rest only, `all` = everything on a short rest, N = N uses per short rest. **An expression is accepted** (`sr: $(progression(0, 1, 1, 2, 2, 2, 3, 3))`): it is evaluated like `quantity`, and the result is read as above |
| `restore` | carried through, not rendered |
| `icon` | cosmetic; real icons come from `src/features/sheet/termIcons.ts` keyed by resource id |
| `hitDie` | `true` marks the Hit Dice pool, so the sheet appends the die size (`hitDice` in `base.yml`) |
| `condition` | resource exists only when true |

```yaml
# data/classes/fighter.yml
- id: actionSurge
  type: Resource
  minLevel: 2
  name: Action Surge
  quantity: $(progression(0, 1, 1, 1, 1, 1, 1, 1))
  sr: all
```

Resources with the same id merge by name. A non-zero `sr` also adds a
structured restore line to the Short Rest activity. The UI label is "LR"
for `sr` absent/0, "SR" for `all`, and "SR: N" for a number.

Spell slots are Resources too: `level1SpellSlot` ... `level9SpellSlot` in
`data/core/spellSlots/`, plus the Warlock's `pactMagicSpellSlot`
(`sr: all`).

### 2.8 Activity

The unit of "something you can do" (the BG3 "spell", the 4e "power"). The
reasoning is in [README.md](README.md). Fields:

| Field | Default | Meaning |
| --- | --- | --- |
| `id`, `name` | | identity and title |
| `time` | `free action` | `action`, `bonus action`, `free action`, `reaction`, or a duration string (`1 minute`, `10 minutes`, `1 hour`, `8 hours`). The sheet groups by the lowercased value: core, action, bonus action, reaction, free action, other. In use: action 286, bonus action 100, free action 97, reaction 39. |
| `range` | `self` | free text: `self`, `touch`, `60 feet`, `Self (15-foot cone)`. Referenced from a mechanic as `$(range)`. |
| `duration` | `instantaneous` | free text. `concentration, up to 1 hour` (or `Concentration, ...`) is parsed with a regex and rendered as "Concentration: Up to 1 hour". `instantaneous` is hidden. Casing varies in the data. |
| `resource` | none | the resource mini-language (section 2.8.1) |
| `mechanic` | none | see [mechanic-reference.md](mechanic-reference.md) |
| `summary` | none | one line. The narrative text a `{type: narrative, source: summary}` payload prints, the body of an Activity with no mechanic (first line) and the builder option-list text. Translated in `locales/es/data.json`. |
| `description` | none | **not allowed on Activities** (`data:check` error `activity-description`). Say it in `summary` (narrative) or in the `mechanic` block. |
| `spellLevel` | none | **required on every spell** (0 for cantrips, 1 to 9). Spells are exactly the Activities that carry it. Slot targets cap on it (`NOT spellLevel>$(local.maxLevel)`). `data:check`: `spell-level-missing`, `bad-spell-level`, `spell-level-mismatch` (against the `cantrip`/`levelNSpell` tag and the `levelNSpellSlot` resource) |
| `coreAction` | none | `true` on the universal actions (Dash, Disengage, Hide, Dodge, Help, Ready, Study, Search, Influence): the play screen groups them as core actions |
| `collects` | none | `sr` on the Short Rest Activity: the engine appends the structured restore lines for every Resource with an `sr` value to its `extra` |
| `tags` | none | free vocabulary plus a few engine tags (section 6) |
| `condition`, `minLevel` | none | level gate etc. |
| `extra` | none | list of `{name, description}` shown under the body (for example "Using a Higher-Level Spell Slot") |
| `children` | none | nested nodes, normally Effects that apply only while the Activity is present (weapons put `wieldsLight` here) |
| `subtype` | none | 2 uses (e.g. `Fighting Style Feature`); cosmetic |
| `target` | none | 3 uses; unread |

Not used anywhere: `uses`, and the tags `innateLR`, `innateSR`,
`limitedLR`, `limitedSR`.

The engine drops duplicate Activity ids from the character (except ids
containing `weaponAttack`). There is no id blocklist any more
(`IGNORED_ACTIVITY_IDS` was removed): every Activity you write appears on
the sheet.

Defaults applied at build time: `time` free action, `range` self,
`duration` instantaneous, `resource` empty.

#### 2.8.1 The `resource:` mini-language

Parsed by `tools/data-compiler/resources.ts`:

| Value | Meaning |
| --- | --- |
| empty / `null` | no cost (at will). With `overwrite: {resource: null}` a Reference or Slot makes a spell at-will |
| `rage` | spends one use of Resource `rage` |
| `2 sorceryPoints` | spends 2 of Resource `sorceryPoints` |
| `level2SpellSlot` | a spell slot of that level; upcasting uses higher slots |
| `limited` | one use per long rest, no named Resource (innate casting) |
| `[a, b]` | list of **OR-alternatives**: the player pays with one of them. The **first entry drives upcasting**: when it is a spell slot (`level2SpellSlot`) its level is the base level, so put the slot first (`[level2SpellSlot, sorceryPoints]`); the others are just other ways to pay and never set the base level |

An unknown resource id is the warning `unknown-resource`.

### 2.9 Effect

Changes some other value or node.

| Field | Meaning |
| --- | --- |
| `target` | a selector (section 4): `attributes.ac`, `skills.nature.bonus`, `activities[id=rage].mechanic.payloads` |
| `operation` | `set`, `softSet`, `add`, `push`, `replace`, `remove`, `delete`. Anything else is `bad-operation`. In use: set 237, push 188, add 106. |
| `value` | the value (expression allowed) |
| `condition`, `form` | as usual |

Semantics (from `src/engine/build/effects.ts`):

- `set`: later wins; setting an object onto an object merges keys; `null`
  deletes the key.
- `softSet`: sets only if currently unset.
- `add`: numeric add. A string such as `"30 feet"` is parsed and added
  numerically.
- `push`: append to an array, deduped by normalized content. A pushed
  payload onto a mechanic is the main way to extend an Activity.
- `replace`: needs a `["substring"]` suffix on the target.
- `remove`/`delete`: unused in data.

Ordering: scalar cells are computed in three groups
(Input and Stat; then Attribute, Skill, Save and set/softSet Effects with
core targets; then other core Effects), each in tree order. A later `set`
wins, and tree order is: base, species, background, class, subclass, then
slot choices in place. Effects whose target is a bracket query or a
collection (`activities[...]`, `statblocks[...]`, `traits[...]`) apply
late, after content nodes exist, with set-like operations first.

Caveat: because `set` is order-dependent, a class `set` on `attributes.ac`
(Barbarian and Monk Unarmored Defense) overrides worn armor. See
open-questions.

### 2.10 Statblock

A creature (companion, summon, wild shape form). Lives under
`data/statblocks/`. Fields: `id`, `name`, `category` (`summon`,
`companion`, `wildShape`), `classification`, `size`, `ac`, `hp`,
`movement`, `stats`, `saveBonus` (per-ability save bonus expressions, used by `data/statblocks/wildShape/lunar/*.yml`), `repeatable`, `senses`, `immunities`, `resistances`, `languages`,
`vulnerabilities`, `traits[]`, `actions[]`, `bonusActions[]`,
`reactions[]`, `tags`. `cr`/`challenge` are present in data but being
removed. Entries in `actions`/`bonusActions`/`reactions` need `id` and
`name` plus either a `mechanic` or a `description`; allowed extras are
`tags`, `recharge`, `limit`, `range` (`data/schema/statblockEntry.schema.json`).
Expressions inside a statblock evaluate against the character
(`$(5 + 5 * meta.level)`, `$(12 + stats.int.mod)`).

Two fields drive the sheet and formatter, read by name and never by id or
tag:

- `group: companions | wildshapes` puts the creature in that play-screen
  group; no `group` means a summon. A `data:check` error `bad-statblock-group`
  rejects other values.
- `subject:` is the word the formatter uses for the creature in its
  sentences (`beast`, `steed`, `familiar`, ...; default `creature`).
  `bad-statblock-subject` rejects a non-string.

Wild shape forms carry `saveBonus: {str: 0, dex: 0, con: 0}` (per-ability
extra bonus added to the character's save). Features modify it with an
Effect, for example the Moon Druid's
`target: statblocks[group=wildshapes].saveBonus.con`, `add: $(stats.wis.mod)`,
`minLevel: 6`. A form must state the key (even as 0) for an Effect to add
to it. Use `stats.<x>.mod` rather than recomputing `(score - 10) / 2`.

```yaml
# data/statblocks/companions/steelDefender.yml
type: Statblock
id: steelDefender
category: companion
ac: "$(12 + stats.int.mod)"
hp: "$(5 + 5 * meta.level)"
actions:
  - id: forceEmpoweredRend
    name: Force-Empowered Rend
    mechanic: { pattern: attack, ... }
```

### 2.11 Trait

A named passive feature with prose only (nothing to compute).

```yaml
# data/classes/rogue.yml
- id: evasion
  type: Trait
  name: Evasion
  description: When you're subjected to an effect that allows you to make a Dexterity saving throw...
  minLevel: 7
```

Traits appear in the sheet's feature list. A Trait can carry `extra` lines
that an Effect pushes (`traits[id=extraAttack].extra`). Use a Trait when the
rule has no number the engine could use and no moment it triggers; use an
Activity when it has a trigger, cost or rollable effect (see
[patterns.md](patterns.md), P83-P85).

### 2.12 Form

A named toggle for a transformation (Rage, Titan Form). Effects and
References tagged `form: <id>` apply to `character.transformations` instead
of the base sheet. Supported effect targets inside a Form:
`saves.<id>.<f>`, `skills.<id>.<f>`, `attributes.resistances`,
`attributes.immunities`, `attributes.melee.bonus`. Anything else gives the
warning `form-target-unsupported`. Only one Form exists today (`rage`).
`titanForm.yml` and `wildShape.yml` lack `type` (a `missing-type`
warning).

### 2.13 `condition`

A boolean expression `$(...)`. Evaluated against the character after the
cells are computed. Conditions are inherited: `collectProps` keeps a list
where ancestors' conditions come first, so

- features of a subclass folder that start at the subclass level (3) need
  no condition at all (the Slot that picks the subclass is gated);
- only features that arrive at a later level need a level gate, written
  `minLevel: N` (below).

`minLevel: N` (any node, a positive integer) is the declarative level gate:
the node exists from character level N. The library folds it into the
condition `$(meta.level >= N)` (joined with an own `condition` as
`$(meta.level >= N && (<condition>))`), so it behaves exactly like that
condition everywhere (`visible`, slot options, inherited by children).
`data:check` rejects a non-integer or zero value (`bad-min-level`). Write
`minLevel` for a pure level gate and keep `condition` for any other
predicate (a compound such as `meta.level >= 3 && !attributes.armorWorn`
stays a `condition`).

A Reference's `condition` merges with the referenced node's own condition.
`prerequisite` (text) and `prerequisiteCondition` (expression) on an option
disable it in the Slot picker while showing it.

Common predicates in data: `meta.level >= N`, `meta.subId == '...'`,
`meta.classId`, `attributes.<flag>`, `stats.<s>.mod >= N`.

### 2.14 `variables` and `overwrite`

- `variables:` on any node is evaluated first and put in `local`
  (`$(local.maxLevel)`). Spell Slots use it to cap spell levels
  (`maxLevel: $(attributes.maxSpellLevel)`).
- `overwrite:` merges onto the node. On a Reference or Slot it applies to
  the referenced or filled content; keys under `variables` go to that
  content's scope. It is how one definition is reused with a different
  quantity or cost: the spell-slot Resources are pulled into
  `fullCaster`/`halfCaster` with `overwrite: {quantity: ...}`.

```yaml
# data/core/spellcasting/halfCaster.yml
- type: Reference
  reference: level1SpellSlot
  overwrite:
    quantity: $(progression(0, 2, 3, 3, 4, 4, 4, 4))
```

## 3. Expression language

An expression is `$( ... )` inside a string. Contents are JavaScript
compiled with `new Function` over the parameters `stats`, `attributes`,
`meta`, `skills`, `saves`, `progression`, `local`, `formatBonus`,
`formatObject`, `capitalize`, `formatDice`, `mechanic`. Only these names
are in scope.

| Item | Meaning |
| --- | --- |
| `meta.level` | character level (Input `level`, 1 to 8) |
| `meta.subId`, `meta.classId`, `meta.speciesId`, `meta.backgroundId` | ids of the picked class, subclass etc. (plus the display-name variants `meta.class`, `meta.sub`, `meta.species`, `meta.background`) |
| `meta.<inputid lowercased>` | Input values |
| `stats.str.mod`, `.score` | ability |
| `attributes.prof` | proficiency bonus `floor(1 + (level + 3) / 4)` |
| `attributes.<id>` | any Attribute |
| `skills.<id>.bonus`, `saves.<id>.bonus` | |
| `progression(a, b, ...)` | `list[min(level-1, len-1)] \|\| 0`. Always give 8 values. A 0 gives 0. |
| `local.<name>` | node `variables` |
| `formatBonus(n)` | `+3` / `-1` |
| `formatDice({count,sides,bonus})` or a string | `2d6+3` |
| `formatObject`, `capitalize` | description helpers |
| `mechanic` | the node's own mechanic (used by weapon descriptions) |
| `name`, `range` | the node's own fields, usable inside the same node (`$(range)`, `$(name)`) |

Behavior:

- A string that is exactly one `$()` returns the raw typed value
  (number, boolean, array). A string that mixes text and `$()` returns a
  string; null becomes empty. For mixed templates, the strings "true" and
  "false" and numeric-looking strings are coerced.
- Nested `$()` is evaluated innermost first. A result that still contains
  `$(` is treated as unresolved.
- Failures (undefined, NaN, throw, syntax error, unresolved) leave the
  source text in place and raise a diagnostic. `npm run data:check` reports
  `bad-expression` for syntax errors; semantic failures show up when a
  sample character is built (`samples:check`).
- Evaluation of an object runs up to 5 passes; the keys `id`, `type`,
  `subtype`, `variables` and `mechanic` are skipped by the node-level
  pass (the mechanic is evaluated when the activity is resolved).
- Distances in resolved objects are rounded to multiples of 5.
- Values that carry a distance as text (`"30 feet"`) can be added to with
  an `add` effect.

Idioms seen in data: `$(progression(2, 2, 3, 3, 3, 4, 4, 4))`,
`$(meta.level >= 7 ? 5 : 4)`, `$(Math.max(1, stats.cha.mod))`,
`$(8 + attributes.prof + stats.wis.mod)`, `1d$(attributes.superiorityDie)`,
`$(Math.floor(attributes.movement.walk / 2 / 5) * 5)`.

## 4. Selectors (Effect `target`)

Grammar: `root.path`, `collection[query].path`, optional `["substring"]`
suffix for `replace`, and numeric index segments (`payloads.0`). Roots:
`stats`, `attributes`, `meta`, `skills`, `saves`, and the collections
`activities`, `statblocks`, `traits`, `resources`.

Examples in use:

```yaml
target: attributes.senses.darkvision              # scalar path
target: skills[proficiency>=1].min                # all matching skills
target: activities[id=secondWind].mechanic        # one activity, push a block
target: activities[id=rage].mechanic.payloads     # push a payload
target: activities[tags=weaponAttack AND tags=graze].mechanic.miss
target: activities[id=eldritchBlast].mechanic.hit.dice.bonus
target: statblocks[beastOfTheLand].name
target: traits[id=extraAttack].extra
```

Mechanic fan-out (`src/engine/selector/mechanicRules.ts`): a path ending
`.hit`, `.failure`, `.failureOrSuccess`, `.healing`, `.payloads` or
`.damage` is searched across all `blocks` of a multi-block mechanic. The
alias `damage` selects the damage payloads. Containers recognized:
`trigger`, `text`, `upcast`, `downcast`. This is why a Warlock invocation
can change "the hit dice of Eldritch Blast" without knowing its structure.
`.agents/AGENTS.md` says numeric indices are unsupported; the code
supports them (open question).

A selector that matches nothing is silent. A typo in a target silently
does nothing (see archery in open-questions).

## 5. Query language (Slot `target`, bracket queries)

- Tokens split on whitespace; `,` is OR; parentheses are padded.
- Operators: `OR`, `AND`, `NOT` (meaning and-not). Adjacent atoms mean AND.
  Case-insensitive.
- Atom forms: a bare token (matches an id or a tag), `key=value`,
  `key>=value` and the other comparisons, or a dotted path (truthy field).
- For library queries a leading `NOT` is the complement of all ids.
- In bracket queries `tags=x` means "tags array contains x"; `type=`
  defaults to `damage` when the item has `dice`. **`NOT tags=x` works there
  too** and removes the matches: `activities[tags=weaponAttack AND tags=melee
  NOT tags=twoHanded NOT tags=unarmed]` (Dueling).
- `meta.classId` (and `meta.subId`, `meta.speciesId`, ...) is available in a
  Slot `target`, because the target's `$(...)` is evaluated first:
  `target: "$(meta.classId == 'druid' ? 'familiarFey' : 'familiarCelestial OR familiarFey')"`
  (Find Familiar). The same ids work in `condition`s.
- A `$(...)` inside a query is evaluated first, so a query can be built
  from a ternary (the spell-level cap, pattern P25).

```yaml
target: cantrip AND wizard
target: 'wizard NOT cantrip NOT spellLevel>$(local.maxLevel)'
target: tool NOT gamingSet NOT musicalInstrument OR artisansToolsProficiency
```

## 6. Tags

Free vocabulary, with these exceptions that code reads:

| Tag | Read by | Effect |
| --- | --- | --- |
| `weaponAttack` | engine, sheet | marks weapon Activities; mastery effects select on it; duplicates allowed |
| `cantrip`, `level1Spell`..`level9Spell` | sheet, builder | spell kind and level chips (the numeric `spellLevel` field is what the engine uses; `data:check` keeps the two in sync) |
| school names (`evocation`...) | sheet | school label |
| `ritual` | sheet | appends "Ritual" |
| `damageSpell`, `healingSpell` | builder | filter chips |
| `<class>Subclass` (e.g. `fighterSubclass`) | builder | `isSubclassTag`: puts a Slot under the subclass step |
| `class`, `species`, `background`, `feat` (and `originFeat`, `generalFeat`) | sheet | kind label |
| `primalCompanion`, `steed`, `familiar`, `titanFormTemplate`, `wildShapeTemplate`, `lunarWildShape` | queries only | label the template statblocks for References; the sheet groups by the `group` field |
| `item`, armor tags (`lightArmor`, `mediumArmor`, `heavyArmor`) | builder | chips |
| `restActivity` | print view | excludes the core rest activities from the printed list |

Every other tag (`maneuver`, `metamagic`, `eldritchInvocation`,
`fightingStyle`, `divineOrder`, `primalOrder`, `elvenLineage`,
`aspectOfTheWilds`, damage-type tags like `radiantDamage`, mastery names
like `graze`, `nick`, `cleave`) is only a query label: a Slot's `target`
or an Effect's bracket query decides what they mean. To add a new option
group, invent a tag and point a Slot at it. `classOption` is accepted in
several Slot targets but no node carries it (open question).

## 7. Attributes, effects and stacking

- Additive stacking: `add` effects accumulate (ASI feats add to
  `attributes.asiPoolLimit`; Defense adds +1 to `attributes.ac`).
- Override: `set` replaces. Use `set` for base formulas (armor,
  Unarmored Defense, darkvision) and `add` for bonuses.
- Darkvision: `set` for the species value, `add` only for an explicit
  extension (Owl Aspect adds 60). Two `set`s take the later one in tree
  order; a lineage that improves darkvision therefore comes after the
  species in the tree and simply sets the larger value.
- Lists (`attributes.resistances`, `attributes.immunities`,
  `attributes.advantages`, `attributes.originEligible`) use `push`.
- Booleans: `Attribute` with `value: true` (`weaponMastery`) or an Effect
  `set`ting an attribute flag (`wieldsLight`).
- Skill states: `skills.<id>.proficiency`, `.bonus`, `.min` (Reliable
  Talent sets `skills[proficiency>=1].min` to 10), `.adv`.

## 8. Resources and recovery

See 2.7 and 2.8.1. Patterns: per-short-rest pool (`sr: all`), N per short
rest (`sr: 1`), long-rest pool (no `sr`), shared pool with costs
(`resource: 1 focusPoints`, `resource: 2 sorceryPoints`), variable spend
(Lay On Hands: one pool, the mechanic text says "per charge expended"),
`limited` (innate), none (at will). A feature's Activity and its Resource
share an id (`secondWind`, `actionSurge`, `rage`).

An Activity can use another feature's Resource: Tactical Mind has
`resource: secondWind` because it spends a Second Wind use.

## 9. Spellcasting scaffolding

`data/core/spellcasting/` provides:

- `fullCaster`, `halfCaster`, `oneThirdCaster`: Folders of References to
  `level1SpellSlot`..`level9SpellSlot` with `overwrite.quantity:
  progression(...)` plus an Attribute `maxSpellLevel` (full:
  `ceil(level/2)`-like progression; half: `ceil(level/4)`).
- `intCaster`, `wisCaster`, `chaCaster`, `chooseCaster`: set
  `attributes.spellcasting.save`, `.attack`, `.bonus`, `.mod` from one
  ability. `chooseCaster` uses the best of Wis, Cha and Int (the Elf lineage
  casting ability) instead of letting the player pick.
- Pact Magic (Warlock): Resource `pactMagicSpellSlot` with `sr: all` and
  an explicit `maxSpellLevel` attribute and `pactSlotLevel`; upcast uses
  the Pact slot level.
- Spell level: each spell Activity carries a numeric `spellLevel`; the
  prepared-spells Slot filters with `NOT spellLevel>$(local.maxLevel)`
  (Warlock `Math.min(5, local.maxLevel)`).
- Engine rules a data set must satisfy live in the `dnd5e` ruleset layer
  (`src/engine/dnd5e/`); the core (`src/engine/`) reaches it only through
  `src/engine/ruleset.ts`.

A caster class therefore needs: a `fullCaster`/`halfCaster`/
`oneThirdCaster` Reference, an ability Reference, a cantrips Slot, and a
prepared-spells Slot with the level cap (P23 and P25 in
[patterns.md](patterns.md)). Spells are Activities in `data/spells/`
tagged with class names, school and `levelNSpell`/`cantrip`, with
`resource: levelNSpellSlot`. Adding a class to a spell's `tags` puts the
spell on that class's list. Subclass always-prepared spells are References
with a level condition.

## 10. Quick type matrix

| Type | Needs `id` | Has `children` | Read by the engine as |
| --- | --- | --- | --- |
| Folder | yes | yes | container, tag carrier |
| Reference | no | no | alias to other node(s) |
| Slot | yes (register in `SLOT_STEPS`) | no | recipe-addressable choice |
| Input | yes (register in `INPUT_STEPS`) | no | recipe-addressable value |
| Attribute | yes | no | `attributes.<id>` |
| Effect | optional | no | modifies a target |
| Resource | yes | no | resource list |
| Activity | yes | optional (Effects) | activity list |
| Statblock | yes | no | statblock list |
| Trait | yes | no | feature list |
| Form | yes | no | transformation toggle |
