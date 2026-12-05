# Agent notes: writing Activity mechanics (`mechanic:`)

The full, checked reference is **`docs/authoring/`**; start at `docs/authoring/README.md`. This file only keeps the rules agents most often get wrong. When this file and the code disagree, the code and `docs/authoring/` win.

- Schema: `data/schema/activityMechanic.schema.json` + `data/schema/primitives.schema.json`. Check with `npm run data:check` (typos in a payload fail it: every payload type has required fields). Field-by-field reference: `docs/authoring/mechanic-reference.md`. Known renderer gaps and inconsistencies: `docs/authoring/open-questions.md`. How golden text changes are recorded: `tests/golden/divergences.md`.

## What an Activity shows

- There is no card view. An Activity's text is its **`summary`** (narrative) or its **`mechanic` block** (rendered by `src/i18n/mechanic/`, EN and ES from one shared IR). `description` is **not used on Activities**; `data:check` rejects it (`activity-description`). Statblock entries and Traits still use `description` (a Trait's is the sheet/print body); a Folder has a one-sentence `summary` and **no** `description` (`data:check` rejects it, `folder-description`).
- Narrative rule (flavour, nothing to mechanize): write a one-line `summary` and a `{ type: narrative, source: summary }` payload, which prints the summary. An Activity with no `mechanic` prints the first line of its `summary`. Every selectable option needs a `summary` (the builder list shows it; weapons show a chip line instead).
- Translate the rule into the `mechanic` block literally. Do not add rules, durations or effects the source text does not state.

## Mechanic shape

- `pattern`: `attack | save | healing | automatic | aura` (there is no `utility`). Several phases: `mode: succession` (default for `blocks`) or `mode: choice`; there is no `mode: sequence`. A multi-block mechanic can carry a top-level `trigger`, `text` and `prompt`.
- **Saving throws are always a `pattern: save` block** (`save.ability`, `save.dc`, `failure` / `failureOrSuccess` / `success`); never hide a save in a `text` payload. A feature with a buff plus a save uses two blocks.
- Use `range: $(range)` in `target` unless a phase needs its own range. A bare number range means feet (`60` renders "60 feet").
- `target.inherit: trigger` targets whoever the trigger concerned; `prev_step` the previous block's target or area. A self-centred area is `shape: emanation`; a cone, cube or emanation size is a side/length, a sphere or cylinder size a radius.
- Triggers: `trigger.event` (one or a list), optional `subject` (`you` default, `creature`, `ally`, `enemy`: who performs the event, e.g. Riposte is `miss_with_attack` + `subject: creature`), `attackFilter`, `spellFilter`, `saveFilter`, `actionFilter`, `while: raging`, `frequency: oncePerTurn`.
- Payloads: prefer a structured type (`damage`, `condition`, `rollModifier`, `statModifier`, `defense`, `damageReduction`, `healing`, `action`, `cast`, `summon`, `transform`, ...) and use `type: text` only when none fits. Text payload: first letter lowercase, no trailing period, say "the target". Conditions state their end with `end:` (`take_damage`, `turn_repeat_save`, `end_of_your_next_turn`, ...) or a payload `duration`.
- Upcasting is `upcast: { resourceStep, modifications: [{ path, add }] }`; upcast paths use bracket indices (`hit[0].dice.count`).

## Effects that change an Activity

- `target` paths are `activities[id=x].mechanic....` selectors. **Brackets `[...]` are query selectors**; a numeric array index is a dot segment after the first (`mechanic.blocks.0.hit`, `payloads.1`), supported by `src/engine/selector/`. A property name fans out through `mechanic` into every block that has it, so `activities[tags=unarmed].mechanic.hit.damageType` reaches the `hit` of all blocks; prefer that to indices.
- An Effect that edits both weapon attacks and a specific activity's payloads is two Effects (one target path each).
- Passive rules with no action or roll are a `Trait` (its `description` is the body), not an Activity. Features that modify an Activity's numbers are an `Effect` targeting its `mechanic`, not an `Extra`.

## Translations and checks

- Spanish is hand-written in `locales/es/` (`data.json` for `name`/`summary`, `mechanic.json` for residual free text, keyed by a compiler-stamped key and source hash). `npm run i18n:check` lists what is missing or stale.
- Before handing over: `npm run data:check`, `npm run i18n:check`, `npm run golden:check` (regenerate with `npm run golden:generate` only for intended text changes and record them in `tests/golden/divergences.md`).
