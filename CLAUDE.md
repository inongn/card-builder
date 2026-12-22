# Aspida (card-builder)

D&D 2024 character builder and play sheet. React 19 + Vite + TypeScript + mdui 2. Rules data is YAML in `data/`; strings are in `locales/{en,es}/{ui,data,terms}.json`. Live at https://inongn.github.io/card-builder/.

## Workflow

- Trunk-based. `main` is the only long-lived branch, and every push to it deploys to GitHub Pages once CI passes (`.github/workflows/deploy.yml`). Do work on short-lived branches and merge into `main`.
- Pushing or merging to `main` needs the owner's go-ahead for each batch.
- Don't rewrite git history (no force pushes, no rebasing published branches). Old branches are kept as `archive/*` tags.
- Log any bug you find in `docs/known-bugs.md`. Fix it only when the owner says so, and remove the entry when the fix lands.

## Checks

Run before every commit: `npm run lint`, `lint:css`, `typecheck`, `test`, `data:check`, `i18n:check`, `samples:check`, `golden:check`, `build`, `budget`.

- `golden:check` and `samples:check` compare against files in the repo. When a data change is intended, run `golden:generate` / `samples:generate` and commit the result.
- Visual tests (`tests/visual`) must render in the pinned Playwright image to match the baselines. `npm run visual:check` / `visual:update` run that image with podman or docker. Without a container runtime, let the CI `visual` job check them. CI runs it on every push, and a failure blocks the deploy.
- `npm run rules:check` tests the Firestore access rules (`firebase/firestore.rules`) in the local emulator; it needs Java 25. Run it when the rules or `src/app/sync/` change. CI always runs it.
- Player codes are credentials and this repository is public: never commit one.
- Print output must stay identical unless the owner asks for a print change. To check, build before and after and compare print-media screenshots.

## Owner decisions (don't reverse these)

- The activity sheet is the only play and print view. The card view is gone.
- The debug panel stays in the menus for everyone. Keep it lean.
- No legacy compatibility: no pre-v2 sample migration, no old share-code decoders.
- Activities have short summaries or mechanic text, not long prose descriptions.
- CSS uses tokens only (`src/styles/tokens/`); stylelint rejects magic numbers. Collect off-scale values as "normalization candidates" for the owner instead of adding them.
- M3 Expressive redesign (approved 2026-12-05):
  - The dashboard is a grid at large widths.
  - Play has Sheet, Actions and Allies tabs. Export and Delete are in the play menu.
  - The sheet is always compact.
  - Don't change the information architecture: keep resource icons, plain slot markers, and grouping by activity time.
  - Print is out of scope for the redesign. Per-character tint is undecided.
- When something is vestigial, propose dropping it rather than polishing it.

Design notes: `docs/v2/md3e-redesign.md`. Architecture: `docs/REARCHITECTURE.md`. Authoring data: `docs/authoring/`.
