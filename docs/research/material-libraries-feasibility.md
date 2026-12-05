# Feasibility: moving Aspida to an "official, up-to-date" Material library (2026-12-05)

## 1. Status of official Material implementations (checked today)
| Impl | Latest | Verdict vs M3 / Expressive |
|---|---|---|
| @material/web | 2.5.0 (2026-07-15; prior 2.4.1 Oct 2025, 2.4.0 Aug 2025) | "Maintenance mode pending new maintainers" (discussion #5642, Jun 2024; maintainer confirmed May 2025 Expressive is NOT planned). Not dead: commits as of 2026-12-03, and 2.5.0 added `labs` Expressive-style utility-class components (button, split button, fab, card, list, menu...). Still no first-class Expressive. Your "stale" is mostly right, slightly stale itself. |
| Jetpack Compose M3 | 1.5.0 stable (~2026-12-02), 1.6.0-alpha02 | Current. Expressive stable: floating toolbars, split buttons, button groups, wavy progress, shape-morph toggles. M2 being deprecated. Only Gradle/Android-first lib that is on spec. |
| Compose M3 Adaptive | 1.3.0 stable (Google); JB multiplatform 1.4.0-alpha01 | list-detail / navigation-suite exist in KMP, adaptive still alpha. |
| Flutter Material | decoupled into pub.dev `material_ui` (Aug 2026); official Expressive "underway", no date | Not up to date; only community Expressive ports. |
| Angular Material | 22.3.2 (2026-12-02), 22.4.0-next.1 | M3 theming/tokens, very actively released (Google-maintained). No official Expressive guide found; community layer `mat-exp` exists. Current on M3, behind on Expressive. |
| MDC-Android | n/a | Views; irrelevant to web. |
| mdui 2 | 2.1.5 (2026-07-14) | M3 (not Expressive), slow cadence, as you know. MUI (React) 9.6.0 (2026-11-23): active, Material-2-ish/M3-flavoured, not official M3. |

So the only fully on-spec official stack is Compose. The user's premise is correct, with the nuance that Angular Material is also Google-maintained and M3-current (not Expressive).

## 2. Routes to web
### 2a. Compose Multiplatform for Web (Kotlin/Wasm) - 1.13.0 (2026-12-01), Kotlin 2.4.20
- Stability: still **Beta** (since 1.9.0, Sep 2025); Kotlin/Wasm "promote to Stable" is on the Kotlin roadmap, not done. Requires WasmGC browsers (Kotlin/JS fallback exists). Kotlin/JS (non-Compose) stable.
- Material3: `org.jetbrains.compose.material3:material3:1.13.0` = Jetpack M3 1.5.0 (stable, Expressive included: LoadingIndicator, floating toolbars, etc. appear in the KMP API). Adaptive 1.4.0-alpha01 (alpha).
- **Prototype built here** (JDK 21 + Gradle 9.9.3 + CMP 1.13.0, M3 Expressive theme, Scaffold/TopAppBar/LazyColumn/ListItem/Button list-detail, data via `@JsFun` from JS, production `wasmJsBrowserDistribution`; scratch: .../scratchpad/md-libs/proto):
  - Wasm files: skiko.wasm 7.41 MB raw / 3.04 MB gz / 2.40 MB br; app wasm 2.32 MB / 0.77 MB gz / 0.60 MB br; JS 0.92 MB / 144 kB gz / 113 kB br.
  - **Total ~3.96 MB gzip (~3.1 MB brotli)** for a hello-world-sized app, vs 218 kB gz today (~18x), budget 250 kB. A real app adds more wasm. GitHub Pages serves gzip only, no brotli.
  - Cold build: 4m49s (first attempt OOM at default heap; needed -Xmx6g) then 2m39s incremental-no-daemon, ~1 GB of downloaded toolchain. Heavy CI.
  - Chromium load: canvas ready ~0.9 s locally (localhost, no throttling; 3.2 MB transferred). On mobile/3G expect many seconds.
  - Rendering correct M3 look. Viewport sizing needed tweaks (canvas did not fill the page by default).
  - `document.body.innerText` is empty: **no real DOM text -> no browser find-in-page, no native text selection/copy, no SEO**. An accessibility overlay tree is generated (Playwright ariaSnapshot saw list, text, buttons), so screen-reader support exists but is "initial" (1.9 notes) and a parallel semantics DOM, not native elements.
  - **Printing: `page.pdf()` produced 1 page with no extractable text (canvas = raster/blank)**. Multi-page paper sheets from the canvas are not viable.
  - Not tested: IME/mobile keyboards (1.12.x/1.13 release notes still list iOS Safari TextField bugs), scroll feel (1.11 reworked touch scrolling), PWA/offline (doable but cache is ~4 MB), deep links/hash routing (navigation libs exist, URL binding is manual/experimental), GitHub Pages (works, static, MIME for .wasm ok).
- Heavy parts: fonts (must ship own fonts; default fallback downloads from Google Fonts, `fontFallbackUrl=null` disables), i18n (own Compose resources / string tables; existing i18n layer must be bridged or rewritten), images/icons, theming from your colour tokens.

### 2b. Kotlin/JS + Compose HTML
DOM-based and print-friendly but **not Material** (no M3 components; Compose HTML is a DSL over DOM). You would hand-write M3 styling = same as staying web with no benefit. Not advisable.

### 2c. Flutter web (CanvasKit/Skwasm)
Same canvas class of problems (a11y shim, no find/selection by default, printing poor, ~2-3 MB+ initial). Material not up to date (see table). Full Dart rewrite of everything. Not advisable.

### 2d. Angular Material
DOM, official, M3 tokens, actively shipped. Print CSS stays HTML/CSS. Bundle: Angular baseline ~60-90 kB gz plus Material, similar to today (needs measurement; keep within budget with standalone components). Engine, data compiler, i18n layer, Playwright tests all reused unchanged. Cost: rewrite ~14k lines TS/TSX UI + CSS to Angular templates. Note: **the repo already holds this attempt**: branch/tag `archive/angular` (commit f7df4ac "angular rework", 2026-06-24, with a Cursor viability plan, 14 components then, still marked all todos pending). No Kotlin/Gradle/Compose/Flutter trace exists in any ref (`git log --all` grep). The "attempt a few months ago" for Gradle is not in this repo; the Angular one is. Expressive: not official; cannot exceed what mdui already gives you on spec fidelity today.

### 2e. Stay on web components
- @material/web: more alive than assumed (see above) but not Expressive and Google staff not assigned. Switching from mdui buys little.
- mdui 2: M3 non-Expressive, 2.1.5. Possible to layer Expressive tokens (shapes, motion, type) via CSS theming yourself.
- Other: MUI 9.6 (React, same framework, active, mostly M2-style with M3 theming plugins, bigger bundle), Beer CSS (M3 CSS-only, small, community; not verified here, npm name differs).
- Cheapest path to "looks like current M3 Expressive": CSS token layer over mdui + selected Expressive utility pieces from @material/web `labs` (it is CSS/Lit and can coexist).

## 3. Reuse of existing code
- Rules engine (`src/engine` ~4.3k lines TS; ~14k other TS/TSX incl. UI, i18n, state), compiled DB from `virtual:aspida/db`, YAML data pipeline.
- Compose/Wasm: calling TS from Kotlin/Wasm via `@JsFun`/`external` works (my prototype did it) but every large object crosses as strings or `JsAny` handles; expect JSON.stringify/parse per call, awkward typing, no tree-shaking across the boundary. Realistic: keep engine in JS, expose a narrow facade (query/derive character -> JSON), Kotlin side decodes with kotlinx-serialization (~+0.3-0.6 MB wasm). Alternative: port engine to Kotlin: ~4.3-6k lines Kotlin, 4-6 person-weeks, validated by the 375-file golden corpus; then the two engines must stay in sync (or TS is dropped), plus data compiler output must become consumable by Kotlin. The data compiler (Vite plugin) would need a JSON-emit mode.
- Tests: the Playwright visual tests assume DOM text and element locators; against canvas only pixel snapshots and the a11y overlay remain. Unit/golden tests on the engine survive only for the TS engine. Dev loop: Gradle wasm build 2-5 min cold, ~30-60 s incremental (hot reload is experimental) vs Vite HMR ~instant.

## 4. Effort (rough person-weeks, 1 dev familiar with the target)
| Route | UI rewrite | Engine | Print | Tests/CI/PWA | Total |
|---|---|---|---|---|---|
| Compose Wasm UI + TS engine via interop, print as HTML route | 8-12 | 1-2 (facade) | 2-3 (separate HTML/CSS route, must share state across two UIs) | 3-4 | **14-21** |
| Compose Wasm, engine ported to Kotlin | 8-12 | 4-6 | 2-3 | 3-4 | **17-25** |
| Angular Material | 6-9 | 0-1 | 1 (CSS reused) | 2-3 | **9-14** |
| Flutter web | 10-14 | 6-8 or interop | 3+ | 3-4 | 22+ |
| Stay: CSS token/Expressive layer on mdui (+ labs bits) | 0 | 0 | 0 | 0.5 | **1-3** |

## 5. Verdict
- **Compose Multiplatform Web: possible with serious caveats; not advisable for this app today.** Showstoppers: (1) Beta status of web target; (2) ~4 MB gzip baseline versus 250 kB budget (measured), poor first load and offline cache size; (3) print: canvas yields a text-less single page, so paper sheets must be a separate HTML/CSS route (hybrid) - which forfeits the single-UI benefit and duplicates the sheet rendering; (4) no DOM text -> find, selection, SEO, autofill; screen-reader support partial; (5) toolchain weight (Gradle 3-5 min builds, 6 GB heap, JDK) and losing Vite/Playwright workflow. Positive: stack is the only one that tracks M3 Expressive officially, builds on GitHub Pages, and Kotlin->JS interop works.
- Angular Material: possible, moderate; but gains only Google maintenance, not Expressive, and costs a full framework swap you previously sketched and shelved.
- Stay on mdui/web: possible, cheapest; the real gap is Expressive visuals, closable with CSS tokens.
- Recommended: **stay on web, track the spec manually**. Add an Expressive token layer over mdui (shape/motion/type), pull in `@material/web` labs pieces only if needed, and re-evaluate Compose Web when it hits Stable and Skiko wasm shrinks (7.4 MB now). If you want a hedge, build a hybrid proof only if you later need a native Android app: share the engine in Kotlin Multiplatform then (the 375-file golden corpus makes the port verifiable) and keep the web app DOM-based.

### Decision table
| Route | Possible? | Up to date with M3/Expressive | Initial JS+wasm (gz) | Print | A11y/find/selection | Effort (pw) | Advisable |
|---|---|---|---|---|---|---|---|
| Stay mdui (+tokens) | yes | M3, Expressive via CSS | 218 kB | native CSS | native | 1-3 | **yes** |
| @material/web | yes | M3, labs Expressive bits | similar | native | native | 2-4 | marginal gain |
| Angular Material | yes | M3 (no official Expressive) | ~250-350 kB est. | native | native | 9-14 | no (low gain) |
| Compose Wasm (full) | with caveats | yes, official | ~3.96 MB measured | broken (canvas) | partial overlay | 14-25 | no |
| Compose Wasm + HTML print route | with caveats | yes | ~3.96 MB | OK, duplicated | partial | 16-25 | only if native Android also wanted |
| Compose HTML (Kotlin/JS) | yes | not Material | small | native | native | 10+ | no |
| Flutter web | with caveats | no official Expressive | 2-3 MB+ | poor | partial | 22+ | no |

Caveats: Compose figures measured on hello-world (not real app), unthrottled localhost. Angular bundle size is an estimate, not measured. Expressive status of Angular Material and Beer CSS not verified from primary sources.
