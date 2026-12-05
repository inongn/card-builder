# Validation checklist and review heuristics

Part of the [authoring docs](README.md). Run this after every port, and
use the review section before handing a port to the owner.

## 1. Commands

All run from the repo root.

| Command | What it checks | Failing means |
| --- | --- | --- |
| `npm run data:check` | Compiles every `data/**/*.yml`: YAML parse, node types, expressions, effect operations, references, slot queries, mechanic schema, resources, statblock entries | A build error. Output is `<n> nodes from <n> files: E error(s), W warning(s)`. Baseline today is 0 errors, 23 warnings |
| `npm run i18n:check` | Spanish files against the English-derived keys | New missing translations fail; known gaps are listed in `tools/i18n-check/known-gaps.json` |
| `npm run samples:check` | Replays the 84 committed sample characters and reports unfilled Slots and diagnostics | A new or changed Slot left unfilled in a sample |
| `npm run golden:check` | Engine / formatter / builder / codec golden corpora in `tests/golden/` against the baseline | Output changed |
| `npm test` | Unit tests, including `tests/unit/features/builder/steps.test.ts` (every Slot and Input id registered) | A Slot/Input id missing in `src/features/builder/steps.ts` |
| `npm run typecheck`, `npm run lint` | Type and lint rules | Code edits only |
| `npm run build`, `npm run budget` | Production build and bundle size budget | Size regression |
| `npm run data:emit` | Writes the compiled data (used by the app build) | |
| `npm run samples:generate` | Regenerates `src/data/sampleCharacters.json` | |
| `npm run golden:generate` | Rewrites the golden baseline | Use only for intended changes |
| `npm run visual:check` / `visual:update` | Playwright screenshots in a container | UI change |

CI order: lint, typecheck, test, i18n:check, samples:check, golden:check,
data:check, build, budget, then a visual job. A deploy of `main` only
runs after CI passes on the same commit (`.github/workflows/ci.yml`).

Minimal loop for a data-only port: `npm run data:check`, then
`npm run samples:check`, then `npm run golden:check`, then `npm run
i18n:check`, then `npm test`.

Rule for goldens: do not run `golden:generate` just to make a failing
check pass. A diff that is intended (a new class changes a corpus) goes
into `tests/golden/allowed-diffs.json` with a reason, then the baseline
is regenerated.

## 2. Common `data:check` errors and fixes

Real messages (reproduced with a scratch file):

| Message | Cause | Fix |
| --- | --- | --- |
| `invalid expression $(1 +): Unexpected token (1:3) (bad-expression)` | JavaScript syntax error inside `$(...)` | Fix the expression. A semantic failure (undefined name, NaN) is not caught here; it appears when a character is built |
| `unknown Effect operation "increase" (bad-operation)` | Operation not in set, softSet, add, push, replace, remove, delete | Use one of those |
| `Reference target "doesNotExist" does not exist (unknown-reference)` | Typo, missing file, or id with a different type | Check the id (the id is case-sensitive camelCase). A `$(` in the target skips the check. `tools/data-compiler/known-issues.ts` (empty) can tolerate ids as warnings; do not add yours |
| `Slot target "cantrip AND (": missing operand (bad-query)` | Malformed `target`/`tags` query | Balance parentheses, give every operator two operands |
| `mechanic fails activityMechanic schema: / must have required property 'attack'; /pattern must be equal to constant; ...` (mechanic-schema) | Invalid pattern name (`utility`), missing required key, wrong shape. The message lists the failure for every oneOf branch; read the one that matches your `pattern` | Use `pattern: automatic|attack|save|healing|aura`; for multiple blocks use `mode` and `blocks` |
| `Activity resource "x" is neither a Resource id, a spell slot, a "<n> <resource>" cost nor "limited" (unknown-resource)` (warning) | The Resource node is missing or misspelled | Add the Resource or fix the id. Treat this warning as an error in a port |
| `duplicate-node`, `duplicate-top-level-id` | Two nodes with the same `(type, id)` in one file, or two files with the same top-level id | Rename; remember different types can share an id on purpose |
| `[id] node has no type (missing-type)` (warning) | Typeless node | Add `type` (two existing files have this problem) |
| `statblock-entry`, `statblock-duplicate-entry` | A Statblock action fails the entry schema, or duplicate ids across `actions`, `bonusActions`, `reactions` | Entries need `id`, `name` and a `mechanic` or `description` |
| `bad-min-level` | `minLevel` is not a positive integer | Write `minLevel: 3` |
| `spell-level-missing`, `bad-spell-level`, `spell-level-mismatch` | A spell Activity lacks `spellLevel`, has a non-integer one, or it disagrees with its `cantrip`/`levelNSpell` tag or `levelNSpellSlot` resource | Add `spellLevel: N` after `type: Activity` and align the tag and resource |
| `check-no-stat` | A Skill or Save without `stat` (its bonus is derived from it) | Add `stat: <ability id>` |
| `bad-flag`, `bad-collects`, `bad-statblock-group`, `bad-statblock-subject` | `coreAction`/`hitDie` not boolean, `collects` not `sr`, `group` not `companions`/`wildshapes`, `subject` not a string | Use the documented value |
| `yaml-parse` | YAML syntax | Quote strings that contain `: `, `#` or begin with `$(`/`{` |

Silent failures that `data:check` cannot see (review for these by hand or
by building a sample):

- Effect `target` typos (`attributes.ranged.roll` in the Archery style
  does nothing).
- Slot ids not registered in `steps.ts`: caught by `npm test`, not by
  `data:check`.
