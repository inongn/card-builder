# Phase 4: app shell

Scope: `docs/REARCHITECTURE.md` section 3.4. `App.jsx` becomes composition; state, storage, navigation and boot move to `src/app/`.

## Decisions

- **Store primitive.** `src/app/store.ts`: `createStore(initial)` (`getState`, `setState`, `subscribe`) and `useStoreSelector(store, selector)` over `useSyncExternalStore`. State is replaced, never mutated; selectors return existing references or primitives.
- **characterSession.** `createCharacterSession()` owns `{ ready, recipe, character, tree, revision }`. Actions are synchronous: `fillSlot`, `clearSlot`, `batchFill` (one rebuild), `setInput`, `loadRecipe`, `reset`, plus `showCharacter` (debug override of the displayed character) and `refresh` (dev HMR). No debounce, no timers.
  The engine behind it is still the compat facade (`LegacyCharacterBuilder`): slot addressing (numeric tree paths plus logical paths) and the legacy `characterData` / property-tree shapes are what the builder components consume. The facade replaces its `characterData`/tree objects on every rebuild, so snapshots are naturally immutable and no shallow copy is needed. The engine is injected (`attach`), so tests use a fake engine.
- **characterRepository.** Sole owner of `saved_characters`. Memory-first: the validated, sorted list is cached; writes persist best-effort, so a throwing `localStorage` degrades to an in-session list. `toSummary` and `compareSummaries` are the only summary builder and comparator. Reads validate (drop entries without a usable id or recipe, normalise missing fields), strip leftover `sample_*` entries, and keep a raw backup of an unparsable blob under `saved_characters_backup`.
- **preferences.** Typed accessors for `sample_characters_enabled`, `use_activity_sheet`, `print_layout_mode`, `extracted_color_<url>` and the new `sample_state`. `aspida_locale` stays in `i18n.jsx` (Phase 3 area).
- **Samples** are never written to `saved_characters`. `app/samples.ts` lazily fetches `data/sampleCharacters.json` (a hashed, precached asset) when enabled and merges summaries into the dashboard list. Per-sample state that used to live in the persisted copies (last played, removed ids, "since" timestamp) lives in `sample_state`; legacy leftovers are migrated into it on first load. Saving a sample still forks it to a new numeric id.
- **Navigation / session context** (`app/navigation.ts`): `view` (dashboard | builder | play | print), `builderSource`, `selectedCategory`, `loadedCharacterId`, `isNewCharacterCreation`.
- **Actions** (`app/actions.ts`): newCharacter, openSaved, save, deleteSaved, import, sample toggles, debug all-activities. The former `App` handlers, written against the stores.
- **Boot** (`app/boot.js + AppBoot.jsx`): one memoised boot promise (library, builder, attach, HMR) consumed with `use()` under a top-level `Suspense` with a real loading state; `ErrorBoundary` shows a readable failure screen with a reload button. Data HMR (`aspida:data-update`) is wired in boot.
- **mdui select.** `src/ui/MduiSelect.jsx` commits value changes after the element's `closed` event (immediately if the menu was not open). `PropertyExplorer` (the only `<mdui-select>` user) uses it. The three `setTimeout(syncState, 0)` and the input debounce are deleted.

## Migration order

1. store, storage, repository, preferences + tests.
2. session + tests.
3. navigation, samples, actions, theme hooks.
4. boot, error boundary, MduiSelect.
5. rewrite `App.jsx`; wire DebugDrawer (clear via repository) and PrintScreen (preferences).
6. gates, headless browser run.

## Touched outside `src/app`, `src/ui`

`PropertyExplorer.jsx` (MduiSelect), `DebugDrawer.jsx` (clear action instead of direct `localStorage`), `PrintScreen.jsx` (preference accessor). Nothing in cards, `engine/sheet`, `i18n` or `sheetUtils`.

## Left for Phase 5

Components still receive `characterData`/`propertyTree` in the legacy shape and `(path, propertyId, logicalPath)` slot addressing from the facade. Deleting `engine/compat` requires moving the builder to the new tree and logical-path addressing only.
