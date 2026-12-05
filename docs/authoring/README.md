# Authoring guide: porting rules into `data/`

Audience: an AI agent (or a person) turning a homebrew class, subclass,
species, feat or spell PDF into YAML under `data/` that passes
`npm run data:check`, renders well on the sheet and follows project
conventions. Everything here was checked against the code and the data in
this repository; where they disagree the item is in
[open-questions.md](open-questions.md).

This folder covers the schema and the pattern library. Comparison with
published 5e rules and the catalogue of deliberate homebrew divergences
are written elsewhere (`5e-comparison.md`) and are not repeated.

## Documents

| File | Use it to |
| --- | --- |
| [README.md](README.md) (this file) | Get the mental model and the porting workflow |
| [schema-reference.md](schema-reference.md) | Look up every node type and field, the expression and query languages, tags, effects, resources, spellcasting scaffolding, statblocks |
| [mechanic-reference.md](mechanic-reference.md) | Look up the `mechanic` block (schema v2) with the exact English text each construct renders |
| [patterns.md](patterns.md) | Translate a rules sentence into YAML: 86 patterns with real examples and anti-patterns, plus the limits of schematization |
| [worked-example.md](worked-example.md) | See a whole class (Fighter) and subclass (Battle Master) ported feature by feature |
| [checklist.md](checklist.md) | Validate: commands, error messages, samples, translations, artwork, review heuristics |
| [open-questions.md](open-questions.md) | Know what is inconsistent, buggy, undefined, or blocking full automation |

Older material: `.agents/AGENTS.md` (a short pointer to this guide),
`docs/v2/mechanic-schema-v2.md`, `docs/v2/data-review.md`,
`docs/REARCHITECTURE.md`.

Settled rules this guide relies on:

- There is no card view. The text of an Activity is its **`summary`**
  (narrative) or its **`mechanic` block** (rendered text). `description` is
  not used on Activities: `data:check` rejects it (`activity-description`).
  A `{type: narrative, source: summary}` payload prints the `summary` inside
  the mechanic; an Activity with no mechanic prints the first line of its
  `summary`. The builder option list shows the `summary` of an Activity
  (weapons show their chip line instead); other options (Folders, feats,
  species...) show their `summary` too. A Folder has **no** `description`
  (`data:check` rejects it: `folder-description`); a Trait keeps its
  `description` as the sheet/print body and the builder does not read it.
- Statblock `cr`/`challenge` is being dropped while `languages` and
  `vulnerabilities` are rendered.
- The level cap is 8 (no content above level 8, every `progression(...)`
  list has 8 entries).

## 1. Mental model

The app is a character builder driven entirely by data. The data is a
forest of YAML nodes; the engine (`src/engine/`) turns a small saved
"recipe" of choices into a full character sheet. There is no per-class
code. A new class is files.

```
data/                      936 YAML files, one top-level node each
  base.yml                 ability scores, skills, saves, AC, HP, movement, inputs
  core/                    shared nodes: saves, proficiencies, resistances, spell slots, caster scaffolds
  classes/<class>.yml      class Folder
  classes/subclasses/<class>/<sub>.yml
  classes/classOptions/<class>/<group>/<option>.yml
  species/, backgrounds/, feats/, spells/, equipment/, statblocks/
  schema/                  JSON schemas for mechanics and statblock entries
```

### 1.1 The node tree

A node has a `type`. The types:

| Type | Role |
| --- | --- |
| Folder | grouping, carries the tags other nodes search for (`class`, `fighterSubclass`, `maneuver`) |
| Reference | "include these other nodes here" |
| Slot | a choice the player makes; its `target` is a query for the allowed options |
| Input | a free value (name, level, ability scores) |
| Stat, Skill, Save, Attribute | computed values (`stats.str.mod`, `skills.stealth.bonus`, `attributes.prof`) |
| Effect | changes another value or node (`set`, `add`, `push`, ...) |
| Resource | a pool of uses with a recovery rule |
| Activity | something you can do: has time, range, duration, cost and a `mechanic` |
| Trait | a prose-only feature |
| Statblock | a creature (companion, summon, wild shape form) |
| Form | a toggle such as Rage whose effects apply only while on |