- Query tags that no node carries (a Slot that offers nothing).
- Expressions that evaluate to `undefined`/NaN on a real character
  (reported by `samples:check` as diagnostics only for committed samples).
- Payload fields the schema does not require (an `{type: sense}` with no
  fields validates).

## 3. Sample characters

Why: `samples:check` replays committed characters through the real
engine, so a data change that breaks an existing class or leaves a Slot
unfilled is caught. A new class or subclass must have samples or it is
never exercised by CI.

How:

1. Add entries to the `CHARACTERS` array in `tools/generateSamples.mjs`.
   Shape: `{id: 'sample_<class>_<subclass>', name, class, sub, species,
   background, speciesId, classId, subcId, str, dex, con, int, wis, cha,
   prefs}`. The project convention is one sample per subclass at level 8
   (14 classes x 6 subclasses = 84).
2. Run `npm run samples:generate`. It starts from the committed recipes
   (`--fresh` ignores them) and auto-fills open Slots, using the
   presets in `src/features/builder/autoPickPresets.ts` (`AUTO_PICK_PRESETS`)
   to prefer class-appropriate options.
3. Run `npm run samples:check`; it must report no unfilled Slots.
4. Add an `image` (a portrait under `public/subclass_headshot/` or
   `public/portraits/`; `public/portraits/metadata.json` describes the
   latter).

Entry shape in `src/data/sampleCharacters.json`: `{id, name, class, sub,
species, background, level, image, recipe}`; the recipe is
`{inputs: [{path: [{id, slotIndex}], value}], slots: [{path,
propertyId}]}`.

## 4. Spanish translations

- `locales/es/data.json`: `id -> {name, summary, description}`. English is
  derived from the YAML; only Spanish is hand-written. Activities have no
  `description` (only `name` and `summary` are exported and translated); Statblock
  `actions`/`bonusActions`/`reactions` entries are walked too.
- `locales/es/mechanic.json`: keys `texts`, `labels`, `phrases`. A key for
  a mechanic string looks like `<topNodeId>/<activityId>:<jsonpath>`.
  Translatable fields are `text`, `location`, `name`, `label` and a string
  `trigger`. Entries carry a hash of the English source so an edited
  English string is flagged stale.
- `locales/en/{terms,ui}.json` are authored, not derived.
- `npm run i18n:check` fails on new missing entries. Do not add to
  `known-gaps.json` for new work (`--update-known` rewrites it): translate
  instead. 16 data entries and 11 mechanic texts are already known gaps.
- Translations are keyed by id alone: a shared id across node types shares
  one entry.
- Prefer short, stable ids: renaming an id orphans the translation
  (orphans are informational only).

## 5. Artwork

- Class art: `public/class/<cleanedId>.webp`; subclass:
  `public/subclass/<cleanedId>.webp`; species:
  `public/species/<cleanedId>.webp`; background:
  `public/background/<cleanedId>.webp`.
- `cleanedId` is the id lower-cased with non-alphanumerics removed
  (`battleMaster` becomes `battlemaster.webp`). Source: `cleanId` in
  `src/ui/artwork.ts`.
- `tools/optimize-images.js` converts jpg/png into webp.
- The id is also stripped of a leading `species-`, `class-`, `bg-` or
  `background-` prefix. Existing folders also hold the source `.jpg`
  next to each `.webp`.
- Missing artwork is not a build error and no check looks for it; verify
  the file exists by hand (the image simply fails to load).

## 6. Review heuristics

Before accepting a port, open it in the builder, build the level 1, 3, 5
and 8 characters and look at:

1. Sheet: every feature in the source appears somewhere (as an activity,
   a trait, or a number).
2. Activity text: read the rendered sentence aloud. Check for the remaining
   renderer gaps listed in [open-questions.md](open-questions.md) section B (the
   verb after `healing` payloads, `floor`/`reroll` modes, units on numeric
   ranges and raw summon ids are fixed; unknown shapes still print oddly,
   raw ids for summon/transform).
3. Numbers: DCs, attack bonuses, dice counts at the level they should
   change. Changing the level input from 1 to 8 should change exactly
   the things the source's table changes.
4. Slots: each Slot appears in the right builder step with the right
   options and counts; no option appears that the source does not allow;
   none are missing.
5. Duplicates: no feature appears twice (an Activity pushed twice, or
   defined both in a class and a shared node).
6. `time` correctness: Action, Bonus Action, Reaction, Free Action matches
   the source (the sheet groups by it).
7. Resource correctness: uses, recovery (`sr`), and that the Activity
   points to the Resource (`resource:` set).
8. Level gating: features that arrive at a later level must be absent at
   lower levels.
9. Unreferenced nodes: every new Folder or Statblock is reachable from a
   class, subclass, species, background, feat or option group.
10. Conventions: camelCase ids, explicit ids on anything referenced, a
    `summary` on every option and feat, lowercase `text` payloads without
    trailing periods, `duration` as free text with the same casing used
    nearby, no `pattern: utility`.

Warning signs that the schematization went too far: a payload that
renders as raw ids or incomplete sentences; a `summary` that repeats the
mechanic word for word; an Effect that targets something the sheet does not read.
Warning signs that it did not go far enough: a Trait holding a dice
expression or a recoverable resource; a number written as a literal that
changes with level.

## 7. Before you hand over

- `git status`: only the intended `data/`, `locales/`, `public/` and
  tooling files changed.
- `npm run data:check` shows no new warnings.
- A list of every feature that was written as prose only (Trait or `text`
  payload) with the reason, so the owner can decide whether the engine
  should grow a field for it. See P82-P86 in [patterns.md](patterns.md).
