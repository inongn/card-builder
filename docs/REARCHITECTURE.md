# Aspida re-architecture: audit and plan

Status: phases 0–6 complete on `codebase-v2` (CI green: lint, typecheck, unit, data, i18n, golden, build, budget, visual + offline). Open items are owner decisions listed in `docs/v2/data-review.md` (D1–D6).
Audited at commit `935f9e9` on `multilang`.

Amendments approved by the owner since the audit: the section 7 data fixes and the `docs/v2/data-review.md` fixes (done), and **mechanic schema v2** (`docs/v2/mechanic-schema-v2.md`, Phase 3d), which extends `data/schema/activityMechanic.schema.json` and rewrites free-text mechanic payloads as structure.

## 0. Hard constraints

1. **`data/**/*.yml` and `data/schema/*.json` change only where the owner approved it** (section 7, `docs/v2/data-review.md`, `docs/v2/mechanic-schema-v2.md`). Same expression language (`$(...)` JavaScript), same tag/query language, same effect target paths. Schema v2 changes the mechanic payload vocabulary, but rendered English text stays identical.
2. **Persisted user state stays readable.** `localStorage` keys `saved_characters`, `aspida_locale`, `print_layout_mode`, `sample_characters_enabled`, `use_activity_sheet`; the recipe shape `{ inputs: [{ path: [{id, slotIndex}], value }], slots: [{ path, propertyId }] }`; and every share code the current `recipeCodec` can decode (Base62 deflate, legacy Base64, raw JSON).
3. **UI and UX are pixel- and behaviour-identical**, in both languages, both themes, screen and print.
4. No tech debt carried over: when the old and new versions of a module coexist during migration, the phase is not finished until the old one is deleted.

## 1. Baseline (measured)

| Fact | Value |
|---|---|
| Hand-written source | ~15.5k lines JS/JSX, 4.1k lines CSS, 0 tests, no types |
| Generated source checked in | `src/data/sampleCharacters.js` 41.5k lines / 1.45 MB; `public/db.json` 856 KB; `public/locales/*/data.json` |
| Lint | 132 problems (127 errors); not run in CI |
| Data | 936 YAML files, 3,847 typed nodes, 2,510 expression strings, 711 conditions |
| Build | main chunk 466 KB (144 gz), mdui 349 KB (82 gz), markdown 165 KB (50 gz), CSS 90 KB, precache 2.88 MB |
| Engine speed (Node, level 8 sample) | `rebuild()` 5 ms, `applyRecipe()` 27 ms |

The engine is **not slow**. Do not spend the rewrite on speed, workers or incremental computation. The problems are correctness by repetition, silent failure, duplication and leaked responsibilities. Load-time weight (bundle, fonts, data fetch) is where performance work pays.

## 2. Audit findings

### 2.1 Engine (`src/engine`, 3.1k lines; `CharacterBuilder.js` alone 2,389)

**E1. Evaluation is string rewriting, not evaluation.**
- `bakeVariables` regex-substitutes `local.x` values into expression *source text*, quoting strings as `'${value}'` with no escaping. A value containing `'` breaks or alters the expression.
- `add` on a not-yet-resolved value builds a new source string: `` `$(${old} + ${new})` ``. Conditions are merged the same way: `` `$(${a} && ${b})` ``.
- "Not ready yet" is detected by `result.includes('$(')`; "depends on character data" by `val.includes('stats.') || val.includes('attributes.') || val.includes('meta.')`.
- Results are coerced after the fact: the strings `"true"`, `"false"` and anything numeric-looking become booleans/numbers, so types depend on content.
- Every failure path is `catch { break }` or `return null`. A typo in YAML produces a silently wrong sheet.

**E2. Ordering is solved by running everything several times.**
`rebuild()` = full compute, rebuild tree, full compute, validate, and if anything was pruned, compute, rebuild tree, compute again. `applyRecipe()` adds three more phases. `evaluateObject` loops up to 5 passes. There is no convergence check: the number of iterations is hard-coded, so a dependency chain one step longer than the author anticipated yields a wrong result with no error.

