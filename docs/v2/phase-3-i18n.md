# Phase 3: mechanic text, i18n, sheet view model

Read `docs/REARCHITECTURE.md` §2.3 and §3.3 first. Oracle: the `formatter` golden corpus (`tests/golden/formatter/**`), which captures every activity and statblock entry rendered in EN and ES, upcast variants, and the sheet helpers. It must stay identical.

Phase 3 is split so the formatter work can run before the new engine (2e) lands:

| Step | What | Depends on |
|---|---|---|
| 3a | Mechanic describer + EN/ES renderers replacing the twin formatters | nothing (consumes legacy `characterData` shape) |
| 3b | Locale data layout; dictionaries out of code; regex translation removed | 3a |
| 3a-drift | Unify EN/ES interpretation per `docs/v2/es-drift.md` (approved; visible text changes, reviewed) | 3b merged |
| 3c | `engine/sheet`: resolved view model, `resolveActivity`; UI stops evaluating expressions | 2e merged |
| 3d | Mechanic schema v2: structured payloads replace text fallbacks; residual text keyed by id | 3a merged (3d-prep can run before) |

## 3a. Describer and renderers (`src/i18n/mechanic/`)

Today `src/utils/mechanicFormatter.js` (EN, 2,054 lines) and `src/utils/mechanicFormatterEs.js` (ES, 2,389 lines) each do two jobs: (1) interpret the mechanic (evaluate templates, apply upcast, order payloads, resolve targets/ranges/triggers, decide grouping and deduplication), and (2) write a sentence in one language. Job (1) is duplicated with drift.

- `describe.ts`: `describeMechanic(activity, characterData, opts?) → MechanicIR`. All interpretation lives here, once. The IR is plain data: an ordered list of blocks; each block has typed parts (attack {classification, type, bonus}, save {ability, dc}, target {kind, count, aoe, range, inherit, filter}, trigger {events, text}, repeat, payloads [{kind: damage|healing|condition|statModifier|rollModifier|movement|text|action|…, resolved numbers, dice strings, damage types, end rule …}], upcast note {label parts}, narrative text). Values are resolved (numbers, dice strings), not templates. Free text payloads carry both the English template key and the evaluated English text so the ES renderer can look up the template.
- `render/en.ts` and `render/es.ts`: `renderMechanic(ir) → string`. Language-specific grammar only (subject phrases, third-person conjugation for EN, articles/gender/number for ES, word order, joining lists). No evaluation, no upcast logic, no access to `characterData`.
- `formatMechanic(activity, characterData, locale, translations)` composes the two; the existing exports keep their signatures as thin wrappers until 3c so UI call sites don't change.
- Statblock entries (`src/utils/statblockFormatter.js`) go through the same describer.
- Method: start from the EN file. Move interpretation into `describe.ts` while keeping EN output identical (formatter corpus EN fields). Then port ES onto the same IR, function by function, until ES fields are identical. Expect to find places where ES interprets differently from EN (drift): reproduce the ES output exactly via the IR + ES renderer, and list each drift case in the report (these are candidates for later unification, which changes visible ES text and needs owner approval).
- Delete both legacy formatter files at the end of 3a; `setMechanicFormatterEsTranslations` global goes away (translations are passed in).

## 3b. Locale data

- `locales/<lang>/ui.json` (move from `src/locales`), `locales/es/data.json` (authored; currently produced by `scripts/generateSpanishData.js` — run it one last time, commit its output as source, delete the script), `locales/<lang>/mechanic.json` (the `$mechanic.texts` map), `locales/<lang>/terms.json` (damage types, conditions, senses, movement, abilities, action names, statblock traits, recovery codes — gathered from `DAMAGE_TYPES_ES`, `CONDITIONS_ES`, `SENSES_ES`, `MOVEMENT_ES`, `ACTION_NAMES_ES`, `STATBLOCK_TRAITS_ES`, `ABILITY_NAMES_ES` and inline literals).
- English `data.json` is derived from YAML (move `scripts/extractLocaleData.js` logic into the data compiler if Phase 1 has landed; otherwise a tool under `tools/`).
- **Remove `cleanEnglishPhrasesEs`** (regex translation): the set of English text payload templates is finite (it is in the data). Precompute: for every text payload template and every evaluated variant that occurs in the formatter corpus, record what the regex path produced; add those as explicit entries in `locales/es/mechanic.json`. Then delete the regex engine and the "evaluate all 490 keys on miss" loop; replace with exact lookup by template key, then by evaluated text. Corpus stays identical.
- No `lang === 'es'` branches in components or utils: they call `t`, `localize`, `term(kind, key)`, `formatMechanic`.
- Missing/orphan key report as a tool (`npm run i18n:check`).

## 3c. Sheet view model (`src/engine/sheet/`)

After 2e: `resolveSheet(character)` returns every display string evaluated; `resolveActivity(activity, { slotLevel })` applies upcast then evaluates the mechanic with the activity's scope (replacing `build/legacyBridge.ts` baking, which is deleted). UI files stop importing any evaluator (`evaluateText`, `new ExpressionEvaluator`). The Resource short-rest line becomes structured `{ resourceId, quantity }` rendered by i18n. `cleanSubclassName` regexes move to i18n.

## 3d. Mechanic schema v2

Approved by the owner. Full design, inventory and migration rules: `docs/v2/mechanic-schema-v2.md`.

- **3d-prep** (no dependency): schema additions in `data/schema/activityMechanic.schema.json` (all new fields optional, so current data still validates) and `tools/codemods/mechanic-v2/`, a dry-run codemod that classifies every text site and proposes a structured replacement only where re-rendering it through the EN rules reproduces the exact English. Output: a report per cluster. No data or renderer change.
- **3d-migrate** (after 3a): per cluster, in this order — narrative + id keying; duration, action, cast; rollModifier, damageReduction, restriction; damage timing, speed, light, sense; triggers, choice prompts. Each cluster commit changes schema, describer IR, both renderers and data together. EN formatter corpus identical; ES diffs recorded in `allowed-diffs.json` as `schema-v2: <cluster>` after review.

## Phase 3 follow-ups (after 3c)

3c landed with these left open; each is assigned:
- **Done: mechanic pre-evaluation and character-slot upcast in `resolveActivity`.** The view carries the upcast, evaluated `mechanic`, `mechanicTexts` (translated texts evaluated, by stable key), `range`/`duration`/`extra` evaluated and `evaluated` (summary, description, first line, spell save/attack defaults). The describer reads it and evaluates nothing; callers resolve first (`useLocale().translations` feeds the ES texts).
- **Pre-resolved builder view**: builder components evaluate library-option text lazily through `engine/sheet` helpers. Fold into Phase 5 (`features/builder`).
- **`bakeLocals` in `build/compute.ts` and `build/effects.ts`**: still used for activity/statblock ids/tags and collection-targeted effect values. Removing it changes output; revisit with a structured scope in the engine, low priority.
- **Done: `localizeInfoboxValue` has no language branch.** The `*Resistance` / `*Immunity` effect names read like the infobox wording ("Acid Damage"), and the damage patterns are in `terms.json`.
- **Done: short-rest line in Spanish** (`restoreChargeOne/Many/All`, resource name localized by id).
- **Done: data-review B2.** Extra Attack options are lines pushed to `traits[id=extraAttack].extra`; `resolveTraits` lays them out with the `extraAttackExtra` pattern and localizes each by id.