Details: [schema-reference.md](schema-reference.md).

### 1.2 Slots and options

A Slot is a hole in the tree. Its `target` is a query over tags and ids
(`cantrip AND wizard`, `fightingStyle OR arcaneWarrior`). Every library
node matching the query is an option; the player's pick is expanded in the
Slot's place. The builder shows one step per Slot (the ids must be
registered in `src/features/builder/steps.ts`). Option groups are created
by inventing a tag, putting it on each option file, and pointing a Slot at
it. This is how maneuvers, metamagic, invocations, fighting styles,
lineages and spell lists work.

### 1.3 References

A Reference includes other nodes by id wherever it appears, optionally with
its own `condition` and an `overwrite` that changes the included nodes
(for example, the same spell node made once-per-day with `resource:
limited`). Reuse is the main tool: saving throws, proficiencies,
resistances and advantages are shared nodes referenced by many classes.

### 1.4 Recipe to character

```
recipe {inputs:[{path,value}], slots:[{path,propertyId}]}
        |
  expand  : resolve Slots with chosen nodes, References, quantities, variables, overwrite
  collect : flatten Activities, Resources, Effects, Traits, Statblocks, with inherited conditions
  compute : evaluate cells in order (Inputs/Stats, then Attributes/Skills/Saves/Effects)
  forms   : apply Form effects
  sheet   : resolve each Activity (expressions, mechanic) and group them
        |
character data -> sheet view, builder, print, JSON export
```

The recipe stores only choices (Slot picks and Input values), never
computed data. Changing the data therefore changes every saved character,
and removing an option invalidates saved picks (they are pruned).

Level is an Input (`level`, 1 to 8). Everything level-dependent is an
expression over `meta.level` (see
[schema-reference.md](schema-reference.md) section 3).

### 1.5 What an Activity is, and why

An Activity is the unit of "a thing the player does", the app's analogue of
the BG3 "spell" or the 4e "power". Every class feature the player decides
to use (Second Wind, Rage, Misty Step, a maneuver, Breath Weapon, an
attack with a longsword) is an Activity. The reason for one unit:

- A sheet needs one list of things to do, grouped by action economy
  (`time`).
- Each carries its own cost (`resource`), range, duration and a
  machine-readable `mechanic`, so the app can show numbers computed for
  this character (DC, bonus, dice at this level).
- Features modify each other (a subclass makes Rage do more, an
  invocation makes Eldritch Blast stronger). A single shape lets an Effect
  find an Activity by id or tag and edit its mechanic.
- Spells, weapons, class features and statblock actions share one
  schema, so one renderer and one set of translations serve all of them.

Passive features (a number that is always on) are not Activities: they
are Effects, Attributes or Traits.

### 1.6 The boundary between data and prose

Put a rule in data when a number, a roll, a pool, a choice or a recurring
trigger could change for another character or level, or when another
feature may need to modify it. Leave a rule as prose (a Trait, or a `text`
payload) when it is a situational permission or condition the engine cannot
evaluate. Part of the "50% of the way there" state is exactly this
boundary: today it is drawn feature by feature, not by principle. Rules of
thumb are in [patterns.md](patterns.md) P82 to P86.

### 1.7 System as data

The engine contains no rules. Armor class formulas, proficiency bonus,
spell slot tables, even Rage's resistances are nodes in `data/`. When a
rule does not fit, the first question is "which node should carry it", and
only after that "does the engine need a new field". Documented gaps that
need engine work are in [open-questions.md](open-questions.md) section F.

## 2. Porting workflow

1. Read the source in full. Note the class table (levels 1 to 8), the
   features text, the spell list, the subclass options and any tables the
   features refer to.