**E3. The "pipeline" is ordering heuristics.**
Five stages; `conditionTiming` is `'apply'` everywhere (dead config); effects are re-routed to an earlier stage by a regex on their target ("Smart Effect Routing"); within a stage `set` sorts before `add`; one stage evaluates only `tags`. Each of these exists to patch an ordering problem that a dependency-driven evaluator does not have.

**E4. Dead machinery.** No node in `data/` sets `priority`, `ignoreCondition` (as authored data) or `earlyEval`, yet `fieldPriorities`, `setFieldWithPriority`'s per-key "smart merge" and the priority sort all run on every rebuild. The `Meta` type and the `Extras` stage serve one remaining `Extra` node.

**E5. One tree object holds four things.** Library definitions, the user's selections, derived values (`visible`, `displayName`, evaluated `description`/`target`) and UI state (`expanded`) are all mutated in place on `propertyTree`. Consequences: `extractTreeState`/`reapplyTreeState`, `extractFilledSlots`/`reapplyFilledSlots` and `fillSlot` are three copies of the same slot-filling logic (they already differ: only two propagate `ignoreCondition`); `refreshTreeLabels` overwrites `node.description` and `node.target` with evaluated text, so the template is lost until the next structural rebuild.

**E6. The query language is implemented three times.** `helpers.evaluateBoolean`, `PropertyLibrary.findByTags` (set-algebra copy of the same parser) and `builderUtils.matchesSlotTagExpression`. The comparison-operator block is copy-pasted twice more.

**E7. The path resolver (`resolvePaths`, ~230 lines) hard-codes the mechanic schema** as if-chains: which keys fan out through `blocks`, which keys may be auto-created under which `pattern`, a `damage` pseudo-key. Numeric indices do not work, and `AGENTS.md` documents that as a rule for data authors instead of the resolver being fixed.

**E8. Game and language knowledge inside the engine.**
`IGNORED_ACTIVITY_IDS`; `getMaxSpellLevel` with class-name lists; `cleanSubclassName` with English and Spanish regexes (duplicated in `sheetUtils.js`); an English sentence ("Restore a X charge") generated in `applyProperty`; a `proficiencies.includes` monkey-patch installed with `defineProperty` in two places; form transformations that accept five hard-coded effect targets and silently ignore the rest; `roundDistancesInObject`, which regex-rewrites every string in the output (including prose) to multiples of 5 feet.

**E9. The output is not a finished value.** `characterData` still contains `$()` strings; `mechanic` is deliberately skipped by the evaluator. The UI finishes the job: 10 `new ExpressionEvaluator(...)` call sites outside the engine and `evaluateText()` during render. The engine's result cannot be snapshot-tested or rendered without the engine.

**E10. Silent data errors that exist today** (found by census, all ignored at runtime): two unsupported effect operations, a node type with no handler. See section 7.

### 2.2 App shell and state (`src/App.jsx`, 729 lines)

**A1. God component.** 20 `useState`s: engine lifecycle, navigation, persistence, theming, colour extraction, import/export, debug.

**A2. Mutable engine + shallow copies.** `setPropertyTree({ ...tree })` forces a render while every nested object keeps its identity and is mutated in place, so `memo`/`useMemo` downstream are either useless or stale.

**A3. The input debounce saves nothing.** `updateInput` rebuilds synchronously; only the React state copy is debounced 100 ms. The work is done, the screen just lags.

**A4. `setTimeout(syncState, 0)`** in three handlers to dodge an mdui dropdown unmount error. The cause (React removing a `<mdui-select>` during its own close event) is fixable at the component; the timer hides it.

**A5. Persistence is 15 raw `localStorage` call sites** on `saved_characters`: read-parse-modify-stringify each time, the sort comparator written four times, the summary object built in four places with four different field sets (imports lack `classId`/`subId`/`speciesId`). An effect rewrites the whole key on every tab change.

**A6. Failure is a blank page.** `if (loading) return null`; init errors are logged and swallowed, leaving `loading` true forever. No error boundary.

**A7. Samples.** 84 generated recipes are a 1.45 MB source file, a 260 KB chunk, and when enabled are copied into `localStorage` beside the user's characters and distinguished by id prefix.

### 2.3 i18n and mechanic formatting

