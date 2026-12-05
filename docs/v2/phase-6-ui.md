# Phase 6: UI layer

Goal: bring the UI layer up to the same standard as the engine, with **no visible change** apart from routing. The visual suite (23 tests) and the golden corpus (375 files) must stay identical at every step.

Stack decision: keep React 19, Vite, mdui 2 and the `app/store.ts` store. No new runtime dependencies.

## Steps

| Step | Scope | Owner |
|---|---|---|
| U1 | Foundation: fold `src/screens`, `src/components`, `src/context`, `src/utils`, `src/data` into `src/features/*`, `src/ui`, `src/app` (or `src/assets` for artwork data). Type the mdui elements for JSX (`src/ui/mdui.d.ts`, `IntrinsicElements`). Convert `src/app`, `src/ui`, `src/i18n` and any moved non-feature modules to TS/TSX. | 1 agent |
| U2 | Per feature, in parallel and with disjoint files: convert to TSX with typed props; tidy imperative code (manual listeners, `querySelector`, timers); CSS cleanup of that feature's stylesheet (drop `!important` where cascade layers make it unnecessary, move static inline styles into classes). Areas: **builder** (`features/builder`, `builder.css`); **sheet + play** (`features/sheet`, `features/play`, `sheet.css`, `play.css`); **print + dashboard + dialogs + debug** (`features/print`, dashboard, export/import dialogs, debug drawer, property explorer, `print*.css`, `dashboard.css`, `dialogs.css`, `debug.css`). | 3 agents |
| U3 | Store migration: screens read stores and actions directly; `app/views` shrinks to a route table. `base.css`/`tokens.css` cleanup. Then routing. | 1 agent |

## Routing (U3)

Hash routes. GitHub Pages and the offline PWA need no server rewrite, and a refresh always loads `index.html`.

| Route | View |
|---|---|
| `#/` | dashboard |
| `#/builder/<step>` | builder for the session's character; `<step>` is the selected category |
| `#/play/<id>` | play sheet of saved or sample character `<id>` |
| `#/print/<id>` | print view of `<id>` |

- `app/navigation` stays the single source of truth; it syncs with `location.hash` in both directions. View changes push a history entry. Step changes inside the builder replace the current entry, so the browser history isn't flooded.
- The back button works between views. Dialogs and the debug drawer are not in history.
- Refresh restores the view. A saved or sample `<id>` is loaded from the repository or the sample list. The builder's unsaved draft (recipe plus `builderSource` and `isNewCharacterCreation`) is kept in `sessionStorage` and restored. An unknown id or a missing draft falls back to the dashboard (replace, not push).
- Boot with no hash is the dashboard, so the visual suite's entry points don't change.
- Deliberate behaviour change: back, refresh and deep links now work. Any visual-suite change must be limited to this and reviewed.

## Gates (every step)

`npm run lint`, `npm run typecheck`, `npm test`, `npm run data:check`, `npm run i18n:check`, `npm run samples:check`, `npm run golden:check`, `npm run build`, `npm run budget`, `npm run visual:check`. Golden and visual must stay identical.

## Outcome (U3)

**Store migration.** Screen components read the stores and call actions themselves (`DashboardScreen`, `PlayScreen`, `PrintScreen`, `BuilderScreen` and `DebugDrawer` take no props). `app/views.tsx` is a view table plus the lazily mounted overlays. Leaf components stay prop-driven. `features/print/sheetApi.ts` is gone (sheet is typed); `ExportRequest.character` is `Character | null` and `openExport()` no longer takes a subject (nothing used it). `useFlash` and `useElementEvent` moved to `src/ui/`.

**Shared CSS.** `base.css` keeps `!important` only on the utility classes (`.col-span-full`, `.mobile-hidden`, `.desktop-hidden`) and the reduced-motion block; the rest wins by layer order, and mdui's shadow DOM does not fight the outer document styles. The builder's counter-`!important`s on `mdui-list-item.card-vertical-item` are gone. `print-overrides.css` lost its `.card-container` rule (the sheet.css overflow is plain now); the activity-row background rule stays because `sheet.css` still holds that fill with `!important` (see leftovers). `AppBoot` inline styles are classes in `base.css`. Declarations with `!important` across `src`: 33 to 14 (base 21 to 6, builder 3 to 0, print-overrides 2 to 1; print 4 and sheet 3 unchanged).

**Routing.** `app/router.ts` (pure parse/format, `createRouter` over an injectable browser/history, builder draft storage) and `app/startRouting.ts` (wiring, started from `boot()` once the engine is attached, so the first render already shows the restored route). Decisions:

- The navigation store stays the source of truth. Store changes are mirrored with `history.pushState`/`replaceState` (not `location.hash`, so there is no feedback loop); `popstate`/`hashchange` drive the store back. A view change pushes; any other route change (the builder step) replaces. Only the hash is touched, so the site's base path does not matter.
- An empty hash boots to the dashboard and the URL is left alone. Unknown id, unparsable hash, or `#/builder/..` with no draft: dashboard, with the entry replaced by `#/`.
- Entries the router creates carry `{ entry: n }` in `history.state`, and the router remembers which view the previous entry was. The in-app back arrows (`navigateBack`: builder to `builderSource`, play to dashboard, print to play, and after delete) call `history.back()` when the previous entry is that view, and otherwise navigate (push) as before. After a refresh that memory is gone, so the arrows push; the browser back button always works.
- `#/play/<id>` and `#/print/<id>` resolve from stored characters, then samples (loaded on demand, independent of the "show samples" preference; a removed sample is unknown). If the session already holds that character it is kept as is, so the builder's unsaved edits are still shown after back.
- The builder draft (`recipe`, `builderSource`, `isNewCharacterCreation`, `loadedCharacterId`) is mirrored to `sessionStorage` (`aspida_builder_draft`) while the builder is open and removed when it is left.
- The builder used to force the `origin` step in a mount effect; `navigate('builder')` and `newCharacter` now set it in the store, so a restored step survives.
- Tests: `tests/unit/app/router.test.ts` (parse/format round trip, push/replace, back/forward, restore, fallbacks, drafts) and `tests/visual/routing.spec.js` (plain assertions, own `routing` project in `playwright.config.js`, no screenshots).

**Leftovers.** `sheet.css` still holds the `.inner-card, .pseudo-card, .activity-sheet-item` fills (and `.pseudo-card.active`) with `!important`, which is why `print-overrides.css` exists; removing them means reordering the row/hover rules and re-reviewing screenshots. Deleting a character leaves `loadedCharacterId` set, so browser-forward into the old builder entry of a deleted character shows the builder with that recipe. `#/play/debug_all_activities` (the debug view) cannot be restored and falls back to the dashboard.
