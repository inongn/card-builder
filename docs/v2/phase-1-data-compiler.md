# Phase 1: data compiler

Goal: YAML is compiled and validated at build time; the app never parses YAML at runtime; bad data fails CI. **Zero behaviour change**: the old engine keeps consuming exactly the same array it gets from `public/db.json` today.

## Deliverables

`tools/data-compiler/` (TypeScript, runs under Node via `tsx` or compiled with `tsc` — choose one and wire it consistently for both the Vite plugin and the CLI):

- `load.ts` — walk `data/` (skip `data/schema`), parse each `.yml` with the `yaml` package (eemeli/yaml, devDependency) so every node has a source range. Top-level id fallback = file basename, exactly as `scripts/bundleData.js` does. File order must equal bundleData's (`fs.readdirSync` order, depth-first) so the emitted array is identical.
- `validate.ts` — diagnostics `{ severity: 'error'|'warning', file, line, nodeId, message }`:
  - errors: YAML parse failure; duplicate top-level id; node `type` not in the known set (`Folder, Reference, Slot, Input, Stat, Attribute, Skill, Save, Resource, Activity, Effect, Statblock, Trait, Form, Meta, Extra`); Effect `operation` not in (`set, softSet, add, push, replace, remove, delete`); Reference target id not found; `mechanic` blocks failing `data/schema/activityMechanic.schema.json`; statblock entries failing `statblockEntry.schema.json` (use `ajv`, devDependency; port the logic of `scripts/validateActivities.js` and `scripts/validateStatblocks.js`, then delete those two scripts).
  - every `$(...)` body must parse as a JavaScript expression (`new Function('return (' + body + ')')` inside try, or acorn if you prefer — devDependency only). Template splitting must use the same balanced-paren scan as `ExpressionEvaluator.evaluate`.
  - every Slot `target`/`tags` query and every `Effect.target` must tokenize/parse with the current grammar (boolean AND/OR/NOT, parentheses, commas as OR, `key<op>value` comparisons, dotted paths; effect targets: dot segments, `name[query]`, optional trailing `["substring"]`). Skip strings containing `$(` (dynamic, checked at runtime).
  - warnings: Activity `resource:` that names neither a Resource id in the library nor a known slot-resource pattern (look at how resources are matched in the UI before deciding what counts as known; if unclear, make it a warning and list them in your report).
- `emit.ts` — produce the exact array `bundleData.js` produces today. Acceptance test: deep-equal (and byte-equal after `JSON.stringify`) to the output of the old `scripts/bundleData.js` run on the same data. Then delete `scripts/bundleData.js`.
- `vite-plugin.ts` — Vite plugin `aspidaData()`:
  - resolves virtual module `virtual:aspida/db` exporting `export default '<url of the db json>'`.
  - build: compile once in `buildStart`, fail the build on any error diagnostic (print all diagnostics with file:line), `emitFile({ type: 'asset', name: 'db.json', source })` so it gets a content hash; the virtual module returns the hashed URL (use `import.meta.ROLLUP_FILE_URL_<ref>`).
  - dev: compile on server start, serve the JSON from a middleware at a stable URL under the base path; on change to any `data/**/*.yml`, recompile (incrementally per file is nice but full recompile is fine at this size: measure), print diagnostics, and if the compile succeeds send `server.ws.send({ type: 'custom', event: 'aspida:data-update', data: { nodes: [<top-level nodes from the changed file>] } })`. On compile error, send an error overlay (`server.ws.send({ type: 'error', err })`) instead.
  - PWA: make sure the hashed db asset is precached (globPatterns already include json; verify in the generated `sw.js`).
- `cli.ts` — `npm run data:check` prints diagnostics and exits 1 on errors; `npm run data:emit -- <out>` writes the JSON (used by Node tools such as `tools/golden` and `scripts/generateSamples.mjs`, which today read `public/db.json`; update them to call the compiler API or the emit command instead).

## App changes (minimal)

- `vite.config.js`: remove `bundle()` import/call and the `yaml-manager` plugin; add `aspidaData()`.
- `PropertyLibrary.loadFromData()`: fetch the URL from `virtual:aspida/db` instead of `${BASE_URL}db.json`. Replace `reloadProperty(id, content)` (runtime js-yaml) with `replaceProperty(node)` taking an already parsed node, preserving the same tag-index cleanup.
- `App.jsx` HMR handler: listen to `aspida:data-update`, call `replaceProperty` for each node, then do exactly what it does today (initialize + applyRecipe + syncState). Remove the unused `jsyaml` import from App.jsx if it is unused.
- `public/db.json`: delete from git and add to `.gitignore` (nothing writes it any more). Keep `js-yaml` only if the debug drawer/property explorer still need it to *display* YAML (they are lazy chunks); confirm in `vite build` output that js-yaml is not in the main chunk.
- `tools/golden` producers must load data through the compiler, not `public/db.json`.

## Acceptance

- `npm run data:check` passes on current data (if it finds real errors in data, do NOT edit data: report them with file:line).
- Emitted array identical to the old bundle (test in `tests/unit` or a script).
- `npm run golden:check`, `npm run lint`, `npm run typecheck`, `npm run build` pass; `npm run visual:check` passes.
- Introduce one deliberate YAML error in a scratch copy and show the build fails with file:line; revert.
- Main chunk no longer contains js-yaml (report chunk sizes before/after).