**I1. The Spanish formatter is a fork.** `mechanicFormatterEs.js` (2,389 lines) is a hand-diverged copy of `mechanicFormatter.js` (2,054 lines); 42% of lines are identical. Every mechanic feature must be implemented twice; a third language means a third fork.

**I2. Regex translation.** `cleanEnglishPhrasesEs` rewrites English output into Spanish with ~230 `replace`/regex sites. On a lookup miss, `lookupMechanicText` evaluates each of 490 template keys to find one whose result matches, per text, per render.

**I3. Translations live in code.** `scripts/generateSpanishData.js` (540 lines) is a JS object of Spanish strings that *generates* `public/locales/es/data.json`, which is also committed. Dictionaries are scattered through utilities (`DAMAGE_TYPES_ES`, `CONDITIONS_ES`, `SENSES_ES`, `MOVEMENT_ES`, `ACTION_NAMES_ES`, `STATBLOCK_TRAITS_ES`) and 16 `lang === 'es'` branches in components. A module-level `setMechanicFormatterEsTranslations` global carries state into the formatter.

### 2.4 UI

**U1. `BuilderScreen.jsx` is 2,494 lines**: the wizard, the option grid, the stat slider, the portrait picker, AC maths (`formatAcCalculation`), and 200 lines of chip derivation, with an `options` memo ~280 lines long.

**U2. Builder steps are inferred by substring.** `STEP_DEFINITIONS.terms` classifies nodes by fragments of their ids (`'proficiency'`, `'order'`, `'fury'`, `'lunar'`, `'dreadallegianceo'`). Every new class option means editing a UI list, and a new id containing `order` lands in the wrong step.

**U3. CSS**: two global files, 4.1k lines, 220 `!important` (172 in `print.css`), no scoping.

**U4. Markdown at runtime.** `react-markdown` + `remark-gfm` (50 KB gz) are on the critical path to render bold text and bullet lists; the data uses `**`, `-`/`*` lists, and very little else.

### 2.5 Build, delivery, repository

**B1. mdui is imported whole.** `import 'mdui'` registers every component, which makes the 25 per-component imports below it redundant and the vendor chunk 349 KB.
**B2. Data pipeline is a side effect.** `vite.config.js` calls `bundle()` at import time, writing `public/db.json` (committed). No validation, no failure on bad YAML (`console.error` and continue). `js-yaml` ships to production for HMR and the debug drawer. The schema validators in `scripts/` are manual.
**B3. Fonts.** Five Google Fonts families (two full variable axes ranges plus Material Icons) load render-blocking from the network and are not in the service worker cache: offline, icons render as ligature text.
**B4. Dependencies.** `axios`, `cheerio`, `turndown` are unused. `sharp` is a script dependency listed under `dependencies`.
**B5. Repository.** 10 MB of third-party PDFs at the root (one looks like a purchased product; it should not be in a public repo at all), `activities_audit.md` (745 KB), `LUNAR_WILD_SHAPES.md` duplicated byte-for-byte in `docs/`, a committed `.pyc`, ~5k lines of one-off migration scripts (`overhaul*`, `fix*`, `applySpanish*`, `buildMysteryInc`), Vite template leftovers, `src/mdui-llms.txt`. Package is named `rpg-builder` v0.0.0. Deploy runs on push to `multilang` with no lint or test gate.

## 3. Target architecture

Principles: the engine is a pure library that runs in Node; data errors fail the build; one implementation per concept; state flows one way; no new runtime dependencies (the plan removes four).

Language: **TypeScript, strict**, for everything under `src/` and `tools/`. Types for nodes and mechanics are generated from `data/schema/*.json` so the schema stays the single source of truth.

```
data/                     unchanged
locales/<lang>/           authored translation data (ui, data, mechanic texts, grammar terms)
tools/data-compiler/      load -> validate -> normalize -> precompile -> emit; Vite plugin + CLI
src/
  engine/                 pure; no React, DOM, fetch, i18n
    expr/                 $(...) template parser, compile cache, scope
    query/                tag/selector boolean language: one parser, one AST
    selector/             effect target paths
    library/              indexed, read-only compiled data
    build/                selections -> expanded tree -> character (fixpoint)
    sheet/                fully resolved view model; activity resolution incl. upcast
    recipe/               recipe type, path addressing, share-code codec
    rules/                game constants that are currently scattered literals
  i18n/                   runtime (t, localize), mechanic IR renderers per locale
  storage/                character repository, preferences
  app/                    store, navigation, theme, error boundary
  features/               dashboard, builder, play, print, share, debug
  ui/                     shared presentational components
  styles/
tests/                    golden corpus, unit, visual
```

