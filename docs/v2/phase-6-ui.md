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
