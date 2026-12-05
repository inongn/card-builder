# Phase 2: engine

Read `docs/REARCHITECTURE.md` §2.1 and §3.2 first. This file is the implementation contract.

All new code is TypeScript under `src/engine/`, strict, no React/DOM/fetch/i18n imports, runs in Node. Unit tests with Vitest under `tests/unit/engine/`. The oracle for behaviour is the golden corpus (`npm run golden:check`) produced from the legacy engine in `src/engine/*.js` (legacy files stay untouched until step 2f).

## Sub-steps

| Step | Module | Owner gets | Depends on |
|---|---|---|---|
| 2a | `src/engine/query` | parser + matcher + library find | — |
| 2b | `src/engine/expr` | template compiler/evaluator | — |
| 2c | `src/engine/selector` | effect target parse + resolve | 2a |
| 2d | `src/engine/library` | compiled, indexed library | Phase 1 |
| 2e | `src/engine/build` + `src/engine/recipe` + `src/engine/rules` + compat facade | the builder | 2a–2d |
| 2f | delete legacy engine | | 2e green |

2a/2b/2c build new modules with parity tests against the legacy functions; they do not rewire legacy code.

---

## 2a. Query language (`src/engine/query`)

One grammar, today implemented three times (`helpers.evaluateBoolean`, `PropertyLibrary.findByTags`, `builderUtils.matchesSlotTagExpression`) plus the matcher inside `CharacterBuilder.resolvePaths`.

- `parseQuery(src: string): QueryAst` — tokenization identical to legacy: `(`/`)` padded, `,` → `OR`, split on whitespace. Grammar (legacy precedence, keep it exactly): expression = term (`OR` term)*; term = factor ((`AND` factor) | (`NOT` factor → and-not) | factor → implicit and)*; factor = `(` expression `)` | `NOT` factor | atom. Keywords case-insensitive. Atoms: comparison `key(>=|<=|>|<|=)value` (value quotes stripped), dotted path (`movement.fly`), or bare token. Missing tokens behave as legacy (empty factor → false/empty set).
- `matchQuery(ast, item, opts)` for collection items (legacy `resolvePaths` matcher semantics: comparisons with numeric coercion, `=` on arrays = some, `type=` defaulting to `damage` when `dice` present, bare token = id equals or tags includes, id arrays, special token `weaponMastery` reading `attributes.weaponMastery`, optional evaluation of `$(...)` in id/tags via an injected evaluator).
- `findInLibrary(ast, index)` for library nodes (legacy `findByTags` semantics: set algebra, `NOT` as complement of all ids, comparisons and dotted paths against node fields, bare token = tag index ∪ id).
- Keep the two match semantics separate functions over one AST; do not merge their behaviour.
- Tests: parity over every Slot `target`/`tags` string and every `[...]` query inside Effect targets in the data (`library.findByTags` result id sets must be identical), plus hand-written edge cases.

## 2b. Expressions (`src/engine/expr`)

- `parseTemplate(src): Template` — split into literal and `$(...)` segments using the legacy balanced-paren scan. Nested `$(` inside an expression body: legacy evaluates innermost-first by text rewriting; find every occurrence in the data (`grep -rn '\$([^)]*\$(' data`) and support exactly those shapes.
- Compile each body once: `new Function('ctx', 'local', 'h', 'with (ctx) { return (' + body + ') }')` is NOT allowed (sloppy-mode `with`). Instead compile with the legacy parameter list (`stats, attributes, meta, skills, saves, activities, progression, local, formatBonus, formatObject, capitalize, formatDice, mechanic`) and pass values; `local` is the scope object passed as an argument. Cache by body text.
- `evaluate(template, ctx, local): unknown` — single-expression template returns the raw value; mixed template returns a string; `null` interpolates as `""`. Errors and `undefined`/`NaN` results produce an `EvalFailure` value (not an exception, not a silent string) carrying node id/field when provided; the caller decides.
- Legacy coercion (`"true"` → true, numeric-looking strings → number) lives in one exported function `legacyCoerce` used only where 2e's parity requires it; document each call site.
- `progression(...)` and `maxLevel` semantics identical to legacy (`getMaxSpellLevel` moves to `src/engine/rules` as data-driven constants; same results).
- Bare `local.x` outside `$()` (legacy `evaluate` handles strings containing `local.` with no `$`): support it.
- Tests: for every expression string in the data, evaluate against contexts taken from a few built sample characters with both legacy `ExpressionEvaluator.evaluate` and the new evaluator (after legacy coercion) and require equal results whenever legacy produced a fully resolved value. Report the cases where legacy left text unresolved.