### 3.1 Data compiler (`tools/data-compiler`)

A Vite plugin exposing `virtual:aspida/db` (and the same code as a CLI for CI). Replaces `scripts/bundleData.js`, the `yaml-manager` plugin, runtime `js-yaml`, and the committed `public/db.json`.

1. Load all YAML. Duplicate top-level ids are an error.
2. Validate against `data/schema` plus structural rules the engine relies on: known node `type`, known effect `operation`, every `Reference` and slot target resolvable, every `resource:` naming a real resource.
3. Normalize into an internal compiled form (YAML untouched): arrays where the engine accepts scalar-or-array (`tags`, `extra`, `payloads`, `Reference.value`), default `name`/`description`, generated ids for id-less children using the exact current rule (camelCased name, else `child_<index>`), because recipes address nodes by those ids.
4. Pre-parse every expression template, tag query and effect target; a syntax error fails the build with file and line.
5. Emit a hashed JSON asset plus a tag index. Dev mode pushes recompiled nodes over HMR.

Compile-time parsing means the runtime never discovers a malformed expression, which is what allows the engine to throw instead of swallow.

### 3.2 Engine

**Expressions (`expr/`).** A template is parsed once into literal and `$(...)` segments. Each `$(...)` body is compiled once with `new Function` (the language is JavaScript and 2,510 strings depend on it; that stays) into `(ctx, local) => value`. `local` is passed as an argument, never spliced into source. A template that is exactly one expression returns the raw value; a mixed template returns a string. No post-hoc `"true"`/number coercion, except where golden tests prove a consumer depends on it, and then at that consumer. Runtime errors carry the node id and field and are collected into a `diagnostics` list on the result (surfaced in the debug drawer, asserted empty in tests).

**Queries (`query/`).** One parser producing one AST for `a AND (b OR c) NOT d`, comma-as-OR, implicit AND, `key>=value`, dotted paths. Two consumers: `matches(ast, node)` and `library.find(ast)` (tag-index prefilter, then `matches`). Replaces E6's three implementations.

**Selectors (`selector/`).** Effect targets parse into segments: key, `collection[query]`, optional `["substring"]` suffix. Mechanic fan-out (through `blocks`, pattern-gated keys, the `damage` alias) is driven by one table derived from `activityMechanic.schema.json`. Semantics must match today's, since 522 effects depend on them; numeric indices become supported as an addition.

**Build (`build/`).** Pure functions over immutable inputs:

```
buildCharacter(library, recipe, options) -> { tree, character, diagnostics }
```

- *State* is the recipe: selections and input values, nothing else. UI expansion state belongs to the builder feature. Derived flags are computed, not stored on shared nodes.
- *Expansion* turns definitions + selections into a resolved tree: references inlined, variables and `overwrite` applied through scope objects, slots multiplied by quantity, filled slots populated. One slot-fill function.
- *Computation* replaces the staged pipeline with lazily evaluated, memoized cells. Each scalar path (`stats.*`, `attributes.*`, `skills.*`, `saves.*`, `meta.*`) is a cell defined by its base property plus the ordered list of effects that target it; reading a cell evaluates its dependencies on demand, with cycle detection that reports the cycle. Collections (activities, resources, traits, statblocks) are assembled after scalars, then collection-targeted effects apply in document order with the existing set-before-add rule. This removes stage routing, the lazy substring sniffing, source-string `add` and the 5-pass loop.
- *The real circularity* (slot quantities and conditions depend on the character, which depends on filled slots) becomes an explicit loop: expand, compute, re-expand; stop when the tree shape and the set of valid selections are stable; throw after a fixed bound with a diagnostic. Today's fixed 2–3 repetitions become a checked fixpoint.
- *Validation/pruning* of selections (condition, prerequisite, uniqueness, slot match) is part of that loop and returns the pruned recipe, so the caller can persist it.
- Priority machinery is deleted (E4). If golden tests show any reliance on it, stop and report rather than re-add it.

