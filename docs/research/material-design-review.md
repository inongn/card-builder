# Aspida vs. Material Design 3 (incl. M3 Expressive): research + design review

Branch reviewed: `ui-polish` (read-only). Date of review: 2026-12-05. mdui in repo: ^2.1.5. Fonts: Google Sans / Google Sans Flex. Icons: Material Icons (ligature font).

---------------------------------------------------------------------
## 0. EXECUTIVE SUMMARY (one page)

**Source access (UPDATED 2026-12-05, second pass).** First pass: plain WebFetch of m3.material.io returned only titles/404 (it is a JS SPA), so the first draft leaned on developer.android.com. Second pass: I rendered m3.material.io in headless Chromium via Playwright (no bot protection or network block encountered; every page returned HTTP 200 with full text; a few legacy paths return status 404 but still serve the content, and one page timed out under networkidle and was refetched with domcontentloaded). ~110 m3.material.io pages were dumped to `scratchpad/m3/*.txt`. **All former [recall] items are now either verified (tagged `[verified]` with the URL) or explicitly marked `[still unverified]`.** The site was restructured in 2026 (breakpoints/scaffold/spacing live under `/foundations/layout/...`, `window size class` is now called **breakpoint**). Several first-draft statements were WRONG and are corrected in section 0b and inline; read 0b first.

**Where Aspida stands.** The app is a *good M3-flavoured* app at the token level (mdui supplies the colour roles, type scale vars, shape scale, state layers; the app mostly uses `--mdui-color-*`, `--mdui-typescale-*`, `--mdui-shape-corner-*`; hero-image dynamic colour via `setColorScheme(getColorFromImage())` is a genuinely M3-correct use of dynamic colour). It is a *poor adaptive-design* app: one breakpoint (890px), a JS `window.innerWidth <= 890` snapshot that is never updated on resize/rotate, no navigation component at all (no bar / rail / drawer), and the same two-column grid from 891px to 4K. That is the largest gap versus M3, whose foundation is "design by window size class, not device".