## 2c. Selectors (`src/engine/selector`)

- `parseTarget(src): Target` — segments: plain key, `name[query]` (query parsed by 2a), and optional trailing `["substring"]` (legacy extracts it before evaluating; keep that order).
- `resolveTarget(target, root, { createMissing, matchItem }): Array<{ parent, key }>` — port legacy `resolvePaths` semantics. Encode the mechanic fan-out rules (which keys fan out through `blocks`, which keys can be auto-created under which `pattern`, payload keys, the `damage` alias, `damageType`/`dice` filters) as one declarative table in `selector/mechanicRules.ts` derived from `data/schema/activityMechanic.schema.json`; the table is the only place that knows the mechanic shape.
- Add numeric index support (`blocks.0`, `payloads.1`) as an extension; no data uses it today.
- Tests: for every Effect target in the data, on built sample characters, the set of `(parent object identity path, key)` resolutions must equal legacy's, both with and without `createMissing`. Compare by JSON path of the parent, not identity.

## 2d. Library (`src/engine/library`)

- Built from the Phase 1 compiler output. Read-only (`Object.freeze` in dev). Indexes: by id, by tag, all ids. Exposes `get(id)`, `find(queryAst)`, `all()`.
- Normalization happens here (not in YAML): see REARCHITECTURE §3.1 step 3. The generated-id rule for id-less children must equal `CharacterBuilder.processChildren` (camelCase of name, else `child_<index>`), because recipes address nodes by those ids.
- `replace(nodes)` for dev HMR.

## 2e. Build (`src/engine/build`, `src/engine/recipe`, `src/engine/rules`)

Public API:

```ts
buildCharacter(lib: Library, recipe: Recipe): BuildResult
// BuildResult = { tree: ResolvedTree, character: Character, recipe: Recipe /* pruned */, diagnostics: Diagnostic[] }
getSlotOptions(lib, result, slotPath): SlotOption[]
```

State is the recipe only. Everything else is derived and immutable from the caller's point of view.

### Expansion — `expand(lib, recipe, prevCharacter) → ResolvedTree`
Port `processChildren`, `fillSlot` and `reapplyFilledSlots` semantics into ONE function, top-down: variables evaluated against `prevCharacter` (merge inherited), `overwrite` (including `variables.*` keys and tag merging, and the Slot/Reference exception), Reference flattening with condition merging (`ignoreCondition` rules), slot multiplication with `slotIndex` and `"<name> #n"` display names, filled slots populated from `recipe.slots` by logical path (id + slotIndex equality, root step stripped exactly as legacy), slot `overwrite` propagated to fill children, slot `ignoreCondition` propagated to fill children, inputs from `recipe.inputs` by logical path. Conditions are kept as a list of `{ template, scope }`, never concatenated into strings.

### Visibility and collection
Port `syncVisibility` and `collectAllProperties` (visibility pruning rule: invisible non-Folder/non-Slot nodes are skipped with their subtree). Visibility is computed against `prevCharacter`.

### Computation — `compute(collected) → Character`
Scalar roots are cells keyed by the first two path segments (`stats.dex`, `attributes.spellcasting`, `skills.arcana`, `saves.wisdom`, `meta.level`, …). A cell's contributions are, in this order (this reproduces legacy stage + sort order; verify against the corpus):
1. definitions (Input → `meta.<lowercased id>` and raw id; Meta; Stat score/mod; Attribute at `attributes.<target || id>`; Skill/Save fields; slot metadata `meta.species/speciesId/background/backgroundId/class/classId/sub/subId` from filled slots — port `syncSlotMetadata` and `cleanSubclassName` into `rules`), and `set`/`softSet` Effects whose target has no `[`, in tree order;
2. other Effects (`add`, `push`, `replace`, `remove`, `delete`) whose target has no `[`, in tree order.

Building a cell applies its contributions to a structure whose leaves are lazy thunks `{ template, scope }`; a contribution's merged condition is evaluated when the cell is built (reading other cells lazily). Leaf values are evaluated on first read and memoized. `add` on a leaf composes thunks (numeric add; `"N feet"` strings add as legacy does). `set` of an object into an existing object merges keys (legacy smart-merge with all priorities 0); `null` deletes. Reading a cell while it is being built is a cycle: record a diagnostic naming the cycle and use `undefined`.