**Rules (`rules/`).** `IGNORED_ACTIVITY_IDS`, max-spell-level-by-class, subclass tag suffix, speed/sense keys: one module of named constants. Distance rounding applies to the numeric movement and sense fields only, where the value is produced; if golden tests show prose depends on the string rewrite, keep that as a named, tested text transform in `sheet/`, not a blanket object walk.

**Sheet (`sheet/`).** `resolveSheet(character)` returns the complete view model the screens render: every string evaluated, no `$(`. `resolveActivity(activity, { slotLevel })` applies upcast then evaluates the mechanic. After this, nothing outside `src/engine` imports the expression evaluator. Subclass display-name cleaning and any other language-dependent text move to `i18n/`; the engine emits ids and raw names. The short-rest "Restore…" line becomes structured data (`{ resourceId, quantity }`) rendered by i18n.

**Recipe (`recipe/`).** Types, path addressing, and the codec moved as is (it is self-contained and fine). Add a decoder test corpus before touching it.

### 3.3 i18n

- `locales/<lang>/` holds authored JSON: `ui.json`, `data.json` (per-node `name`/`summary`/`description`), `mechanic.json` (the `$mechanic.texts` map), `terms.json` (damage types, conditions, senses, movement, abilities, actions, statblock traits, recovery codes). English `data.json` is derived from YAML by the data compiler; Spanish is authored and no longer generated from a script. The compiler reports missing and orphaned keys.
- Mechanic formatting splits in two. `describeMechanic(resolvedActivity)` is locale-free and returns an intermediate representation: an ordered list of typed clauses (attack, save, area, damage, condition with end rule, healing, modifier, trigger, text, upcast note) with resolved numbers. `render(ir, locale)` turns clauses into text using that locale's `terms.json` and a small grammar module (`en.ts`, `es.ts`: articles, gender/number agreement, word order). The 4.4k lines of twin formatters become one describer and two thin renderers.
- Free-text payloads: in 3b they are translated by English key through a map prepared once at load (exact key, then a precomputed index for templated keys) and `cleanEnglishPhrasesEs` is deleted, with any phrase it rescues becoming an explicit `mechanic.json` entry. In 3d (schema v2) about 60% of them become structured payloads rendered by the grammar modules, `$(summary)` payloads become `narrative` clauses, and the rest are keyed by stable id (`<activityId>:<path>`) with a source hash, checked by `i18n:check`.
- Components call `t`, `localize`, `term(kind, key)` and `formatMechanic`. No `lang === 'es'` in components.

### 3.4 App, state, storage

- **Store.** One `characterSession` module holding `{ recipe, result }` with immutable snapshots, exposed through `useSyncExternalStore` and selector hooks. Actions: `fillSlot`, `clearSlot`, `batchFill`, `setInput`, `loadRecipe`, `reset`. Each action produces a new recipe, runs `buildCharacter` (5 ms), publishes. No debounce, no `setTimeout`, no shallow-copy trick. Structural sharing is not needed at this size; selectors plus stable ids are enough.
- **Storage.** `characterRepository` is the only module that touches `saved_characters`: `list`, `get`, `upsert`, `remove`, `touchLastPlayed`, one `toSummary(character, recipe)` and one comparator. It validates on read and tolerates today's four summary shapes. `preferences` owns the other keys. Both degrade gracefully when storage throws.
- **Samples** are not persisted; the dashboard list is `repository.list()` concatenated with samples when the preference is on, and "save" on a sample forks it to a new id exactly as now. On first load, strip any `sample_`-prefixed entries left in `saved_characters`. Sample recipes ship as a compact JSON asset loaded on demand; the generator stays as a tool.
- **Navigation** stays a four-value view state (no visible change), owned by `app/navigation` instead of `App`.
- **Boot.** A real loading state, an error boundary with a readable failure screen, and a top-level `Suspense`.
- **mdui select fix.** Wrap `<mdui-select>` once in `ui/` so option changes are committed after the element's close event; remove A4's timers.