2. Inventory every feature by level into a table: name, level gained,
   action type, resource and recovery, numbers that scale, choices, links
   to other features.
3. Classify each feature (use the questions in order):
   1. Is it a choice made once (skill, feat, style, option)? Slot (P5-P10,
      P63).
   2. Is it a static number or flag (AC, speed, senses, proficiency,
      advantage, resistance)? Effect, Attribute or Reference (P34-P47).
   3. Is it limited per rest? Resource (P15-P21).
   4. Is it something the player activates or reacts to? Activity with a
      mechanic (P48-P62).
   5. Does it change another feature? Effect with `push`/`add` on an
      activity path (P33, P60, P61).
   6. Is it a creature? Statblock (P77-P81).
   7. Otherwise: Trait or `text` payload (P83-P86).
4. Pick a pattern for each from [patterns.md](patterns.md); copy the real
   example, adapt ids and numbers. Prefer reusing existing nodes (check
   `data/core/`, `data/feats/`, `data/spells/`) over creating new ones.
5. Write the YAML following the layout in section 3.
6. Register Slots/Inputs in `src/features/builder/steps.ts`, add the
   class to `tools/generateSamples.mjs`, add artwork and Spanish strings
   (see [checklist.md](checklist.md)). These are outside `data/`.
7. Run the commands in [checklist.md](checklist.md) section 1.
8. Render and review: open the builder at levels 1, 3, 5 and 8, read the
   sentences each Activity renders and compare against the source
   ([checklist.md](checklist.md) section 6).
9. Record every compromise (text-only features, deviations from the
   source) and report it.

## 3. File, folder and id conventions

- One top-level node per file; the file name equals the node `id`.
- Class: `data/classes/<class>.yml`. Subclass:
  `data/classes/subclasses/<class>/<subclass>.yml`. Options:
  `data/classes/classOptions/<class>/<group>/<option>.yml`.
- Species: `data/species/<species>.yml`, lineages under
  `data/species/<species>/`. Backgrounds: `data/backgrounds/`. Feats:
  `data/feats/{origin,general,fightingStyles}/`. Spells:
  `data/spells/{cantrips,level1Spells,...}/`. Companions and summons:
  `data/statblocks/{companions,summons,wildShape}/`.
- Ids are camelCase and stable (translations, recipes and Effect targets
  refer to them). Give every referenced node an explicit `id`.
- Tags: class `class`; subclass `<class>Subclass`; feat `feat` (with
  `originFeat`, `generalFeat`, `fightingStyle`); species `species`; spell
  `levelNSpell` or `cantrip`, school, class names, plus helper tags such as
  `attackSpell`, `damageSpell`. Complete table: [schema-reference.md](schema-reference.md)
  section 6.
- Every option and feat gets a one-sentence `summary`; names are Title
  Case.
- Level conditions: `condition: $(meta.level >= N)`; a subclass's first
  features need none.
- Do not edit `data/schema/` when porting content.

## 4. Example: three sentences into nodes

Source sentence: "You have 2 uses of Second Wind (3 at level 4). As a
Bonus Action, regain 1d10 plus your Fighter level Hit Points. You regain
one use on a Short Rest."

Result (full detail in [worked-example.md](worked-example.md)):

```yaml
- id: secondWind
  type: Activity
  name: Second Wind
  time: bonus action
  range: self
  resource: secondWind
  mechanic:
    pattern: healing
    healing: {dice: {count: 1, sides: 10, bonus: $(meta.level)}, type: hitPoints}
    target: {type: self}
- id: secondWind
  type: Resource
  name: Second Wind
  quantity: $(progression(2, 2, 2, 3, 3, 3, 3, 3))
  sr: 1
```

The same id appears twice with different types; the Activity's `resource:`
links them.

## 5. When in doubt

- Look for the closest real example with `grep -rn "<tag or field>" data/`.
- Keep a failing idea as text, say so, and move on (P86).
- Never invent a field; unknown keys are silently ignored.
- Do not edit the engine, schemas or other classes while porting content.