Expression context `ctx` = lazy proxies over the cells (`stats`, `attributes`, `meta`, `skills`, `saves`) plus `activities` (the collection list as built so far — only one expression in the data reads it; check what legacy gives it at that point). Proxies must support `Object.entries/keys` (used by `formatObject`).

Collections after scalars: Content-stage nodes (Resource, Activity, Statblock, Trait) in tree order with conditions, appended with legacy rules (`IGNORED_ACTIVITY_IDS` and other constants move to `rules`; activity defaults; duplicate-id skipping except weaponAttack; tags evaluated on append). Then "late" effects in legacy order (all Effects with `[` in the target, and all whose root is a collection), applied with the selector module on the materialized structure — including the `Resource.sr` short-rest extra (emit it as legacy does for now; Phase 3 turns it into structured data) and `Extra` nodes (none remain in data after the fix in d62cc52; keep a desugaring to the equivalent push Effect in the library loader and a diagnostic, or drop the type and make the compiler reject it — prefer the latter).

Form transformations: port the legacy branch into `build/forms.ts`; unsupported targets produce a warning diagnostic instead of being ignored silently.

Final: materialize every cell into plain values; remaining unevaluable templates are emitted as their source text (legacy-compatible) AND produce a diagnostic. Activity/statblock/trait fields that legacy left as templates for the UI (notably `mechanic`) stay templates in Phase 2; where legacy baked `local.*` into them, keep a single `bakeLocalsForLegacyUi()` helper in `build/legacyBridge.ts`, marked for deletion in Phase 3. Distance rounding: port `roundDistancesInObject` into `rules/distance.ts` and apply at the same point; Phase 3 narrows it.

### Fixpoint — replaces legacy `rebuild`/`applyRecipe` pass counts
```
prev = emptyCharacter()
for i in 0..MAX_ITER (8):
  tree = expand(lib, recipe, prev); vis = visibility(tree, prev); char = compute(...)
  pruned = validateSelections(tree, char)   // port collectInherentIds + validateAndPruneSlotsRecursive
  if pruned != recipe: recipe = pruned; prev = char; continue
  if fingerprint(tree, vis) == previous fingerprint and charFingerprint stable: return
  prev = char
throw/diagnostic 'did not converge' with the differing paths
```
The pruned recipe's ordering must equal legacy `getRecipe()` (DFS over the tree: inputs and filled slots).

### Compat facade (temporary)
`src/engine/compat/LegacyCharacterBuilder.ts` implements the legacy `CharacterBuilder` public surface used by the UI (`initialize, applyRecipe, getRecipe, fillSlot, clearSlot, updateInput, rebuild, getPropertyTree, getCharacterData, getSlotOptions, getSlotTagExpression, getSubclassName, library`) on top of `buildCharacter`, producing the legacy tree shape (`displayName`, `filled`, `visible`, `expanded: true`, `slotIndex`, `variables`, children…) and the legacy `characterData` shape (including `proficiencies.includes`). Slot paths may be numeric or logical, as legacy `_resolveNode` accepts. It is deleted in Phase 4 when the store replaces it.

### Acceptance for 2e
- Golden producer `tools/golden/producers/v2.mjs` (through the facade) and `npm run golden:check` green with `producer.mjs` switched to v2. Every remaining difference is either fixed or listed in `tests/golden/allowed-diffs.json` with a concrete reason, and I (PM) approve each entry. Expected allowed categories: (a) raw `mechanic` template text where the formatter corpus proves identical rendering; (b) cases where legacy did not converge (prove by running legacy `rebuild()` once more and showing it changes).
- `buildCharacter` has zero error diagnostics on all samples and fuzz recipes.
- Perf: `buildCharacter` for a level-8 sample ≤ 10 ms in Node (legacy `rebuild` ≈ 5 ms, `applyRecipe` ≈ 27 ms).
- Work class by class: get one martial sample green first, then a full caster, then druid (forms) and warlock (upcast), then everything.

## 2f. Delete legacy
Switch `App.jsx` to the facade, delete `src/engine/{CharacterBuilder,ExpressionEvaluator,PropertyLibrary,pipeline,helpers,RpgEngine}.js`, move the few helpers the UI imports (`formatBonus`, `splitDescription`, `ExpressionEvaluator` used by UI files) to their new homes (UI evaluation goes through `src/engine/expr` until Phase 3 removes it), drop them from `LEGACY_FILES` in eslint config. Golden and visual checks green.