### 3.5 Features and UI

- `features/builder`: `BuilderScreen` (layout and step navigation only), `StepNav`, `OptionGrid`, `OptionCard`, `StatAllocator`, `PortraitPicker`, `InputPane`, with logic in plain modules: `steps.ts`, `optionChips.ts`, `slotMatching.ts`, `autoPick.ts`. AC and damage summaries come from `engine/sheet` helpers, not the screen.
- **Step classification** becomes an explicit, ordered, tested table in `steps.ts`: slot id or tag to step. Build the table by running the current heuristic over every slot in the library and freezing the result, then add a test that fails when a slot in the data has no step. That keeps behaviour identical now and turns U2's silent misfiles into a failing check. A `step:` field on slots would be cleaner still, but it is a schema change and is not part of this plan.
- `features/play`, `features/print`: one set of sheet components taking the resolved view model; print variants compose them instead of re-deriving.
- **Markdown**: replace `react-markdown` with a small renderer for the constructs the data actually uses, producing the same elements. Derive the construct list from the data in a test; gate the swap on visual tests. If any construct turns out to need a real parser, keep the library and lazy-load it instead.
- **CSS**: keep class names and computed styles; split the two globals into per-feature files plus `tokens.css`; put print rules in `@layer print` so the `!important`s can be removed by cascade order. No CSS framework, no CSS-in-JS.

### 3.6 Build and delivery

- Import only the mdui components used; drop `import 'mdui'`.
- Self-host fonts, subset to the weights and axes used, precache them; inline the icon subset or ship the icon font locally.
- Precache app shell + data; runtime-cache images as now.
- Remove `axios`, `cheerio`, `turndown`; move `sharp` and `js-yaml` to `devDependencies`.
- CI: typecheck, lint (zero errors), data compile, unit + golden tests, build, then deploy. Deploy branch unchanged unless the owner says otherwise.
- Budget to hold in CI: initial JS under 250 KB gz (today ~277 KB before the builder chunk), no render-blocking third-party requests.

## 4. Verification: how "nobody notices" is proven

Build this first, against the **current** code, before any refactor.

1. **Engine golden corpus.** For each of the 84 sample recipes, at every level from 1 to the cap, in both languages: snapshot `characterData` after resolving all remaining expressions the way the UI does today. Add the "all activities" debug character and a fuzzed set (random valid fills from `getSlotOptions`, seeded) to cover slots the samples miss.
2. **Formatter corpus.** For every Activity in the library and every statblock entry: `formatMechanic` output in `en` and `es`, at base level and each upcast level.
3. **Builder corpus.** For each sample, per step: the option ids offered, disabled reasons, and step/category assignment.
4. **Codec corpus.** Encoded strings for every sample from the current encoder, plus legacy Base64 and raw-JSON forms; a snapshot of real `saved_characters` shapes (all four summary variants).
5. **Visual baseline.** Playwright screenshots of dashboard, each builder step, play, and each print layout; `en`/`es`, light/dark, phone/desktop; print via `emulateMedia({ media: 'print' })`. Compare with zero-tolerance on layout, small tolerance on antialiasing.

Rule: the new implementation must reproduce corpora 1–4 exactly. Any intended difference goes in a reviewed `tests/golden/divergences.md` with the cause (expected entries: the section 7 defects, and anything the old engine got wrong through E1/E2).

## 5. Phases

Each phase ends green on section 4 and leaves `main`-quality code. Old code is deleted in the phase that replaces it.