**Top findings (ranked).**
1. **Adaptivity is the core deviation.** M3 defines 5 width classes (compact <600, medium 600-839, expanded 840-1199, large 1200-1599, extra-large >=1600 dp). Aspida has 1 breakpoint at 890 and decides with a stale `window.innerWidth`. Tablet portrait (600-890) gets the phone layout stretched; 1200+ gets a 1126px-wide column floating in space (see dashboard screenshot).
2. **Builder is a textbook list-detail** (step tree = list, option grid = detail) and currently hand-rolls it with a bespoke "fixed overlay" for compact. M3's rule (list-detail: both panes at expanded; one pane + back at medium/compact) matches your intent, but at *medium* (600-839) you currently show one pane while M3 allows/permits two; and the compact "detail" is a position:fixed overlay that is not routed (back arrow behaviour is custom).
3. **Play is a supporting-pane layout** (sheet = main, activities = supporting). [verified] M3: supporting pane sits below the main pane at compact and medium and beside it, fixed 360dp, at expanded+; the app's 1.8fr/1fr split drifts from a fixed 360dp pane at large widths. On phones the actions sit below a very long sheet: tabs (Sheet | Actions | Allies) or a bottom sheet are the m3-conformant answers.
4. **No navigation component** [verified]. M3 does not require one: nav bar/rail are for 3-5 / 3-7 top-level destinations (a nav bar 'shouldn't be used for fewer than three destinations; use tabs'), Aspida has 1-2. Defensible. BUT the builder's accordion stepper is not replaceable by nav bar/rail/tabs (tabs: 'not for sequential content'; nav bar: 'not for single tasks') -- keep it a list in list-detail with a progress indicator. The standard navigation drawer is 'no longer recommended' in Expressive (use expanded rail), and mdui's debug `navigation-drawer` is used as a side sheet (m3 side sheets exist for that).
5. **Component-choice deviations**: cards used as list rows (dashboard), `mdui-list-item` hosting a custom card (OptionCard) for what M3 calls a *selectable card / filter-chip grid*, FAB-pair-as-stepper (Previous/Next as two FABs, which M3 reserves for ONE primary action), the "Save" filled button inside the page body, hand-rolled slider (no ARIA/keyboard), `span role=button` dice chips, three different "card" surfaces (`mdui-card`, `.surface-card`, `.pseudo-card`, `.card-vertical`) with three radius/border recipes.
6. **Colour** is mostly role-correct; deviations are: the hero-card `color-primary` text for subtitle at 0.95 opacity (contrast), hard-coded hex for game semantics (defensible, but should be harmonized/ tonal-paired -- M3's "custom colors" concept), outlined 1px cards on `surface-container-lowest` (M3 outlined card = `surface` + `outline-variant`), a global `transition` on `*` for colours (conflicts with M3 effects motion), and `#ee0feeff` seed (8-digit hex).
7. **Typography** mostly maps to the scale through vars, but ~35% of sizes are rem literals (0.825rem, 0.785rem, 1.05rem...) and the app overrides weights (700 titles) rather than using the scale's built-in weights; Expressive "emphasized" styles are not used.
8. **Motion**: no spring/"spatial vs effects" separation; only colour transitions + `transform 0.2s ease`. Route changes have no container-transform/shared-axis. Respects `prefers-reduced-motion` (good).
9. **Icons**: Material Icons (legacy filled font) not Material Symbols (variable: FILL/wght/GRAD/opsz). M3 and M3 Expressive icon guidance (selected = filled, unselected = outlined; weight/optical-size axes) cannot be expressed with the legacy font. mdui 2 bundles Material Icons only.
10. **Touch targets/a11y**: dice chips (padding 0 2px, ~16px tall), 12px resource dots, icon buttons in list rows, `Auto-Pick` duplicated in app bar AND pane on desktop; only 3 aria/role usages in the whole TSX tree; the stat slider has no keyboard/role.

**What mdui means for "true to M3".** mdui 2.1.5 implements **M3 (2021-2023 era), not M3 Expressive** (its author states he is developing mdui v3 on the Expressive spec; I found no evidence of Expressive in 2.x). So: no button groups, split buttons, FAB menu, loading indicator, toolbars, wide nav rail, shape morphing, spring motion, medium/large FAB, new app-bar variants. The `material-web` (Google) repo is the other candidate; its status/Expressive support I could not verify (GitHub URL 404'd via fetch). Recommendation: stay on mdui for M3-baseline; adopt Expressive *principles* (shape, emphasis type, colour, spring motion via CSS `linear()`) by hand where cheap; do NOT hand-roll Expressive components.

**Recommended principled position (3 sentences) [revised after verification].** (a) Make breakpoint-driven adaptivity real: one `useBreakpoint()` hook (compact <600 / medium 600-839 / expanded 840-1199 / large 1200-1599 / xl >=1600) driving builder = list-detail (1 pane to medium, 2 panes expanded+, fixed 360/412dp list), play = tabs/single pane to medium and main + fixed 360dp supporting pane at expanded+, dashboard = feed (+ list-detail preview at large); (b) keep the dense reference sheet dense through layout, not component scaling (m3: component density is opt-in via a user setting, never automatic, targets >=48dp); print is out of MD scope; (c) treat game-semantic colours as m3 *static colors* (4 roles each, optional harmonize) rather than raw hex.

**Prioritized change list (detail in section 8).**
- MUST (true-to-M3): M1 window-size-class hook + reactive layout; M2 builder list-detail (1 pane to medium, 2 panes expanded+, fixed 360/412dp list) with routed compact detail; M3 play: fixed 360dp supporting pane at expanded+, single pane + tabs (or bottom sheet) at compact/medium; M4 replace Previous/Next FAB pair with one FAB or a sticky button row (step list stays a list; NOT nav bar/rail/tabs, verified); M5 a11y: 48dp targets, slider role/keyboard (use mdui-slider or ARIA), remove `*` transition; M6 unify card surfaces (and justify/replace text-on-image cards: m3 'not recommended'); on mdui-card variants/containers; M7 dashboard list rows -> M3 list items or cards (feed grid) with correct elevation roles; M8 duplicate Auto-Pick; M9 Material Symbols.
- SHOULD: S10 debug navigation-drawer -> side sheet (drawers no longer recommended); S1 type-scale hygiene; S2 game colours as static colors (4 roles, optional harmonize); S3 containers: `surface-container*` hierarchy; S4 dialogs->full-screen dialog on compact; S5 menus: split overflow into settings; S6 motion tokens; S7 search/filter for builder option lists (chips + search); S8 large/xl layouts (cap width, 3-pane).
- EXPRESSIVE/OPTIONAL: E1 shape (corner scale up, selected-card morph); E2 emphasized type on titles; E3 spring motion; E4 button group for Prev/Next; E5 FAB menu for dashboard (New / Import / Samples); E6 toolbar for play (dice/rest/HP); E7 loading indicator; E8 flexible app bar with hero on dashboard/play.


---------------------------------------------------------------------
## 0b. VERIFICATION ADDENDUM (second pass, 2026-12-05): what the real m3.material.io changed

Method: Playwright + Chromium rendered ~110 m3.material.io pages; no blocking/bot protection encountered; `document.body.innerText` dumped to `scratchpad/m3/*.txt`. Newest Material news on the site: **Compose Material 3 1.5.0 stable (2026-11-18)**; **Google I/O 2026 (2026-05-19): "Expressive layout system"** (new scaffold of bars/rails/panes, 8dp spacing system with tokens that adapt to device/density, updated breakpoints/grids/canonical examples, expressive lists and menus, expressive search + search app bar), **Material Android is Compose-first** (Material Views 1.14.0 = final, maintenance mode; Web/mdui not mentioned). M3 Expressive blog (2025-05-13): "isn't a new version... not deprecating M3, and this isn't M4"; 14 new/updated components (app bars, button groups, common buttons, extended FAB, FAB menu, FABs, icon buttons, loading indicator, navigation bar, navigation rail, progress indicators, sliders, split button, toolbars); research: 46 studies/18,000 participants.

**Corrections to my first draft (all verified against the site):**
1. **Supporting pane**: below the focus pane at compact AND medium; beside it, **fixed 360dp**, at expanded+ (412dp fixed pane recommended at XL). The "50/50 at medium, 70/30 at expanded" came from the Android doc and is not the M3 spec. Play: medium = one pane + tabs (also because 'don't use two panes in medium with high density').
2. **Pane counts**: compact 1; medium 1 (2 only for low-density content); expanded 2; large 2; extra-large 2 (or 3 with a side sheet). Builder list-detail at medium therefore stays single pane (my first draft allowed 2 at >=720).
3. **Navigation per breakpoint**: compact/medium = navigation bar (vertical/horizontal items) or modal expanded rail; expanded/large/xl = modal or standard **expanded rail**. **Navigation drawer is no longer recommended** (Expressive). Terminology: "window size class" is now **breakpoint**.
4. **Tabs are not for sequential content; nav bars are not for single tasks or <3 destinations.** My first-draft suggestion to turn the builder's four sections into a nav bar/rail/tabs is WRONG for an ordered wizard. Revised: the list pane is the step list; progress indicator for completion. (M4, 6.3 item 3, wireframes updated.)
5. **Density**: component density (0..-3) must be user opt-in, never automatic by breakpoint/pointer, never below 48dp targets by default; dense *layout* is fine. My `pointer:fine` auto-density advice is withdrawn.
6. **App bar**: a filled/tonal button for ONE important action is allowed; the real violations are overflow menus in the bar and >2 actions. **Small FAB is no longer recommended**; medium FAB recommended; no multiple FABs.
7. **Expressive motion**: expressive scheme is for MOST situations (not only hero moments); standard for utilitarian products. Published **web curve table** (section 2.8) replaces the unverified numbers. **M3 transitions still use the legacy easing/duration system** (to be updated later).
8. **Shape scale** is ten steps (0,4,8,12,16,20,28,32,48,full); XL = 28dp (I wrote 24). Shape-morph API: **web not currently available**.
9. **Typography**: 30 styles (15 baseline + 15 emphasized, `md.sys.typescale.emphasized.*`); emphasized for selected/active/key actions; "avoid changing the type size" when customizing; language-height categories matter for the ES locale.
10. **Colour**: custom colours are now **static colors** (4 roles, optional harmonize to primary); container roles are fills, not text colours.
11. **Cards**: "It isn't recommended to place text or icons on images" (option art cards and the dashboard hero deviate; scrim/bounding shape required if kept). Variants (elevated/filled/outlined) are style-only.
12. **Chips**: progression (Next/Previous) must be buttons, not chips; <=3 buttons per arrangement; chips always in a set. **Segmented button is no longer recommended** (connected button group replaces it); **baseline bottom app bar no longer recommended** (toolbars replace it).
13. **FAB menu** may only open from a regular FAB (not extended), and not alongside a toolbar/navigation rail: weak fit for the dashboard.
14. **Loading indicator**: <200ms none; 200ms-5s loading indicator; >5s progress indicator.
15. **Touch targets**: 48x48dp; pointer targets 44dp; state layer 40dp inside 48dp target. State-layer opacities (8/10/10/16%) confirmed.
16. **Icons**: Material Symbols are "the new default"; nav items use filled=active/outlined=inactive; min weight 200 at 24dp; don't mix weights.

**Priority changes caused by verification:** M4 rewritten (no nav bar/rail/tabs for steps; action row not bottom app bar); M3 (play) updated to fixed 360dp supporting pane + single-pane/tabs at medium; M5 gains the 44dp pointer / opt-in density rule; M7 gains "no text on images" (option cards/hero become a MUST-or-justify item); new SHOULD item **S10: replace the debug navigation-drawer with a side sheet**; E5 (FAB menu) downgraded; E4/E6 re-grounded; S6 now uses the published curves. Everything else stands.

**Newer than M3 Expressive (I/O 2026) and its impact:** expressive layout system/scaffold (bars/rails/panes; matches M1/M2/M3 direction; Compose-only implementation, web is guidance); spacing tokens on an 8dp scale (adopt as `--space-*`, already close: 4/8/12/16/24/32; remove 12 and keep 4/8/16/24/32/...: not verified exactly); expressive lists (gaps, segmented gaps, contained lists, expressive avatar shapes) and menus (standard vs vibrant) fit the dashboard rows and the overflow menus; expressive search app bar for a future character search. None change priorities; mdui 2.x has none of them.

---------------------------------------------------------------------
## 1. SOURCES AND ACCESS LOG (all accessed 2026-12-05)

Fetched successfully (first-party Google docs; full text read):
- Window size classes (Android dev): https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes -- table of breakpoints (width: compact <600, medium 600-<840, expanded 840-<1200, large 1200-<1600, extra-large >=1600; height: compact <480, medium 480-<900, expanded >=900). States "window size classes map to the compact, medium, and expanded breakpoints in the Material Design layout guidance. Additionally, large and extra-large breakpoints have been added to better target desktop and connected displays."
- Support different display sizes: https://developer.android.com/develop/ui/compose/layouts/adaptive/support-different-display-sizes -- "avoid using physical hardware values"; content-level vs individual composables; hoist all data/state so layouts keep state across resize.
- Canonical layouts: https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts -- list-detail, feed, supporting pane; supporting pane 50/50 at medium and 70/30 at expanded; compact = below main or in bottom sheet; "Secondary pane content is meaningful only in relation to the primary content".
- Navigation bar: https://developer.android.com/develop/ui/compose/components/navigation-bar -- "three to five destinations of equal importance; compact window sizes; consistent destinations". M3 Expressive: `ShortNavigationBar`, vertical items for compact, horizontal items for medium.
- Navigation rail: https://developer.android.com/develop/ui/compose/components/navigation-rail -- "top-level destinations... three to seven main destinations; tablet or desktop". Expressive: `WideNavigationRail`/`ModalWideNavigationRail`, collapsed/expanded; ">4 destinations consider modal expanded rail".
- Material theming in Compose: https://developer.android.com/develop/ui/compose/designsystems/material3 -- colour roles, 15-style type scale table, shape scale (XS 4, S 8, M 12, L 16, XL 24 dp), tonal elevation, dynamic colour, nav component by size ("NavigationBar compact; NavigationRail small-to-medium tablets / landscape phones; NavigationDrawer medium-to-large"), a11y (use on-X on X; don't mix tertiary container with primary).
- FAB: https://developer.android.com/develop/ui/compose/components/fab -- FAB = "single, focused action that is the most common pathway"; Expressive adds `MediumFloatingActionButton` "recommended for most situations... works best in compact and medium windows".
- Progress indicators: https://developer.android.com/develop/ui/compose/components/progress -- Expressive wavy linear/circular + variable track height.
- MotionScheme reference (material3 1.5.0): https://developer.android.com/reference/kotlin/androidx/compose/material3/MotionScheme -- two schemes: `standard()` "utilitarian UI elements and recurring interactions"; `expressive()` "recommended for prominent UI elements and hero interactions"; spec families: spatial (may change shape/bounds) vs effects (colour/alpha), each fast/default/slow.
- Shared element transitions: https://developer.android.com/develop/ui/compose/animation/shared-elements -- sharedBounds = container-transform pattern; links m3 transition-patterns.
- Bottom sheets: https://developer.android.com/develop/ui/compose/components/bottom-sheets (modal bottom sheet).
- Accessibility defaults: https://developer.android.com/develop/ui/compose/accessibility/api-defaults -- "minimum size to 48dp".
- Gestures: https://developer.android.com/develop/ui/compose/touch-input/pointer-input/understand-gestures -- prefer component gestures (semantics, focus, keyboard) over raw pointer handling.

Fetched only as search summaries (secondary):
- M3 Expressive components list (button groups, split button, FAB menu, loading indicator, toolbars, short nav bar, wide nav rail, search app bar; Pixel Android 16 QPR1 rollout Sept 2025): 9to5google "google material 3 expressive redesign" (2025-09-08/10-12), androidauthority "google-material-3-expressive-features-changes-availability-supported-devices-3556392", proandroiddev "Material 3 Expressive Design: A New Era".
- Spring token values: NOW VERIFIED from m3.material.io (see 2.8 and 0b); earlier third-party numbers were wrong/conflicting and are discarded.
- mdui status: Gitee mirror README / GitHub issue #387 "Material Design 3 Expressive" (closed); author "developing mdui v3 based on the M3 Expressive specification". mdui 2.1.5 on jsDelivr.

Primary m3.material.io pages rendered and read (second pass, 2026-12-05), all `https://m3.material.io/` + :
- foundations/layout/breakpoints (was window-size-classes); foundations/layout/scaffold, /scaffold/panes, /scaffold/bars, /scaffold/rails; foundations/layout/layout-overview/adaptive-design; foundations/layout/grids-spacing/{overview,grids,spacing,density}; foundations/layout/canonical-layouts/{list-detail,supporting-pane,feed} (old paths still serve content)
- components/{navigation-bar,navigation-rail,navigation-drawer,cards,chips,dialogs,tabs,bottom-sheets,side-sheets,menus,lists,search,sliders,top-app-bar,app-bars,floating-action-button,fab-menu,button-groups,split-button,buttons,icon-buttons,loading-indicator,progress-indicators,toolbars,snackbar,tooltips,carousel}/guidelines (or /overview, /specs)
- styles/motion/overview/{how-it-works,specs}, styles/motion/easing-and-duration/tokens-specs, styles/motion/transitions/{transition-patterns,applying-transitions}; styles/shape/{overview-principles,corner-radius-scale,shape-morph}; styles/color/{roles,advanced/define-new-colors,...}; styles/typography/{type-scale-tokens,applying-type,fonts}; styles/icons/{overview,applying-icons}; styles/elevation/{overview,applying-elevation}; foundations/interaction/{states/state-layers,states/applying-states,selection,gestures}; foundations/designing/{structure,color-contrast}; foundations/accessible-design/overview
- blog: building-with-m3-expressive (2025-05-13), m3-expressive-motion-theming (2025-05-20), whats-new-at-io26 (2026-05-19), material-is-compose-first (2026-05-19), compose-material-3-is-stable (2026-11-18).
Still unverified (page text did not expose it, e.g. values live in token tables that innerText omitted): numeric type-scale token values (sizes/weights of emphasized styles); dialog/menu/list adaptive breakpoints beyond what is quoted; material-web (Google web components) status; exact Expressive corner values per component; elevation level token values.

Version/date notes: M3 "Expressive" announced Google I/O May 2025; Compose `material3` 1.4 added most Expressive components as experimental; `MotionScheme` is "Added in 1.5.0". Android dev docs pages above show Expressive as additions *alongside* the standard components (standard components remain valid).

---------------------------------------------------------------------
## 2. M3 FOUNDATIONS RELEVANT TO THIS APP (what Google says)

### 2.1 Adaptive design and window size classes
- Decide layout from the **window** (not the device), as a **class**. Classes (dp): width compact <600, medium 600-839, expanded 840-1199, large 1200-1599, extra-large >=1600. Height compact <480 (phone landscape), medium 480-899, expanded >=900. (developer.android.com, use-window-size-classes)
- Size classes can change during the app's life (rotate, resize, fold) and layout state must survive: "hoist all state ... preserving app state" when a list-detail goes from two panes to one and back.
- Make **content-level** layout decisions (panes) from the window size class; individual components should adapt from their *own* constraints (container queries), not global window size. CSS equivalent: media queries for page layout, `@container` for cards.
- Start from expanded: "first optimize for expanded width since it provides the most space ... then decide on medium."
- Compact height (phone landscape): two-pane layouts are impractical even though width may be medium.
- **Canonical layouts** (three): list-detail, supporting pane, feed.
  - List-detail [verified: /foundations/layout/canonical-layouts/list-detail]: compact 1 pane; medium 1 recommended (2 allowed for low-density, quick-switch browsing; 'don't use two panes in medium layouts with high information density'); expanded/large/xl 2 panes. Back button only in single-pane detail; selection state only in two-pane list. Expanded = both; medium/compact = one at a time, back returns to list; when the window widens, selected item shown in list, detail kept; when only list visible and widens, show an empty-state placeholder in detail.
  - Supporting pane **[verified, CORRECTS first draft]** (https://m3.material.io/foundations/layout/canonical-layouts/supporting-pane): compact AND medium = supporting pane **below** the focus pane (flexible width; a bottom sheet is useful in compact); expanded+ = beside (leading/trailing), **fixed 360dp** (412dp recommended for fixed panes at extra-large, /foundations/layout/scaffold/panes). The '50/50 at medium, 70/30 at expanded' in the Android dev doc is NOT in the M3 spec. Use supporting pane only when secondary content is meaningful only relative to the primary; parent-child content = list-detail.
  - Feed: grid of equal cards, column count from min item width (e.g. 180dp adaptive); span to emphasize.

### 2.2 Navigation components by breakpoint **[verified, CORRECTED]** (https://m3.material.io/foundations/layout/breakpoints ; navigation-bar/rail/drawer guidelines)
m3 table: Compact = navigation bar or modal expanded rail; Medium = navigation bar (horizontal items) or modal expanded rail; Expanded/Large/XL = modal or standard **expanded navigation rail**. Collapsed rail: 3-7 items, medium..XL ('in medium windows with few destinations consider a nav bar'; compact must use a nav bar). **The standard navigation drawer is 'no longer recommended in the M3 Expressive update' - use an expanded rail** (the table below is the older Android-docs mapping, kept for reference). Nav bar: 3-5 destinations, 'don't use a navigation bar for fewer than three destinations; use tabs', 'not for accessing single tasks'. Tabs: related content at the same level, **'don't use tabs to move through sequential content that needs to be read in a particular order'**.

| Class | Component | Notes |
|---|---|---|
| Compact | Navigation bar (3-5 equal destinations) | Expressive: short nav bar, vertical items |
| Medium | Navigation rail (3-7 destinations); Expressive: short nav bar with horizontal items is also shown for medium | modal expanded rail if >4 |
| Expanded | Rail (collapsed/expanded in Expressive `WideNavigationRail`) or standard drawer | drawer for "medium-to-large" |
| Large / XL | (old mapping) permanent drawer; (current m3) expanded rail | drawer deprecated by Expressive **[verified]** |
- Navigation components are for **top-level destinations of equal importance that are reachable from anywhere**. Task flows (editors, wizards) are not top-level destinations; they use a back/close affordance in the top app bar. (partially verified: nav-bar page 'for top-level destinations'; 'not for single tasks'.)

### 2.3 Layout / spacing **[verified; replaces first-draft recall]**
- I/O 2026 ('Expressive layout system', https://m3.material.io/blog/whats-new-at-io26): scaffold = **bars, rails, panes** (https://m3.material.io/foundations/layout/scaffold); new **spacing system on an 8dp scale with tokens** for margins/padding/gaps that adapt to device type or density settings; updated breakpoints, grids, canonical examples, RTL.
- Panes (https://m3.material.io/foundations/layout/scaffold/panes): 1-3 panes. Recommended totals: compact 1; medium 1 (2 other); expanded 2 (1 other); large 2 (1); extra-large 2 (1 or 3). Fixed vs flexible panes, 'all layouts need at least one flexible pane'. Two-pane forms: split-pane (50/50, spacer centered; with a rail the first pane+rail = 50%) or fixed-and-flexible (common at expanded+; fixed pane often temporary side sheet/light list). Resizable by drag handle, snap widths 360dp/412dp; persistent resizing remembers preference. Three-pane only at extra-large (side sheet as 3rd, max 400dp). Adaptation strategies: show/hide, levitate, reflow. Pane placement: co-planar / floating (dialogs) / docked (bottom sheet).
- Margin/gutter numbers (16/24dp...) from the grids page were not exposed in text: **[still unverified]**.

### 2.4 Colour
- Roles: primary / secondary / tertiary (+ -container, on- pairs), surface set (`surface`, `surface-dim`, `surface-bright`, `surface-container-lowest/low/(default)/high/highest`), `on-surface`, `on-surface-variant`, `outline`, `outline-variant`, `error*`, inverse*, scrim. Use `on-X` on `X`; "use on-primary on top of primary, on-primary-container on primary-container" (Android dev). Mismatched pairs break contrast.
- Primary for main components (prominent buttons, active states); secondary for less prominent (filter chips); tertiary for contrasting accents (e.g. FAB in the Reply sample uses tertiary-container).
- Dynamic colour: source colour -> tonal palettes -> scheme; may be from wallpaper OR from **content (image) colour** ("content-based dynamic colour"). Aspida's `getColorFromImage -> setColorScheme` is the content-based variant. Correct.
- Custom colours (game semantic hues) **[verified, https://m3.material.io/styles/color/advanced/define-new-colors]**: now called **static colors** ('formerly custom colors'): input a reference colour, get 4 roles (colour, on-colour, colour-container, on-colour-container) in light and dark; optional **harmonize to primary** (shifts hue slightly warmer/cooler, keeps its meaning); 'color fidelity' toggle; Material gives error red out of the box. Colour roles page: container roles are fills and 'should not be used for text or icons'; improperly paired roles break contrast when user contrast level changes.
- Emphasis via role pairs (surface+on-surface-variant vs surface-variant+on-surface) and weight, not opacity (opacity only for disabled).

### 2.5 Typography
- 15 styles: display L/M/S (57/45/36), headline L/M/S (32/28/24), title L/M/S (22/16/14), body L/M/S (16/14/12), label L/M/S (14/12/11). Title M/S, label L/M/S medium weight. (Android dev table.)
- "Your product will likely not need all 15" -- choose a reduced set (Reply picks 5). Type scale is dynamic (can differ phone vs tablet).
- **M3 Expressive typography [verified, /styles/typography/type-scale-tokens]**: one scale, **30 styles = 15 baseline + 15 emphasized** (`md.sys.typescale.emphasized.<style>`; higher weight, minor adjustments). Components do NOT use emphasized by default; use it for selected/active, unread, key actions: badges, buttons (primary actions), extended FAB, selected list items, selected menu items. Brand typeface for Display/Headline, plain typeface for Body/Label; Roboto Flex-style variable fonts supported; **'avoid changing the type size'** when customizing. Major Second (1.125) scale, base 14. Language-height categories adjust line height (small/medium ~+7%/large ~+30%/xl ~+100%), 'ignoring language height can cause overlapping text' (relevant to the ES locale). Numeric token values **[still unverified]** (tables not in page text; Android-doc values above stand for baseline).

### 2.6 Shape
- **[verified, https://m3.material.io/styles/shape/corner-radius-scale]** Ten-level scale: None 0, XS 4, S 8, M 12, L 16, **L-increased 20, XL 28, XL-increased 32, XXL 48**, Full. (Correction: XL is 28dp, not 24; the 24dp in the Android Reply sample is an app override.) Asymmetric 'inner corner' variants for grouped items (menus, split buttons). Chips: 8dp corner (chips page). Per-component defaults for cards/FAB/dialog not in page text: **[still unverified]**.
- **Expressive shape [verified, /styles/shape/shape-morph, blog]**: 35-shape library; built-in shape morph, used in the standard button group and loading indicator; **'Web is not currently available'** for the shape library/morph API; morph uses expressive motion scheme by default.

### 2.7 Elevation
- M3: elevation is mainly **tonal** (surface-container-* roles), shadows only for floating or when separation is required; dark theme uses tonal overlay from primary (Android dev). Resting cards: filled (surface-container-highest), elevated (surface-container-low + level1 shadow), outlined (surface + outline-variant 1dp). **[verified]**

### 2.8 Motion
- M3 (2021-23): easing + duration tokens (emphasized, standard; short1..long4). **M3 Expressive**: **spring-based motion physics** split into **spatial** (position/size/shape; allowed to overshoot) and **effects** (colour/opacity; never overshoots), each fast/default/slow; `standard` scheme for utilitarian/recurring UI, `expressive` for hero/prominent UI (MotionScheme reference). 
- Transition patterns **[verified, /styles/motion/transitions/transition-patterns]**: six patterns: container transform (card/list item/FAB/chip/search -> detail), forward and backward, lateral (peer content e.g. tabs), top level, enter and exit, skeleton loaders. **NOTE: 'M3 transitions use the legacy easing and duration system. They'll eventually be updated to the motion physics system.'**
- **Motion physics [verified, /styles/motion/overview/how-it-works, /specs; May 2025]**: 'physics system is replacing the previous system based on easing and duration'. Two preset schemes: **expressive** ('opinionated... should be used for most situations, particularly hero moments and key interactions'; overshoots) and **standard** ('more functional, minimal bounce... for utilitarian products'). (Correction: the Android doc phrase 'expressive for prominent UI, standard for recurring' undersells it: M3 says expressive for MOST situations.) A spring = stiffness + damping + initial velocity. Tokens `md.sys.motion.spring.{fast,default,slow}.{spatial,effects}`; spatial = position/size/rotation/rounded corners (overshoots); effects = colour/opacity (no overshoot). Speeds: fast = small components (switches, buttons), default = partial-screen (bottom sheet, expanded rail), slow = full-screen. Web support: 'Compatible: use springs when possible, otherwise use curves that mimic the springs'. **Published web curve table (CSS cubic-bezier + duration):**
  - Expressive fast spatial 0.42,1.67,0.21,0.90 / 350ms; default spatial 0.38,1.21,0.22,1.00 / 500ms; slow spatial 0.39,1.29,0.35,0.98 / 650ms
  - Expressive fast effects 0.31,0.94,0.34,1.00 / 150ms; default effects 0.34,0.80,0.34,1.00 / 200ms; slow effects 0.34,0.88,0.34,1.00 / 300ms
  - Standard fast/default/slow spatial 0.27,1.06,0.18,1.00 / 350, 500, 750ms; Standard effects = same as expressive effects (150/200/300ms).
  - Legacy tokens still valid as fallback: easing emphasized (CSS: N/A use standard; decelerate cubic-bezier(0.05,0.7,0.1,1.0); accelerate (0.3,0,0.8,0.15)); standard (0.2,0,0,1.0), decelerate (0,0,0,1), accelerate (0.3,0,1,1); durations short1-4 = 50/100/150/200ms, medium1-4 = 250/300/350/400ms; 'selection controls 200ms standard easing', 'FAB expanding into a sheet 400ms emphasized'.
  - Note y-values >1 in spatial curves = overshoot; CSS `linear()` can approximate true springs.

### 2.9 Icons
- **[verified, /styles/icons/applying-icons]** 'Material Symbols are the new default' (outlined, rounded, sharp); legacy Material Icons 'continue to be available but don't have the variable font capabilities'. Four axes: weight 100-700 ('don't use the lightest weight for 24dp icons; minimum 200'; 'don't mix weights'), fill 0-1, grade, optical size. Nav bar: **filled icon for active destination, outlined for inactive; if no filled version, increase weight**; icon contrast >=3:1. Navigation items: outlined icon unselected, filled selected (the Android docs samples use `FavoriteFilled` for selected/`Favorite` unselected).

### 2.10 States, interaction, accessibility
- State layers **[verified, /foundations/interaction/states/state-layers]**: hover 8%, focus 10%, press 10%, drag 16%, overlay uses the content (on-) colour; state layer 40dp inside a 48dp target; selected = secondary-container (nav, chips) or primary-container.
- Touch target >=48x48dp, **pointer targets >=44dp**, ~8dp between targets (https://m3.material.io/foundations/designing/structure; 'physical size ~9mm'; Android a11y doc). Visual size may be smaller if the layout reserves 48dp (`minimumInteractiveComponentSize`).
- Prefer component semantics over raw handlers (Button vs clickable vs pointerInput) so you inherit role, focus, keyboard.
- Contrast 4.5:1 text, 3:1 non-text (WCAG AA); dynamic colour tones are chosen to satisfy it if role pairs are respected.

### 2.11 Density **[verified, CORRECTED] (https://m3.material.io/foundations/layout/grids-spacing/density)**
- Two separate ideas: **information density** (layout: margins/spacers/padding; can be raised for scan/compare tasks like data tables, dashboards) and **component scaling / component density** (scale 0, -1, -2, -3 in steps of ~4dp height/padding; 'text size shouldn't change as the container scales').
- Rules: 'Density shouldn't automatically change across breakpoints or orientation unless a person changes it'; 'Avoid applying component scaling by default'; people should **opt in via settings**; 'don't apply component scaling by default if it would result in a target below 48x48 CSS pixels'; targets stay 48dp even if the visual is smaller; don't increase density for focused tasks (selecting from a menu) or alerting components (snackbars, dialogs). Component density levels exist 'on web only' (menus page). The new spacing-token system is built to adapt to density settings.
- Consequence for Aspida (replaces first-draft advice of auto-density at `pointer:fine`): dense information via LAYOUT is sanctioned (sheet can stay dense); component scaling only behind a user setting ('Compact sheet'), default 0.

---------------------------------------------------------------------
## 3. WHAT MDUI GIVES YOU / DOES NOT (constraint on "true to M3")

- mdui 2.x = M3 baseline web components: button (elevated/filled/tonal/outlined/text), button-icon, fab (small/normal/large, extended), card (elevated/filled/outlined), chip, dialog, dropdown/menu, list/list-item, navigation-bar, navigation-rail, navigation-drawer, tabs, top-app-bar (small/center-aligned/medium/large; `scroll-behavior`), bottom-app-bar, segmented-button, select, slider, switch, checkbox, radio, tooltip, snackbar, linear/circular progress, layout/layout-main (mdui's own scaffold). `setColorScheme`, `getColorFromImage`, light/dark/auto classes, `mdui-shape-corner-*`, `mdui-typescale-*`, `mdui-motion-*` CSS vars, `mdui.breakpoint()` helper (mdui breakpoints are 600/840/1080/1440/1920 = **M2/early-M3** classes, not the Android 600/840/1200/1600 set).
- Not in mdui 2.x: any Expressive component, springs, shape morphing, split/connected button groups, FAB menu, toolbars, wide rail, Symbols font (ships Material Icons).
- Currently registered in `src/app/mdui.ts`: avatar, badge, button, button-icon, card, circular-progress, collapse(+item), dialog, divider, dropdown, fab, icon, layout, layout-main, list-item, menu(+item), navigation-drawer, select, tab(s), text-field, tooltip, top-app-bar(+title). **Not used though available: navigation-bar, navigation-rail, chip, slider, segmented-button, bottom-app-bar, list, switch, checkbox, snackbar, linear-progress.** So several M3 components are hand-rolled where an mdui equivalent exists (slider, chips-as-labels, tab-like stepper, "snackbar" for dice roll results is unknown).
- Verdict on mdui vs material-web: mdui 2.1.5 is actively used and fine for baseline M3; the only way to *get* Expressive components on web is to hand-roll (CSS + custom elements) or wait for mdui 3. Plan for that: keep M3 *tokens* (CSS vars) as the abstraction so a future swap is cheap.

---------------------------------------------------------------------
## 4. THE APP AS BUILT (facts from code and screenshots)

### 4.1 Global structure
- Routing: hash routes -> `CurrentView` renders one of 4 screens; builder & print lazy loaded. Each screen renders its own `<mdui-top-app-bar variant="small">` inside `.container`. No app-level scaffold, no nav component. `mdui-layout`/`layout-main` imported but unused in the screens read.
- Breakpoints: **one** (`max-width: 890px` / `min-width: 891px`) in `base.css`, `builder.css`, `dashboard.css`, `play.css`, `sheet.css` (plus a stray 600px for the hero). `.mobile-hidden` / `.desktop-hidden` utility classes toggle duplicate markup (dashboard renders characters twice: once for mobile list, once for desktop grid).
- JS: `BuilderScreen`: `const isMobile = window.innerWidth <= 890;` -- evaluated on render only; no resize/orientation listener. A resize across 890 without a re-render leaves CSS and JS disagreeing (CSS flips, `isMobile` doesn't). Also `useBuilderModel` receives `isMobile`.
- Page layout units: `height: calc(100vh - 64px)` hard-coded for app bar (builder, play) -> fragile on mobile browsers (dvh) and ignores M3 app bar height variants (64 small, 112 medium, 152 large).
- Theme: `setColorScheme('#ee0feeff')` default seed; `html.mdui-theme-light/dark` toggled manually (own store; initial from `prefers-color-scheme`, no listener); hero tint via `useHeroTint` (dashboard: first character image; play: that character; others: reset).
- Fonts: Google Sans (+italic) body; Google Sans Flex (wdth 60) used for print only.

### 4.2 Dashboard (`DashboardScreen.tsx`, `dashboard.css`)
- Small top app bar (hide-on-scroll): leading `button-icon shield_moon` (decorative, looks like nav), title "Aspida", filled **"New Character" button in the bar** on >890 (`mobile-hidden`), overflow menu (Import, Theme, Language, Debug, Samples).
- Compact: "Last played" featured hero card (4:3, image + gradient + smoky texture + primary-tinted overlay + badge) then "Other characters" list of 96px-high outlined cards (image left 96px square, title/level/species), plus **extended FAB** bottom-right (`desktop-hidden`, fixed). FAB overlaps the last row (see phone screenshot, "Soren Deepr..." occluded by FAB; no bottom padding strategy beyond 100px).
- Desktop: a grid `repeat(auto-fill, minmax(340px,1fr))` of the same 96px cards; no hero; content column appears capped (~1130px) and centred.
- Cards are `mdui-card clickable variant="outlined"` but restyled: `surface-container-lowest` fill + 1px `outline-variant` + radius L(16) + custom `content-visibility:auto`.
- Subtitle text uses `color-primary` @ .95 opacity + weight 600 for "Level 8 Wizard (Evoker)" and `on-surface-variant` @ .75 opacity for species/background. Section heading "OTHER CHARACTERS": 0.9rem uppercase letterspaced opacity .7 (not a type-scale style).
- Empty state: icon + 3 buttons (filled-by-default, tonal, tonal).

### 4.3 Builder (`BuilderScreen`, `StepNav`, `StepTree`, `OptionsPane`, `OptionCard`, `StatAllocator`, `StatSlider`, `builder.css`)
- Layout (desktop): grid `1fr 1.8fr`, each pane independently scrolling, full viewport height.
  - Left "aside": **vertical stepper**: `mdui-collapse accordion` with 4 hard-coded categories (Origin/Class/Abilities/Arsenal), numbered circle -> check when done, connector line, badge with pending count; each expands into a tree of `mdui-list-item`s (slot name, current value as description, `clear` icon button as end icon; `active` = open step).
  - Right "main": for a group/merged step an options grid (2 columns >890; vertical image cards 5:3 with gradient overlay, headline, chips line, requirement/source text, summary; selected = border primary + check_circle badge + `surface-container-low`), or `StatAllocator` (custom pointer `StatSlider`), `InputPane`, `AllyPane`, or an "overview" empty state ("Select an option on the left").
  - Top-right of main: contextual **"Auto-Pick" outlined button** + **"Save/Next" filled button** inside the pane header. The top app bar *also* shows a text "Auto-Pick" button whenever eligible (`topAppBarRightAction` is not gated by `isMobile`; screenshot builder-wizard-abilities-2 shows both at once).
- Compact (<=890): only one of {aside, main}; opening a step shows main as `position:fixed; top:64px; inset 0; z-index:100` overlay, title = step name, back arrow closes overlay (`setSelectedSlotItem(null)`) -- local state, not a route. Two **FABs** bottom-right: round `arrow_back` "Previous" (labelled but not extended) and **extended** primary "Next"/"Review"/"Save" (disabled until the current slot is filled). Container `pointer-events:none`.
- Selection semantics: option cards are `mdui-list-item slot="custom"` containing a div card; selected state shown with border + check icon. Multi-select ("limitReached" disables others, opacity .5) vs single select not distinguished visually or semantically (no checkbox/radio semantics).
- Stat allocator: custom `StatSlider` (pointer events only; thumb positions via CSS vars; hatched region past budget cap). No `role="slider"`, no `aria-valuenow`, no keyboard handler found in the file (grep for role/aria/tabIndex/onKey returned none in StatSlider).
- No search or filter on long lists (species, feats, spells) other than whatever `OptionsPane` might offer (not found).

### 4.4 Play (`PlayScreen`, `CharacterSheet`, `ActivitySheet`, `ActivityCard`, `StatblockCard`, `sheet.css`, `play.css`)
- Small top app bar (hide-on-scroll): back arrow, character name, **avatar as menu trigger** (Edit, Export, Print, Delete, Theme, Language, Debug). Delete has no confirm (not verified in code; `deleteSaved` then `navigateBack`).
- Desktop: grid `1.8fr 1fr`, both columns independent scroll, `height: calc(100vh - 64px)`; aside has dynamic bottom padding so last card can scroll to top.
  - Main: `CharacterSheet` = title row ("Level 8 Evoker Wizard" + "ELF SAGE"), 6 ability cards (filled `mdui-card`), skills list card (ability abbr, proficiency dot, bonus chip, name), saves, HP trio (Current/Max/Temp as bare `<input>` with dashed underline), initiative/AC/speed trio, resource list (hit dice, spell slots as diamond dots + "LR"), traits text, senses/resistances/advantages table.
  - Aside: "Actions" etc. With the "ActivitySheet" preference: one-line-per-activity items in outlined boxes; otherwise collapsible `mdui-collapse` of `ActivityCard`s per category; sticky category headings; ally/statblock cards ("Allies & forms").
- Compact: single column; sheet then activities (phone screenshot starts mid-scroll in activities; sheet is above).
- Dice: `DiceRoller` = `span role=button tabIndex=0` with dashed primary border, `padding 0 2px`; clicking triggers `triggerDiceRoll` (global). Tooltip via `title`.
- Game-semantic colours (`tokens.css`): `--color-action #4CAF50`, bonus `#FF9800`, reaction `#bd239c`, healing, damage types (fire, cold, lightning, radiant, poison, acid, necrotic, force, psychic, thunder, physical), spell. Used e.g. for adv/dis/min badges (`background-color: var(--color-action)`; text colour not set in the rule I read -- likely inherits -> contrast risk).

### 4.5 Print
- `print.css` (887 lines) + `CompactPrintPage`, `UltraCompactPrintPage`, `PrintScreen`: paper-first CSS with its own tokens (`--print-*`), Google Sans Flex condensed (wdth 60), inches. This is a **paper design**, outside M3's scope.

### 4.6 Dialogs
- Export/Import recipe `mdui-dialog` with `--mdui-shape-corner-extra-large: 20px` override (M3 dialog default is 28dp). Debug drawer = `mdui-navigation-drawer` (modal) with `mdui-tabs` Recipe/Character (a legit M3 tab use).

### 4.7 Cross-cutting CSS facts
- `* { transition: background-color .4s, border-color .4s, color .4s, fill .4s }` and `body` .6s: every element animates colour changes (including state layers and hover) -- slow vs M3 effects (fast ~100-200ms); this also dulls state-layer feedback.
- `!important` in `base.css` (`.mobile-hidden`), `sheet.css` (card fill), print files.
- Typography: size via `--mdui-typescale-*` vars with rem fallbacks (good), but multiple raw values: 0.825rem, 0.785rem, 0.85rem, 0.875rem, 1.05rem, 1.4rem, 48px...; weights 600/700/800 hard-coded; `text-transform: uppercase` + letter-spacing on labels.
- Shapes: uses `--mdui-shape-corner-{extra-small,small,medium,large,extra-large}` consistently (good); cards are **large (16)**; M3 card default is **medium (12)**; hero banner uses `1rem` literal.
- Surfaces: cards on `surface-container-lowest` + 1px `outline-variant` border on `surface` background (this is "outlined card" colour recipe but with a different container role).

### 4.8 Screenshots (viewed)
- desktop-light-en/dashboard-viewport: 3-column grid, no nav, content ~1130px centred in 1440 with empty margins, FILLED "New Character" in app bar. Looks like M3-ish but also like a generic gallery; the leading shield icon looks like a nav/logo.
- desktop-light-en/builder-wizard-class-2: left stepper (teal check circles, connector, active step expanded with outlined list rows; selected row = secondary-container-ish fill with primary border), right 2-col image option cards with text over gradient (text-over-image contrast depends on overlay); "Save" filled pill at top-right.
- builder-wizard-abilities-2: Skills picker; options as outlined cards with check_circle, disabled ones at 50% opacity; **Auto-Pick shown twice**.
- play-wizard-activitysheet-true: 3 columns visible: sheet (two sub-columns: stats/skills, HP/slots/traits) + "Actions" aside; dense; dice chips with dashed border.
- phone dashboard: hero banner w/ image dissolving into surface (custom, "editorial"), list cards, extended FAB overlapping last row.
- phone builder species: full-bleed single-column image cards, two FABs (round tonal-looking Previous + extended Review) overlay and obscure content; no app-bar action visible except back.
- phone play: category headings (Bonus Actions / Reactions / Other Actions) title-large-ish, activity items as outlined cards.

---------------------------------------------------------------------
## 5. FOUNDATION-BY-FOUNDATION COMPARISON

Legend: OK = follows M3; DEV-D = deviation, defensible; DEV-F = deviation to fix.

| Foundation | Aspida | M3 | Verdict |
|---|---|---|---|
| Window classes | 1 breakpoint 890; `window.innerWidth` snapshot; `.mobile-hidden/.desktop-hidden` duplicate DOM | 5 classes, layout from window class, state survives class change | **DEV-F** (largest) |
| Canonical layouts | builder ~list-detail (ad hoc), play ~supporting (ad hoc), dashboard grid (feed) | list-detail / supporting pane / feed with specified behaviours | partially OK in structure, **DEV-F** in behaviour at medium, large/xl |
| Navigation | no nav component; per-screen app bar; back arrow; avatar-as-menu; stepper as pseudo-nav | nav bar/rail/drawer for top-level; back/close for task flows | **DEV-D** for app level (see 6.1); **DEV-F** for builder steps |
| App bar | small bar everywhere, hide-on-scroll on dashboard/play, title static; actions in bar differ per size | small/center/medium/large; Expressive flexible bar; compact: title + <=3 actions + overflow; large screens: bar may be omitted if rail provides nav; contextual actions in bar | partly OK; **DEV-F**: filled button in bar, avatar trigger |
| Colour roles | mdui roles; hero dynamic colour (content-based) | roles, content-based dynamic colour | mostly **OK**; see 5.1 |
| Custom colours | raw hex in tokens.css | harmonized custom colour roles | **DEV-D** -> improve (S2) |
| Typography | scale vars + literals | scale; reduced set OK; Expressive emphasized | **DEV-F** minor (S1) |
| Shape | scale vars; cards L(16) | scale; cards M(12) default; Expressive larger corners | OK / DEV-D |
| Elevation | border-only outlined cards + hover `box-shadow 0 4px 14px` on option card; transform | tonal; shadows for floating | **DEV-D**; hover shadow on a non-floating card is M2-ish |
| Motion | colour transitions .4s everywhere; transform .2s ease; reduced-motion handled | standard easing/duration tokens or Expressive springs; container transform for card->detail | **DEV-F** (S6) |
| Icons | Material Icons font | Material Symbols (variable) | **DEV-F** (cheap-ish) |
| States | mdui state layers on mdui components; custom `.pseudo-card::before` re-implements state layer; `.card-vertical:hover` uses border+shadow instead | state layers | mixed |
| Touch target | many <48dp | >=48dp | **DEV-F** |
| Density | very dense sheet; no density mechanism | density -1..-3 for desktop data-dense UIs | **DEV-D** on desktop; DEV-F on touch |
| Dark theme | class toggle + 0.6s transition; tonal | tonal surfaces | OK |

### 5.1 Colour role details
- Good: `on-surface`, `on-surface-variant`, `primary` for active label, `secondary-container` for selected list fill (base.css line ~230), `primary-container` for "Last played" badge with `on-primary-container` (correct pair), `outline-variant` borders, `surface-container-high` for media placeholder.
- Fix candidates:
  - Subtitle in `primary` @.95 opacity on `surface-container-lowest`: with a *content-derived* primary, tone is guaranteed 40 (light) / 80 (dark) vs surface only for the *default* surface; `surface-container-lowest` is lighter than surface in light mode -> still OK, but opacity <1 on text breaks the role guarantee. Use `primary` at full alpha or `on-surface-variant`.
  - "species/background" line: `on-surface-variant` at .75 opacity is a **disabled-style** treatment (M3 reserves alpha for disabled). Drop opacity.
  - Adv/Dis/Min badges: green/red/orange fill without explicit on-colour -> contrast not guaranteed (green #4CAF50 vs white = 2.8:1; vs black ok).
  - Selected option card: `surface-container-low` + primary border; M3 "selected card/chip" = `secondary-container` (chips) or outline thickness + check; consider `primary-container` or secondary-container fill for clarity.
  - Cards on `surface-container-lowest` with border is a custom recipe; M3 outlined = `surface` + `outline-variant` border; filled = `surface-container-highest`; elevated = `surface-container-low`. Sheet's inner `mdui-card variant="filled"` is then overridden with `!important` to `lowest`. Pick one variant per role and stop overriding.
- Hero tint: dashboard/play re-seeding the whole scheme from image is *exactly* the M3 "content-based dynamic colour" idea. Caveats (M3-compliant practice): (1) limit to a surface where it is meaningful (done: dashboard hero, play); (2) animate between schemes (done via CSS var transition, but `setColorScheme` writes <style> vars and the global `*` transition makes everything lag); (3) keep a persistent brand/seed scheme for non-character screens (done: reset to default); (4) be careful that builder -> uses default seed while editing a character who has a tint (jarring, but defensible).
- Default seed `#ee0feeff`: an 8-digit hex (alpha ff). mdui's `setColorScheme` takes hex; `ee0fee` is a saturated magenta -> yields a rose/brown scheme as seen in screenshots (brown/orange primary on the dashboard). Note the screenshots show primaries in brown (dashboard) and teal (builder, because the visual tests use different tinted characters). Fine.

### 5.2 Typography details
- Mapping in use: label-medium/small for stat labels; body-small `0.8rem` for "text-secondary" (centered!); title-medium for card headlines; title-large for pane headers; headline-medium for HP "important-number"; but the `.dashboard-hero-card__title` is `1.05rem/700` (not a scale style), subtitles `0.825/0.85/0.785rem` (3 different near-identical sizes).
- Expressive: emphasized headline for character name and hero is where Google Sans Flex (already loaded for print) could give "emphasized" weights; Google Sans (non-Flex) is a static font here.
- Uppercase + tracking labels (`SECTION`, `ELF SAGE`, `LAST PLAYED`): M3 label styles are sentence case; uppercase is not in the spec (**DEV-D**: acceptable as a stylistic choice but diverges).

### 5.3 Shape / elevation details
- Cards L(16) consistently; M3 default for cards is M(12) (filled/elevated/outlined), but 16 is a valid choice (Expressive moved toward bigger radii). Hero banner `1rem` literal -> use the token.
- `.card-vertical:hover, .selected { box-shadow: 0 4px 14px }` -- M3 hover on a card is a state layer (+ elevation level1->2 on *elevated* cards only). A hover shadow on an outlined card is non-M3 but harmless.

### 5.4 Motion details
- Positive: `prefers-reduced-motion` handler; mdui's own components animate with mdui motion tokens; `.pseudo-card` uses `--mdui-motion-*` tokens (good).
- Negative: `*{transition: …}` global; `.builder-main key={id}` remount on step change with no transition; mobile overlay appears instantly; `mdui-fab key={nextButtonLabel}` remounts the FAB on label change (no morph); route changes have none.
- M3 prescriptions: card -> detail = container transform; step to step (siblings, ordered) = shared axis X; destination switch = fade through; FAB label change = extend/shrink with spatial spring (Expressive) or emphasized easing (baseline).

### 5.5 Iconography details
- `<mdui-icon name="...">` + Material Icons font (`material-icons.woff2` preloaded, subset?). Names like `shield_moon`, `auto_awesome`, `fitness_center` exist in Material Icons.
- Missing from M3 icon practice: filled/outlined pairs for selection (needs Symbols FILL axis); `mdui-icon` supports `name="check--outlined"`/`--round`/`--sharp` variants only if the corresponding font files are loaded (only one font file here).

### 5.6 Accessibility / targets (measured from CSS + code)
- `DiceRoller`: ~16-20px tall inline chip; many per row on phone; they are the *primary interaction* of the play screen. Needs >=48dp hit area (expand with `::before` inset -12px / or `min-height:48px` wrapper) while keeping the visual chip small (this is the M3 `minimumInteractiveComponentSize` pattern).
- Resource dots (spell slots, hit dice): 12px diamond/circle toggles (from screenshot ~14px) -> same.
- `mdui-button-icon` (40px visual, 48 hit) used for clear (x) at end of list rows: OK on pointer; on phone adjacent to row tap target -> mis-tap risk (clear and select adjacent). M3 pattern: put destructive "clear" behind overflow or long press.
- Custom `StatSlider`: pointer-only. A11y requires role=slider, aria-valuemin/max/now/text, arrow/Home/End keys. mdui-slider (M3 slider w/ discrete ticks + labels) would give this (but not the hatched cap region).
- Option cards = `mdui-list-item` -> focusable and Enter-activatable (mdui) OK; selected state not exposed (`aria-selected`/`aria-pressed`/`aria-checked`); disabled via CSS class only (not `disabled` attribute) in the snippet read (`disabled` boolean passed? cannot verify).
- Only 3 occurrences of `aria-`/`role=` in all TSX (DiceRoller x1 role+tabIndex, plus two more). Icon-only buttons rely on `title`/`icon` (mdui-button-icon has no accessible name unless `label` attr given; none seen).
- Text over images (option cards, hero): contrast depends on gradient; check at worst-case images (light art).

---------------------------------------------------------------------
## 6. SCREEN-BY-SCREEN ASSESSMENT AND M3 PRESCRIPTION

### 6.1 App-level navigation
Current: 4 views, no nav component. Destinations by role:
- **Dashboard** = the only top-level destination (home/library).
- **Builder** = task flow (create/edit). **Play** = a "detail" of a character (and the main use). **Print** = utility sub-screen. Settings-like actions (theme, language, debug, samples, import) live in overflow menus on two screens.

M3 reading: a navigation bar/rail needs >=3 *equal-importance, always-reachable* destinations. Aspida has 1-2 (Characters, maybe Settings). So **no navigation bar/rail is required** -- this is the defensible baseline: a single-destination app with a top app bar + FAB. That said, as soon as there are >=2 peer destinations (Characters / Library-compendium / Settings), M3 says compact: nav bar, medium+: rail, large/xl: expanded rail/drawer. A **Settings** destination (theme, language, sample characters, debug, import/export) would cleanly remove 5 overflow items from two screens. Recommendation: introduce (Characters | Settings) only if more destinations are planned; otherwise keep the top-bar+overflow and just fix the details (move theme/language into Settings **dialog** or screen).
- Back behaviour: M3/Android expects back = up the hierarchy and **predictive back**; the app has "history entries remember the view they were pushed from" (recent commit) -> consistent.

### 6.2 Dashboard
**Role in M3: feed** (grid of equal cards, adaptive columns) with a **FAB** for the primary action ("New character"); top-level destination with large/medium app bar.
Gaps:
1. **FAB vs. app-bar button** [verified CORRECTION]: extended FAB on compact, filled text button in the app bar on >890. m3 app bars (https://m3.material.io/components/top-app-bar/guidelines): 'only one action, two if necessary'; the primary action 'should alter or exit the entire page'; to boost a primary action 'change the style of the icon button to filled or tonal, consider a wide icon button; avoid multiple filled or tonal buttons'; and 'avoid placing an overflow menu in the app bar when possible' (put many actions in a toolbar). So a filled New button is a *tolerated* app-bar pattern, but New-character is a *create* action = FAB territory, and the app bar here has avatar/icon + button + 5-item overflow (breaks '1-2 actions, no overflow'). FAB rules (https://m3.material.io/components/floating-action-button/guidelines): medium FAB 'most recommended' (works best compact/medium), large for expanded+, **small FAB no longer recommended**, 'don't display multiple FABs', a FAB may become an extended FAB on larger screens, or open a FAB menu. Consistency fix stands (FAB at all sizes; rail-slot FAB when a rail exists).
2. Hero card: fine as an **Expressive/"hero image" feed item** (feed layouts may enlarge an item "to draw attention", canonical-layout doc), but it uses a bespoke gradient + texture recipe. Defensible, but should be a *card* with proper media + content slots, and the overlay should use `surface`-role scrim only; text over image should be `on-surface` on a surface-coloured area (it is; clever) rather than over-image text.
3. List row cards (96px image + text) are **list items with leading image** (M3 "list item, 3-line with leading image 56/80dp") shown as outlined cards. Choose one: M3 *list* (dividers, no borders) or M3 *card grid*. A card whose purpose is only navigation-to-detail is acceptable in a feed (cards = "containers for related content and actions about a single subject"); fine.
4. Desktop 3-col grid max width ~1130px: at large/xl it should add columns (feed: min column width) or constrain intentionally, not leave bars.
5. Lost: no search/sort/filter though dashboard may list 50+ characters (the visual test seeds samples).
6. Menu overflow with 5 items incl. Debug in the primary menu: M3 menus should be short lists of related actions; split into Settings.
7. FAB overlap: bottom padding exists (100px) but the screenshot still shows overlap since it's a scroll position artifact; correct pattern: FAB hides on scroll down (extended -> collapses to icon on scroll, M3 "extended FAB collapses on scroll").

**Target layouts (text wireframes)**
Compact (<600): large/medium collapsing app bar "Characters"; feed 1 col; featured card first; FAB extended -> collapses on scroll.
```
+----------------------------------+
| Aspida                       [?] |   top app bar (medium, collapses)
| Characters                       |
+----------------------------------+
| [ HERO: last played        ]     |
| [ big image + name/class   ]     |
| Other characters                 |
| [img] Elara Grieve        >      |
| [img] Riven Steel         >      |
|                       [+ New  ]  |   extended FAB -> FAB on scroll
+----------------------------------+
```
Medium (600-839): feed 2 columns; rail (if >1 destination) at left with FAB slot in rail ("New" FAB at rail top); app bar small.
```
+----+-----------------------------+
|[+] | Characters            [s][?]|
| ⌂  | [hero ................... ] |
| ⚙  | [card][card]               |
|    | [card][card]               |
+----+-----------------------------+
```
Expanded (840-1199): rail + feed 3 col; or list-detail "characters | preview+actions" (see below).
Large/XL (>=1200): expanded rail (labels) / permanent drawer + 3-5 col feed, **or** list-detail: list of characters (left, 360px) + selected character's *summary pane* (right; "Play", "Edit", "Print", "Export" actions) -- this is the M3-idiomatic use of big screens for a library app; Play still opens full-screen.
Priority: SHOULD (large/xl list-detail), MUST (FAB consistency, adaptive columns).

### 6.3 Builder
**Role in M3: list-detail** where list = step tree (progress + current values) and detail = the option picker. Also a **wizard** (sequential, ordered) -- M3 has no stepper component (there is no "stepper" in M3; Material's guidance for multi-step flows: top app bar + progress indicator or tabs for peer sections, and "back/next" actions at the bottom of the content). The current vertical stepper (accordion) is a custom pattern.
Gaps:
1. **Layout switch**: media-query at 890 and JS snapshot. M3: expanded (>=840): two panes (list 360dp fixed, detail flexible) -- the app gives 1:1.8 fractions (okay) but starts at 891; **medium (600-839)** currently one-pane overlay: M3 says medium may show either one or two panes; for list-detail at medium the Compose adaptive default is *one pane* (list-detail `ThreePaneScaffold` adapts to single pane below expanded) -> fine; but must preserve state across class changes (selected step survives rotate/resize). Currently `isMobile` stale.
2. Compact detail is a custom full-screen overlay (`position:fixed; top:64px`) with its own back handling and z-index 100 (below the FAB container z-index 1000). M3: in compact list-detail the detail is a **separate screen** (push in nav stack; back = list) with the top app bar showing the item title; or a **full-screen dialog** if it's modal-ish. Making it a real route (`#/builder/<step>` already exists!) is both M3-correct and cheaper than the overlay.
3. **Step navigation as 4 accordion sections** [verified CORRECTION of first draft]: M3 has no stepper, and the two obvious substitutes are *wrong* for an ordered wizard: tabs 'organize related content at the same level... don't use tabs to move through sequential content that needs to be read in a particular order'; navigation bar = 'three to five main pages in the product' for top-level destinations, 'not for accessing single tasks'. Origin/Class/Abilities/Arsenal are sections of ONE task. Recommended m3-consistent shape: the **list pane IS the step list** (list-detail: list = steps with status/summary, detail = picker); compact = list screen then pushed detail with back; completion shown with leading icon/state + a **progress indicator** in the app bar; no nav bar/rail inside the builder. If categories are treated as freely-orderable peers (owner decision, Open Question 2), then primary tabs under the app bar are acceptable for the *list pane's* category filter, not a nav bar.
4. **Next/Previous**: two FABs [verified]. m3: 'don't display multiple FABs on a single screen'; chips guidance: 'actions that progress people to the next or previous step should always be displayed as buttons' and 'no more than 3 buttons in a single arrangement'. The baseline *bottom app bar is no longer recommended* ('use toolbars'); mdui's bottom-app-bar is therefore also dated. Recommended: sticky action row (Previous = text/outlined, Next/Save = filled) at the bottom of the detail pane; or a docked toolbar (global actions) / floating toolbar (page-contextual) from Expressive; or ONE FAB (Next). Not two FABs.
5. **Selection grid**: cards-with-image options, single vs multi-select. M3 components: *selectable cards* are not a distinct component; for choose-one-of-N with rich content, M3 uses a **list with radio/selected state** or **cards with selected state (outline + check)**; for multi-choose, **filter chips** (compact options) or **checkbox list**. The art-cards are a defensible content-first deviation for species/class (they carry artwork); [verified: lists page 'use lists for communicating or selecting discrete items'; 'checkboxes to select multiple, radio buttons to select a single item'; 'lists should extend edge-to-edge in compact windows; selecting an item opens a details page'; cards page: don't put text on images] for skills/feats (text only, 2-line) a **list with trailing checkbox/radio** or **filter chips** is the right component and is far denser/faster to scan. Recommendation: two renderers: *art cards* where `artworkUrl` exists, *list/chips* otherwise (and "limit reached" shown as a **supporting text counter** "3 of 4 chosen" + disabled remaining items, with `aria-disabled`).
6. **Counter/progress**: pending count badges on category titles (OK, M3 badges are for nav items) and `isComplete` -> Save. Good.
7. **Auto-Pick duplicated** (bar + pane). M3: contextual actions live in the top bar *or* the content, not both; Auto-Pick is a *secondary* action -> **overflow or a tonal/outlined button in the detail header**; on compact, a top-bar icon button (`auto_awesome`) with tooltip.
8. **Abilities/Stat allocator**: custom slider ~ M3 **slider with discrete values + value indicator + a point-buy total in supporting text**; track-segment colours exist for creation/point-buy/origin ranges (a *custom* multi-zone slider; justify as domain-specific, but keep ARIA + keyboard + 48dp thumb).
9. Search/filter: no search for long lists; M3 *search bar / chips filter* above the grid (spells, feats).
10. "Selection Overview" empty detail (handshake icon + text) = M3 placeholder pane in list-detail (OK; M3 shows placeholder when no selection at expanded).

**Target layouts**
Compact [REVISED]: top app bar (back + step title + Auto-Pick icon) / content = the **step list** (status icon + current value per row, progress indicator in the bar); tapping a step PUSHES the detail (route) with back arrow; sticky action row (Previous / Next) or one FAB 'Next'. No nav bar/tabs for the 4 categories (sequential single task). The wireframe below shows category headers as list section headers, not tabs.
```
Level 1 (category list)           Level 2 (step detail)
+------------------------+        +------------------------+
| ← Build   Wizard   ⋮   |        | ← Class                |
| Origin ✓  Class ✓ ...  | tabs   | [filter chips][search] |
| ---------------------- |        | [card][card]           |
| Level            8   > |        | [card]                 |
| Class     Wizard     > |        |            [Next ▶]    |
| Subclass  Evoker     > |        +------------------------+
| Feats     Spell…     > |
| [Origin][Class][Abil..]| nav bar (4)  (or just tabs above)
+------------------------+
```
Medium [REVISED]: single pane (m3: 'medium: 1 recommended; 2 only for low-density content'; option cards/summaries are medium-density) -- list OR detail with back; same as compact but wider grid (2 cols of option cards); two panes (list 320dp | detail) only if the owner accepts the density tradeoff.
Expanded (>=840) [REVISED]: two panes: fixed list pane 360dp (step list with category section headers) + flexible detail pane (placeholder when nothing selected); no rail needed (single task). Detail pane has sticky bottom action row [Auto-Pick (tonal)] [Previous (text)] [Next (filled)]; selection state only in the list. Large: same, fixed pane 412dp. XL only: optional third pane = standard side sheet (<=400dp) with live character preview:
```
+-----+-------------+--------------------------+-----------------+
|rail | Class ✓     | Class                    | Preview (supp.) |
| ⌂   |  Level   8  | [search][chips]          |  Wizard summary |
| ✓Or |  Class  Wiz | [card][card]  (2-3 cols) |  HP, saves, ... |
| ●Cl |  Subclass.. | [card][card]             |                 |
| ○Ab |  Feats ...  |        [Prev] [Next ▶]   |                 |
+-----+-------------+--------------------------+-----------------+
```
Large/XL [REVISED]: two panes (recommended); extra-large may add the third pane (side sheet preview) -- m3: three panes only at extra-large.
Effort: high (restructure), risk medium. Gains: real list-detail; real route per step; fewer overlays; fewer FABs.

### 6.4 Play
**Role in M3: supporting pane** (main = sheet; supporting = activities) *or* **list-detail**? Apply the discriminator: activities (actions, reactions, spells) are meaningful alone; sheet stats (AC, HP, skill bonuses) are meaningful alone; neither is subordinate. In practice play is a **two-peer-pane dashboard**; M3's closest: *supporting pane* where the sheet = main (identity/vitals persistent) and activities = supporting, or *two equal panes*. Either is within canonical guidance; the 1.8:1 ratio vs M3's 70/30 at expanded: you are at ~64/36, tolerable; at medium M3 says 50/50.
Gaps:
1. **Compact**: sheet (long: stat cards, ~18 skills, saves, slots) above, activities below, *scroll through ~3 screens* to reach actions. During play the *most used* items are HP, AC, actions, spell slots. M3 suggests the supporting content "below main content OR in a bottom sheet" -- a **standard bottom sheet** (peek) for actions or **tabs (Sheet | Actions | Spells)** is the idiomatic fix. Tabs are a *peer-content-switcher* (M3 primary tabs, "organize content at the same hierarchy level"), perfect: Sheet / Actions / Allies.
2. Avatar as menu trigger: M3 avatars in app bars signal *account/profile*, not a character-actions menu. Use an overflow icon (more_vert) or toolbar actions: edit (icon), print, share; avatar can sit as leading content in the title area.
3. Sticky headings, independent scroll, `calc(100vh - 64px)` heights: fine in concept (M3 panes scroll independently). Use `dvh`, and CSS grid with `min-height:0`.
4. Density: justified; see section 7.
5. **Dice**: tiny span buttons; M3 interactive chip/assist chip (`mdui-chip`) with 32dp height and 48dp target is the matching component ("assist chips: smart or automated actions") -> *assist chip* for dice formulas (inline in text: allowed to be smaller if target padded).
6. Resource dots: M3 doesn't have a dot-counter; use **toggle icon buttons** or *checkbox* (selected/unselected) with a 48dp hit area.
7. HP inputs: bare `<input>` with dashed underline -> M3 **text field** (outlined or filled, dense) with label "Current HP", or a *stepper* ("-/+" icon buttons) for ±1 (very common during play). Natural M3-Expressive element: **segmented/connected button group** [-5][-1][+1][+5].
8. Delete: in menu with no confirm -> M3 **dialog** (basic) for destructive action or **snackbar with Undo** (M3 prefers undo).
9. A play-time **toolbar** (Expressive floating toolbar: Short Rest | Long Rest | Roll d20) would unify actions.

**Target layouts**
Compact: top app bar (back, name, ⋮) + **primary tabs** `Sheet | Actions | Spells | Allies`; Sheet tab = condensed header (HP stepper, AC, init, speed) pinned as a **sticky summary card** above all tabs; FAB (small) = "Roll d20".
```
+--------------------------------+
| ← Blair Spark              ⋮   |
| [HP 50/50 (-)(+)] AC10 Init+0  |  pinned summary
| Sheet | Actions | Spells | All |  tabs
|--------------------------------|
|   (tab content, one at a time) |
+--------------------------------+
```
Medium (600-839) [verified CORRECTION]: m3 supporting pane sits BELOW the focus pane at compact AND medium; and 'don't use two panes in medium with high information density' -> for this dense sheet use ONE pane with tabs (Sheet | Actions | Allies) or sheet-over-actions stacked, not 50/50. Expanded+: supporting pane beside, fixed 360dp (not 70/30).
Expanded: **supporting pane** 70/30: main = sheet (stats + skills + vitals) ; supporting = actions (scrolls independently) -- this is what you have; keep.
Large/XL: three columns: [stats+skills | vitals+slots+traits | actions] or sheet 2-col + actions; cap line length ~65ch for the prose lines.
Effort: medium; risk low-medium.

### 6.5 Print
Out of Material Design scope (paper media: no touch, no states, ink/economy). Keep `--print-*` tokens. Alignments worth keeping from MD: use the same *content* tokens (type roles semantics, game-colour pairs defined as monochrome-safe), and ensure the *preview* screen (`PrintScreen` UI around the page) follows M3 (app bar, tonal buttons: "Compact / Ultra-compact" as **segmented button**, "Print" = FAB or filled button). Print page itself: no recommendation.

### 6.6 Dialogs, sheets, menus
- Export/Import dialogs are `mdui-dialog` (centered, scrim). M3: dialogs for decisions/critical info; **full-screen dialog on compact** for complex tasks (Import with textarea + preview). Radius override 20px vs M3 28dp XL. Export (share a link/code) -> **bottom sheet** on compact is a common share pattern (modal bottom sheet) and **side sheet** on expanded for secondary content.
- Menus: dropdown + menu OK (M3 menu). 5-7 items incl. destructive Delete + toggles (theme/language) mixing action and setting types; M3: menu items should be actions; toggles belong in settings (switch in list).
- Debug drawer: modal navigation drawer used as a *side sheet* (right?). M3: side sheets for supplementary content; navigation drawer is for navigation. Fine for dev tooling (**DEV-D**).

---------------------------------------------------------------------
## 7. WHERE M3 CONFLICTS WITH THE APP'S NEEDS (honest positions)

1. **Dense reference sheet vs. M3 touch/spacing.** [REVISED after verifying /foundations/layout/grids-spacing/density] m3 explicitly separates *information density* (layout) from *component scaling*. Dense layout for scan/compare tasks is sanctioned ('dashboards, data tables'). Component scaling (-1..-3) must NOT be applied by default or automatically per breakpoint/pointer; opt-in via a user setting; targets stay >=48dp (pointer >=44dp). *Position:* keep the sheet dense through layout (read-only rows can be compact; no scaling of controls by default); expose an optional 'Compact sheet' user setting for component density; keep dice chips/resource dots visually small with 48dp (44dp pointer) hit areas; keep type in the scale. (Earlier text of this item, superseded:) 
2. **Print-first cards vs. screen cards.** Cards are designed once (CharacterSheet static variant -> print) and re-used on screen in `main-card`. M3 card guidance (rounded, tonal, outlined) is incompatible with ink economy (borders OK, fills not). *Position:* keep the shared *component* with variant `static` for print (already done), but screen styling should come from M3 tokens and the print stylesheet should *flatten* them (it does with `!important`). Remove the dependence of screen CSS on `!important` by switching to `@layer` ordering (print layer after), which also lets the M3 variants be used unmodified.
3. **Game-semantic colour vs. dynamic colour.** Damage-type colours (fire red, cold blue...) must be *recognizable regardless of the dynamic scheme*; M3's answer (custom colours: harmonize hue by ~15-30% toward primary, then derive container/on-colour pairs) preserves meaning while staying in-system. *Position:* generate 12 damage + 3 action-economy roles with `@material/material-color-utilities` `customColor()` (harmonize=false for damage types! Fire should stay fire; harmonize only the action-economy/UI-level ones), define tonal pairs (tone 40/80 text, tone 90/30 container), and use them for icons/badges *with text always in on-surface* (never rely on colour alone: icon + word).
4. **Hero-image tint vs. consistency/legibility.** A per-character scheme is delightful and M3-valid but means the accent colour changes between dashboard and builder. *Position:* keep content-based colour for "character-context" screens (dashboard hero, play, builder *when editing an existing character*), animate it with the spatial "effects" tokens; fall back to the brand seed for lists of many characters (where each card could show its own *tonal swatch* instead of re-theming the page).
5. **Wizard flow vs. M3 navigation.** M3 offers no stepper; sequential flows are an app pattern. *Position:* keep ordered flow semantics (Next/Previous, completion badges) but build with M3 parts: nav bar/rail or tabs for sections; bottom app bar or sticky action row for Next/Prev; linear progress indicator in the app bar for overall completion.
6. **Custom slider/domain widgets.** M3 slider cannot show 3 zones (point-buy cap, origin cap, creation cap) + hatch. *Position:* keep it custom, but make it a first-class a11y control (role=slider, keyboard, 48dp thumb, value in supporting text), follow M3 slider anatomy (handle, track active/inactive, value indicator) and state layers.
7. **Single-page tool vs. navigation bar guidance.** See 6.1; no nav bar until >=2 peer destinations. This is *not* a deviation; it's M3-conformant.
8. **mdui is not Expressive.** "True to latest M3" includes Expressive. Position: M3 (baseline) correctness first (everything in MUST), Expressive as a *deliberate second phase* using tokens (shape scale, emphasized type, motion) not components.

---------------------------------------------------------------------
## 8. PRIORITIZED CHANGE LIST

Reference URLs: all m3.material.io pages cited here were rendered and read on 2026-12-05 (see section 1); developer.android.com pages are secondary. Effort: S <1d, M 1-3d, L 3-7d, XL >1wk. Risk: L/M/H (visual-regression/test impact: visual suite has 3 projects).

### 8.1 MUST (to be true to M3)

**M1. Real window-size classes.** Add `useWindowSizeClass()` (matchMedia listeners for 600/840/1200/1600; width + height classes), expose as CSS data-attribute on `<html data-wsc="compact|medium|expanded|large|xl">` AND a hook; delete `window.innerWidth <= 890`; replace `.mobile-hidden/.desktop-hidden` duplicate DOM with class-driven layout; keep the 890 visual-test breakpoint equivalent. Preserve selected step/scroll across class change.
- Ref: https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes ; https://developer.android.com/develop/ui/compose/layouts/adaptive/support-different-display-sizes
- Screens: all. Effort M, risk M (touch every `@media (max-width: 890px)` ~8 places; builder's `isMobile`).

**M2. Builder = list-detail with routed compact detail.** Expanded: list (step tree) + detail panes (placeholder when none). Compact/medium: one pane at a time; opening a step = navigation (route `#/builder/<step>` exists), back arrow = previous route; remove `position:fixed` overlay. Preserve state between classes (selected step stays selected; list highlights it when widening).
- Ref: https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts (List-detail section)
- Effort L, risk M-H (BuilderScreen, useBuilderModel, router).

**M3. Play = supporting-pane / tabs.** [verified, revised] Expanded+: main flexible + supporting pane **fixed 360dp** (412dp at XL) beside; give main the remaining width (~64/36 today at 1440px ~ 1.8fr/1fr is close at 1000-1200px but drifts at larger widths); medium: single pane with tabs (high density) or supporting below main; compact: **tabs** (Sheet | Actions | Allies) or bottom sheet, with pinned vitals summary. Tabs here are appropriate (peer content at the same level, not sequential).
- Ref [verified]: https://m3.material.io/foundations/layout/canonical-layouts/supporting-pane (below at compact/medium; beside, fixed 360dp at expanded+; bottom sheet useful in compact); https://m3.material.io/foundations/layout/scaffold/panes ; tabs https://m3.material.io/components/tabs/guidelines (related content at the same level, not sequential).
- Effort M-L, risk M (sheet.css 611 lines; print shares components).

**M4. One FAB, not two; builder step list as list-detail list (REVISED after verification).** Replace the Previous+Next FAB pair with a sticky action row in the detail pane: Previous (text/outlined) and Next/Save (filled) -- chips page: step progression 'should always be displayed as buttons', <=3 buttons per arrangement; or ONE FAB (Next). Do NOT replace the stepper with a navigation bar/rail/tabs: m3 says tabs are not for sequential content and nav bars are for 3-5 top-level destinations, not a single task (see 6.3 item 3). Baseline bottom app bar is 'no longer recommended' (toolbars replace it). Show progress with a progress indicator + per-step status in the list.
- Ref: https://m3.material.io/components/floating-action-button/guidelines ; https://m3.material.io/components/tabs/guidelines ; https://m3.material.io/components/navigation-bar/guidelines ; https://m3.material.io/components/chips/guidelines ; https://m3.material.io/components/toolbars/guidelines.
- Effort L, risk M-H.

**M5. Accessibility baseline.** 
 - 48x48 hit areas on dice chips, resource dots, clear (x) icons (visual size may stay).
 - `StatSlider`: role=slider, aria-valuemin/max/now/valuetext, keyboard (arrows, Home/End, PgUp/PgDn), focus ring (or switch to `mdui-slider` where zones not needed).
 - Option cards: expose selected (`aria-selected`/`aria-checked`) and disabled (`aria-disabled`); group role (`radiogroup`/`group` + label).
 - Icon-only buttons: `label`/aria-label; replace `title` tooltips on touch.
 - Colour pairs: adv/dis/min badges with explicit on-colours (>=4.5:1); remove opacity from text roles.
 - Ref: https://developer.android.com/develop/ui/compose/accessibility/api-defaults (48dp; use component semantics); gestures doc ("prefer component gestures").
 - Effort M, risk L.

**M6. Remove global `* { transition }`.** Scope colour transitions to the hero-tint change only (on `body`/surfaces) with effects-fast tokens (~100-200ms for state layers; slower only for theme crossfade, or use View Transitions). Fixes sluggish hover/focus state layers and conflicts with reduced-motion.
- Ref: MotionScheme (effects = colour/alpha, fast/default/slow). Effort S, risk L.

**M7. One card system.** Collapse `mdui-card` (filled/outlined) + `.surface-card` + `.pseudo-card` + `.card-vertical` + `.inner-card` + `.ability-card` into mdui-card variants (elevated / filled / outlined) with token-driven overrides (set `--mdui-comp-card-*` or part selectors in ONE file, not per-feature). Use M3 colour recipes: outlined = `surface` + `outline-variant`; filled = `surface-container-highest`; elevated = `surface-container-low`; selected = `secondary-container` or `primary-container`. Drop `!important` by using CSS `@layer` (vendor < app < print).
- Ref: https://m3.material.io/components/cards/guidelines [verified]: three variants (elevated/filled/outlined) are style-only ('same legibility and functionality'); **'It isn't recommended to place text or icons on images'** - if necessary add a translucent scrim or bounding shape for contrast: the art option cards and the dashboard hero (text over image) deviate; 'don't force content into cards when spacing, headlines or dividers would create a simpler hierarchy' (the 25-row skills list inside a card is fine, the selection grids for text-only options should be lists). Card colour recipes (surface roles) not in page text: **[still unverified]**; use the Android theming doc (selected -> primaryContainer/onPrimaryContainer) as the reference. Effort M, risk M (print overrides).

**M8. Dashboard create action = FAB on all sizes; remove the filled button from the app bar.** Use a rail-slot FAB at medium+ if a rail exists. Collapse extended FAB on scroll. Give `.dashboard-content` bottom padding = FAB height + 16.
- Ref: FAB doc. Effort S, risk L.

**M9. Auto-Pick duplicate; contextual actions placement.** Show Auto-Pick once: top-bar icon button (compact) or detail header tonal button (expanded), never both. Effort S, risk L.

**M10. Material Symbols.** Replace `material-icons.woff2` with a Material Symbols (outlined, variable FILL axis) subset; map selected/unselected pairs (FILL 1 for selected nav/step, FILL 0 otherwise). Needs a `mdui-icon` replacement or CSS `font-family: 'Material Symbols Outlined'` wrapper; mdui `<mdui-icon name>` hard-wires Material Icons, so use a tiny `<Icon>` React wrapper and `<mdui-icon>`'s default slot with ligature text. Subsetting script `tools/fonts/subset.py` exists.
- Ref: https://m3.material.io/styles/icons/applying-icons [verified]; https://fonts.google.com/icons. Effort M, risk M (visual snapshot churn; icon name changes).

### 8.2 SHOULD

**S1. Type-scale hygiene.** Replace literals (0.825/0.785/0.85/0.875/1.05/1.4rem) with scale vars; restrict set to ~8 styles (title-large page, title-medium card, body-large/medium text, label-large buttons, label-medium chips/overlines, headline-small hero, display-small big numbers). Remove uppercase/letterspacing except label styles; no opacity for emphasis.
- Ref: https://developer.android.com/develop/ui/compose/designsystems/material3 (type table; "reduced set"). Effort M, risk L-M (visual).

**S2. Game semantics as custom colours.** Generate roles via material-color-utilities `customColor(source, {name, value, blend})` for 3 action-economy + 12 damage types (blend=false for damage); define `--gc-fire`, `--gc-on-fire`, `--gc-fire-container`, ... per theme; use icon+text. (Today: raw hex, no dark variants.)
- Ref: https://m3.material.io/styles/color/advanced/define-new-colors [verified; 'static colors', formerly custom colors; harmonize optional]. Effort M, risk L.

**S3. Surface hierarchy.** Page = `surface`; navigation/aside = `surface-container-low` (or no fill); cards = per M7; floating (FAB, menus, dialogs) use `surface-container-high/-highest`. Use `surface-dim/-bright` for the app-level backdrop on expanded (panes as inset containers with 16dp radius, like Google's adaptive apps).
- Ref: Android theming doc ("tonal elevation"). Effort S-M.

**S4. Full-screen dialogs on compact; sheets for share.** Import = full-screen dialog (<600), centered dialog (>=600); Export = modal bottom sheet (compact) / dialog or side sheet (>=840). Dialog radius = token (28dp XL) not 20px.
- Ref: https://m3.material.io/foundations/layout/breakpoints [verified table: compact = simple dialog / **full-screen dialog** / bottom sheet; medium+ = simple dialog / menu]; https://m3.material.io/components/dialogs/guidelines ('dialogs are purposefully interruptive, use sparingly'; low/medium importance -> snackbar; full-screen dialog for 'a series of tasks'); https://m3.material.io/components/side-sheets/guidelines (standard side sheet medium..expanded for supplemental content/filters; modal side sheet preferred in compact); bottom-sheets guidelines. Effort M, risk L.

**S5. Menus & settings.** Split overflow: actions (Edit, Share, Print, Delete) vs preferences (Theme, Language, Samples, Debug) -> a Settings dialog/screen with switches/segmented buttons; Delete -> confirm dialog or snackbar Undo.
- Ref [verified]: menus 'a temporary set of actions; to show actions on screen at all times use a toolbar'; app bar 'avoid overflow menu in the app bar'; lists: 'use selection controls (checkbox/radio/switch) in list items'; snackbar for low importance. https://m3.material.io/components/menus/guidelines ; /snackbar/guidelines ; /top-app-bar/guidelines. Effort M, risk L.

**S6. Motion system.** Define tokens: `--motion-spatial-{fast,default,slow}`, `--motion-effects-{fast,default,slow}` as CSS `linear()`-based springs (Expressive) or cubic-bezier emphasized (baseline) + durations; apply: card->detail container transform (View Transitions API `view-transition-name` on card image/title; the app already has hash routes), step->step shared-axis X, tab content fade-through, FAB extend/shrink.
- Ref: [verified] https://m3.material.io/styles/motion/overview/how-it-works ; /specs (web curve table in 2.8) ; /styles/motion/transitions/transition-patterns (container transform; legacy easing/duration still the basis of transitions) ; MotionScheme. Web recipe: define `--motion-spatial-{fast,default,slow}: cubic-bezier(...) 350/500/650ms` and `--motion-effects-*: 150/200/300ms` from the published table; apply spatial to size/position/radius, effects to colour/opacity. https://m3.material.io/styles/motion/overview/specs ;

**S7. Search & filter in option grids/ dashboard.** Search bar (+ filter chips: source, level, school, proficiency) above long lists; M3 chips (`mdui-chip` filter/assist). 
- Ref: https://m3.material.io/components/search/guidelines ; /chips/guidelines (filter chips = filters for a collection; chips are not for progressing a task; always in a set). I/O 2026 added Expressive search + search app bar (contained style). Effort M-L.

**S8. Large / XL.** Cap measure: single column text max ~72ch; panes with fixed list width (320-360dp); builder 3-pane (list, detail, preview); dashboard list-detail or more columns; play 3 columns.
- Ref: window-size-classes (large, extra-large "desktop displays"). Effort M.

**S10. Debug drawer -> side sheet** [verified: navigation drawer 'no longer recommended' in Expressive; side sheets = supplementary content, modal in compact]. Replace `mdui-navigation-drawer` use in `DebugDrawer` with a (modal) side sheet pattern (mdui has no side-sheet; style a dialog/drawer accordingly). Dev-only; effort S, risk L. Ref: https://m3.material.io/components/navigation-drawer/guidelines ; /side-sheets/guidelines.

**S9. Hit the app-bar spec.** Use `variant="medium"/"large"` collapsing bar on dashboard compact (title "Characters"); `center-aligned` not needed. Replace `calc(100vh - 64px)` with CSS grid layout rows + `100dvh`.
- Ref: https://m3.material.io/components/app-bars/overview [verified]: four variants Search / Small / Medium flexible / Large flexible; 'small: in dense layouts or when scrolled'; 'medium flexible: larger headline, collapses to small on scroll'; apply fill colour on scroll; 1-2 actions. Effort S-M.

### 8.3 EXPRESSIVE / OPTIONAL (implement via tokens; components only if hand-rolled)

- **E1 Shape language**: larger radii from the verified ten-step scale (hero/containers XL 28 or XL-increased 32; cards L 16 / L-increased 20), *selected-state shape change* on option cards (radius 16 -> 28; spring spatial fast tokens since corner radius is spatial), asymmetric inner corners for grouped controls. Web has no shape-morph API ('not currently available'): CSS `border-radius` transition only. Ref: https://m3.material.io/styles/shape/corner-radius-scale ; /shape-morph.
- **E2 Emphasized typography** on character name / headlines using Google Sans Flex weight axis (variable) -- already loaded for print; load a screen subset. Effort S-M, bytes.
- **E3 Spring motion** (spatial for movement/size/shape; effects for colour/opacity) via CSS `linear()`; MotionScheme `expressive()` for hero interactions only (card->detail, FAB, dice result), `standard()` for recurring (hover, tabs). Ref: MotionScheme reference.
- **E4 Connected button group** [verified, /components/button-groups/guidelines]: 'connected groups help select options, switch views, or sort; **they should replace the baseline segmented button, which is no longer recommended**' (so mdui `segmented-button` is a baseline-deprecated fallback). Standard group = adjacent buttons respond to selection (width/shape change); same size XS-XL and shape in a group. Use for HP -5/-1/+1/+5 and print-mode choice. Not for Prev/Next progression (use buttons).
- **E5 FAB menu** [verified, /components/fab-menu/guidelines]: 2-6 closely related items; **'don't open a FAB menu from an extended FAB or any other component'**, must be a regular FAB, trailing-aligned; **don't use with a toolbar or navigation rail**. So on the dashboard it works only as a (medium) FAB without a rail; New / Import / Load samples are not 'closely related under one action' -> weak fit; prefer plain FAB (New) and put Import in the overflow/Settings. Optional.
- **E6 Toolbar** [verified, /components/toolbars/guidelines]: docked (full width, global actions) vs floating (contextual to the page, floats over content); standard vs vibrant colours (vibrant can signal a temporary mode e.g. edit); overflow menu when actions don't fit; replaces the baseline bottom app bar. Fit: floating toolbar in play (Short Rest / Long Rest / Roll d20 / Edit) is a good m3 match. mdui has no toolbar: hand-roll.
- **E7 Loading indicator** [verified, /components/loading-indicator/guidelines]: wait <200ms = no indicator; 200ms-5s = loading indicator (shape-morphing); >5s = progress indicator; 'don't transition a loading indicator into a progress indicator'. Fit: lazy builder/print chunks (currently `fallback={null}`): show nothing under ~200ms, then a loading indicator; web has no morph API, so use `mdui-circular-progress`.
- **E8 Flexible app bar** with hero image behind the title on dashboard compact and play (collapses to small), replacing the hand-built hero banner. Ref: secondary (flexible app bar).
- **E9 Wide rail** (collapsed/expanded) if destinations multiply. Ref: navigation-rail doc (Expressive section).

### 8.4 Suggested sequencing
1. M1 -> M6 -> M8/M9 (small, unblock others).
2. M5 (a11y) in parallel; M7 (card system) before M2/M3 to avoid restyling twice.
3. M2 (builder), M3 (play), M4 (nav/FAB).
4. M10 (Symbols), S1, S2, S3.
5. S4-S9; then E-items as a polish pass.

---------------------------------------------------------------------
## 9. QUICK "FOLLOWS M3 / DOES NOT" CHECKLIST

Follows: colour roles via mdui vars; content-based dynamic colour; light/dark; shape scale vars; type vars with fallbacks; state-layer on mdui comps; `prefers-reduced-motion`; top app bar + back arrow; extended FAB on compact for create; menu via dropdown; modal drawer + tabs in debug; badges for counts; placeholder detail ("Selection Overview"); hide-on-scroll bars; independent pane scroll.

Does not: window size classes; reactive layout; nav components where used as navigation (stepper); single FAB; 48dp targets; ARIA on custom controls; consistent card variants; motion tokens/transitions; Material Symbols; Expressive anything; custom colours; density mechanism; bottom-sheet/full-screen dialog; search/filter for long lists; M3 list for list rows; uppercase labels (non-spec).

## 10. OPEN QUESTIONS FOR THE OWNER
1. Is the app meant to gain more top-level destinations (Library/Compendium, Settings)? That decides whether a rail/bar is warranted.
2. Is the stepper's *ordered completion* semantics essential, or may categories be peers (tabs/bar)?
3. Is phone use at the table (compact play) a primary use? If yes, M3 (tabs/bottom sheet) for play compact becomes top priority.
4. Appetite for an Expressive pass hand-rolled on top of mdui vs waiting for mdui 3 (author-stated Expressive target).
5. (Resolved in second pass) Remaining unverified items are listed at the end of section 1. Two decisions still need the owner: the builder section model (sequential vs free-order) and whether to add an opt-in 'Compact sheet' setting.