| # | Phase | Outcome |
|---|---|---|
| 0 | Safety net and hygiene | Section 4 harness against current code; CI gate; repo cleanup (B4, B5); TypeScript and lint config. No behaviour change. |
| 1 | Data compiler | `virtual:aspida/db`, validation in CI, `public/db.json` and runtime YAML gone. Old engine consumes the compiled data. |
| 2 | Engine core | `expr`, `query`, `selector`, `library`, `build`, `recipe` with unit tests; old engine replaced behind a temporary adapter that yields the old `characterData` shape. Corpus 1 and 3 identical. |
| 3 | Sheet view model and i18n | `engine/sheet`, mechanic IR, locale renderers, authored locale files. Corpus 2 identical. Twin formatters, ES dictionaries in utils and the generator scripts deleted. Adapter from phase 2 deleted. |
| 3d | Mechanic schema v2 | Text fallbacks become structured payloads (duration, action, cast, rollModifier, damageReduction, damage timing, speed, restriction, light, sense, triggers, choice prompts); residual text keyed by id. EN corpus 2 identical; ES diffs reviewed per cluster. See `docs/v2/mechanic-schema-v2.md`. |
| 4 | App shell | Store, storage, navigation, boot/error states, mdui select wrapper. `App.jsx` reduced to composition. |
| 5 | Features | Builder, play, print decomposed; `steps.ts` table; markdown renderer. Visual baseline identical. |
| 6 | Delivery | mdui imports, fonts, CSS layering, PWA cache, bundle budget. |

Phases 2 and 3 are the risk; 4–6 are mechanical once the view model exists. Phase 2 should be done class by class against the corpus (start with a non-caster, then a full caster, then druid forms and warlock upcasting), not as one switch.

## 6. Delete list

- `src/engine/CharacterBuilder.js`, `pipeline.js`, `helpers.js`, `RpgEngine.js`, `ExpressionEvaluator.js`, `PropertyLibrary.js` (replaced by `src/engine/*`).
- `src/utils/mechanicFormatter.js`, `mechanicFormatterEs.js`, `statblockFormatter.js`, `sheetUtils.js`, `builderUtils.js`, `cardUtils.jsx` (split into engine/sheet, i18n, features).
- `src/data/sampleCharacters.js`, `mysteryIncGang.js` (become on-demand JSON assets).
- `scripts/bundleData.js`, `generateSpanishData.js`, `applySpanishMechanicTranslations.js`, `extractLocaleData.js`, `overhaul*.mjs`, `fix*.py`, `buildMysteryInc.mjs`, `__pycache__`; validators fold into the data compiler; `generateSamples`, `optimize-images`, `generateLunarReference` move to `tools/`.
- `public/db.json`, `public/locales/en/data.json` (generated at build), `public/vite.svg`, `src/assets/react.svg`, `src/mdui-llms.txt`.
- Root: both PDFs, `activities_audit.md`, `level-10-upgrade.md`, the duplicate `LUNAR_WILD_SHAPES.md`.
- `.agents/AGENTS.md` section 3's "numeric indices are broken" guardrail once selectors support them; renumber the sections.

## 7. Decisions needed from the owner

**Resolved:** 1 → `set`, 2 → `set` (with structured events), 3 → `Folder`, 4 → converted to `Effect`. Kept for the record. Each was a silent no-op, so fixing or keeping them changes nothing users see unless you choose the fix.

1. `data/classes/subclasses/paladin/oathOfGenies.yml:109` uses `operation: override`. Not an engine operation; the effect does nothing. Make it `set`, or delete it?
2. `data/feats/general/polearmMaster.yml:18` uses `operation: merge`. Same situation.
3. Seven familiar option files under `data/statblocks/companions/familiar/familiarOptions/` are `type: Feature`, which no handler knows; they work only because unknown types are traversed like folders. Rename to `Folder`, or should the compiler accept `Feature` as an alias?
4. `data/feats/general/charger.yml:15` is the last `type: Extra`. `AGENTS.md` already says to convert these to `Effect`. Converting it lets the Extras code path be deleted outright; otherwise the new engine keeps a small Extra-to-Effect desugaring step in the compiler.

Until answered, the compiler treats 1–3 as warnings and desugars 4, preserving today's behaviour.

Also for the owner, outside the code: the PDF `3366805-WS_Prefab_Templates.pdf` looks like a purchased product. Removing it from the tree does not remove it from git history; if the repository is public, decide whether history needs rewriting.

## 8. Explicitly out of scope

- Any change to YAML content or schema beyond the approved amendments listed at the top.
- URL routing, undo/redo, cloud sync, new languages (the design makes each cheap; none is included).
- Web workers or incremental recomputation for the engine (5 ms does not justify them).
- Replacing mdui or React.
