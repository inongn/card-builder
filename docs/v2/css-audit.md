# CSS audit (phase C1)

Facts about every stylesheet as of `e2d3386` (before C1), plus the outcome for the files C1 rewrote. The rules that follow from it are in `css-conventions.md`.

Card-view note: the owner is dropping the card view (the activity sheet becomes the only play/print view). Rules that only serve the card view are marked **[card-view]** and are not audited in detail or listed as normalization candidates. Known card-view-only selectors: everything `ActivityCard.tsx` alone uses (`card-grid`, `card-meta-resource`, `text-or-separator`, `card-description-paragraph`), the `aside-card-group` branch in `PlayScreen`, the `!useActivitySheet` branches of `PrintScreen`/`CompactPrintPage` (statblock/card slots in `print.css`), and the card-only rules of `sheet.css`.

## 1. Inventory

| File | Owner | Lines before | Lines after | Raw lengths* | Raw colours* | Bare z-index | Bare font-weight | `!important` | ids |
|---|---|---|---|---|---|---|---|---|---|
| `styles/tokens.css` (+ `tokens/*.css`) | C1 | 86 | 6 + 208 | 0 | 0 | 0 | 0 | 0 | 0 |
| `styles/base.css` | C1 | 433 | 414 | 61 -> 0 | 0 | 1 -> 0 | 7 -> 0 | 6 (all utilities / reduced motion, commented) | 0 |
| `styles/fonts.css` | C1 | 34 | 34 | 0 | 0 | 0 | 4 (`@font-face` descriptors, exempt) | 0 | 0 |
| `styles/index.css`, `vendor.css` | C1 | 16, 1 | 16, 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| `dashboard/dashboard.css` | C1 | 401 | 320 | 73 -> 0 | 15 -> 0 | 8 -> 0 | 10 -> 0 | 0 | 0 |
| `share/dialogs.css` | C1 | 286 | 313 | 78 -> 0 | 18 -> 0 | 0 | 9 -> 0 | 0 | 0 |
| `play/play.css` | C1 | 56 | 54 | 4 -> 0 | 0 | 1 -> 0 | 0 | 0 | 0 |
| `builder/builder.css` | C2 | 953 | 790 | 121 -> 0 | 33 -> 0 | 9 -> 0 | 15 -> 0 | 0 | 0 |
| `sheet/sheet.css` | C2 | 611 | | 64 | 10 | 2 | 11 | 3 | 0 |
| `print/print.css` | C2 | 888 | | 37 | 0 (uses `--print-*`) | 0 | 10 | 3 | 0 |
| `print/print-overrides.css` | C2 | 8 | | 0 | 0 | 0 | 0 | 1 | 0 |
| `debug/debug.css` | debug agent | 493 | | 33 | 10 | 0 | 10 | 0 | 0 |
| `builder/builder.css` | C2 | 953 | | 121 | 33 | 9 | 15 | 0 | 0 |
| `sheet/sheet.css` | C2 | 572 | 528 | 61 -> 0 | 10 -> 0 | 2 -> 0 | 11 -> 0 | 3 -> 0 | 0 |
| `print/print.css` | C2 | 826 | 655 | 36 -> 0 | 0 | 0 | 10 -> 0 | 3 -> 1 (`.app-main-layout` padding vs mdui's inline style, commented + stylelint disable) | 0 |
| `print/print-overrides.css` | C2 | 8 | deleted (with the `override` layer) | 0 | 0 | 0 | 0 | 1 -> 0 | 0 |
| `debug/debug.css` | C2 | 50 | 56 | 2 -> 0 | 0 | 0 | 1 -> 0 | 0 | 0 |

\* Counted outside custom-property definitions: any `px/rem/em/in/ch/pt/vw/vh/ms/s` literal (except `100vh`/`100vw`), any hex or `rgb[a]()` with numbers or a bare alpha. "After" is 0 by construction: the rewritten files keep their off-scale numbers only inside named custom properties (35 across base, dashboard, dialogs; all listed under Normalization candidates).

CSS gzip: 16.4 kB (esbuild, before) -> 16.6 kB (Lightning CSS + rewritten files; the token files and local properties add bytes); initial JS 217.9 kB gzip, budget 250 kB.

## 2. Raw values by category (before C1, all files)

Counts are uses of a literal inside a normal declaration (token uses excluded). File key: `B` builder, `D` dashboard, `X` debug, `P` play, `R` print, `O` print-overrides, `S` share/dialogs, `H` sheet, `b` base, `f` fonts.

**spacing** (40 distinct, 147 uses)

| value | n | files |
|---|---|---|
| `8px` | 16 | BDHSX |
| `16px` | 16 | BDHSb |
| `12px` | 15 | BDHS |
| `4px` | 13 | BDSX |
| `2px` | 13 | DHRS |
| `24px` | 7 | BDb |
| `10px` | 7 | BDHRSb |
| `6px` | 7 | BHS |
| `1px` | 7 | R |
| `3px` | 4 | HR |
| `48px` | 3 | Bb |
| `1rem` | 3 | BD |
| `64px` | 3 | BPb |
| `36px` | 2 | BX |
| `80px` | 2 | Bb |
| `0.25rem` | 2 | D |
| `0.1in` | 2 | R |
| `14px` | 2 | HS |
| `-4px` | 2 | H |
| `17px` | 1 | B |
| `72px` | 1 | B |
| `0.5rem` | 1 | B |
| `40px` | 1 | B |
| `30px` | 1 | B |
| `32px` | 1 | B |
| `100px` | 1 | D |
| `2rem` | 1 | D |
| `0.75rem` | 1 | D |
| `1.25rem` | 1 | D |
| `1.5rem` | 1 | D |
| `20px` | 1 | D |
| `100vh` | 1 | P |
| `0.2in` | 1 | R |
| `0.15in` | 1 | R |
| `5px` | 1 | R |
| `0.35em` | 1 | H |
| `0px` | 1 | H |
| `0.2em` | 1 | b |
| `2.5vw` | 1 | b |
| `0.5em` | 1 | b |

**sizes** (40 distinct, 80 uses)

| value | n | files |
|---|---|---|
| `100vh` | 6 | BPXb |
| `890px` | 5 | BDHPb |
| `18px` | 5 | HR |
| `20px` | 5 | HR |
| `8px` | 4 | BRX |
| `891px` | 4 | BDPb |
| `64px` | 3 | BPb |
| `36px` | 3 | B |
| `48px` | 3 | BS |
| `96px` | 3 | D |
| `40rem` | 3 | Db |
| `30px` | 3 | H |
| `24px` | 2 | B |
| `2px` | 2 | B |
| `22px` | 2 | B |
| `90px` | 2 | BS |
| `100vw` | 2 | b |
| `350px` | 1 | B |
| `320px` | 1 | B |
| `220px` | 1 | B |
| `380px` | 1 | B |
| `600px` | 1 | D |
| `340px` | 1 | D |
| `140px` | 1 | D |
| `230px` | 1 | X |
| `32px` | 1 | X |
| `200px` | 1 | X |
| `280px` | 1 | X |
| `40px` | 1 | R |
| `12px` | 1 | R |
| `14px` | 1 | R |
| `10px` | 1 | R |
| `15px` | 1 | R |
| `540px` | 1 | S |
| `92vw` | 1 | S |
| `70px` | 1 | H |
| `400px` | 1 | b |
| `1200px` | 1 | b |
| `30vw` | 1 | b |
| `95vw` | 1 | b |

**font-size** (37 distinct, 100 uses)

| value | n | files |
|---|---|---|
| `0.85rem` | 13 | BDHSXb |
| `0.75rem` | 8 | BDSX |
| `0.9rem` | 8 | BDHSX |
| `1rem` | 8 | BDSXb |
| `1.5rem` | 6 | BDb |
| `0.95rem` | 5 | BDHX |
| `0.8rem` | 5 | HRSb |
| `1.25rem` | 4 | BDH |
| `0.7rem` | 4 | HXb |
| `1.05rem` | 3 | BD |
| `1.1rem` | 3 | Sb |
| `0.82rem` | 3 | S |
| `0.825rem` | 2 | BD |
| `0.875rem` | 2 | B |
| `13px` | 2 | X |
| `1.4rem` | 2 | HX |
| `0.88rem` | 2 | S |
| `1.3rem` | 1 | B |
| `48px` | 1 | B |
| `1.2rem` | 1 | B |
| `0.785rem` | 1 | D |
| `3rem` | 1 | D |
| `2.5vw` | 1 | D |
| `1.85rem` | 1 | D |
| `1.2vw` | 1 | D |
| `2.5rem` | 1 | D |
| `1.6rem` | 1 | X |
| `12px` | 1 | X |
| `36px` | 1 | X |
| `0.85em` | 1 | R |
| `0.78rem` | 1 | S |
| `0.84rem` | 1 | S |
| `0.7em` | 1 | H |
| `0.6rem` | 1 | H |
| `0.9em` | 1 | H |
| `.9rem` | 1 | b |
| `4rem` | 1 | b |

**font-weight** (8 distinct, 76 uses)

| value | n | files |
|---|---|---|
| `700` | 27 | BDHRSb |
| `600` | 21 | BDHRSX |
| `bold` | 11 | BDHb |
| `500` | 10 | BHSXb |
| `400` | 3 | Df |
| `400 700` | 2 | f |
| `normal` | 1 | B |
| `800` | 1 | H |

**line-height** (13 distinct, 24 uses)

| value | n | files |
|---|---|---|
| `1.4` | 4 | BSb |
| `1.2` | 4 | HR |
| `1.45` | 3 | BHS |
| `1.25` | 2 | BR |
| `1.1` | 2 | DR |
| `var(--print-lh-body)` | 2 | R |
| `1` | 1 | B |
| `1.35` | 1 | B |
| `1.5` | 1 | B |
| `1.6` | 1 | X |
| `0.9` | 1 | R |
| `var(--print-lh-tight)` | 1 | R |
| `1.3` | 1 | S |

**letter-spacing** (6 distinct, 12 uses)

| value | n | files |
|---|---|---|
| `0.05em` | 3 | BDH |
| `0.5px` | 3 | DS |
| `var(--print-tracking-label)` | 2 | R |
| `0.08em` | 2 | b |
| `0.01em` | 1 | D |
| `var(--print-tracking-heading)` | 1 | R |

**radius** (11 distinct, 22 uses)

| value | n | files |
|---|---|---|
| `50%` | 4 | BS |
| `12px` | 4 | DHS |
| `8px` | 3 | S |
| `16px` | 2 | BD |
| `20px` | 2 | Sb |
| `6px` | 2 | S |
| `1rem` | 1 | D |
| `0.5rem` | 1 | D |
| `9999px` | 1 | X |
| `14px` | 1 | S |
| `4px` | 1 | H |

**border-width** (4 distinct, 41 uses)

| value | n | files |
|---|---|---|
| `1px` | 28 | BDHRSXb |
| `2px` | 9 | BHSX |
| `1.5px` | 3 | B |
| `0.5px` | 1 | H |

**colour** (41 distinct, 62 uses)

| value | n | files |
|---|---|---|
| `rgba(239, 83, 80, 0.25)` | 4 | B |
| `rgba(239, 83, 80, 0.05)` | 4 | B |
| `rgba(0, 0, 0, 0.25)` | 3 | BS |
| `rgba(0, 0, 0, 0.2)` | 3 | DS |
| `rgba(0, 0, 0, 0.1)` | 3 | D |
| `rgba(76, 175, 80, 0.15)` | 2 | BX |
| `rgba(33, 150, 243, 0.15)` | 2 | BX |
| `rgba(0, 0, 0, 0.15)` | 2 | BH |
| `rgba(0, 0, 0, 0.3)` | 2 | BS |
| `rgba(0, 0, 0, 0.6)` | 2 | B |
| `rgba(0, 0, 0, 0.7)` | 2 | BD |
| `#fff` | 2 | BD |
| `#ffd700` | 2 | X |
| `rgba(255, 255, 255, 0.08)` | 2 | S |
| `rgba(76, 175, 80, 0.4)` | 1 | B |
| `rgba(76, 175, 80, 0.25)` | 1 | B |
| `rgba(33, 150, 243, 0.4)` | 1 | B |
| `rgba(33, 150, 243, 0.25)` | 1 | B |
| `rgba(255, 255, 255, 0.15)` | 1 | B |
| `rgba(0, 0, 0, 0.12)` | 1 | B |
| `rgba(0, 0, 0, 0.85)` | 1 | B |
| `rgba(0, 0, 0, 0.05)` | 1 | B |
| `#ffffff` | 1 | B |
| `rgba(255, 255, 255, 0.85)` | 1 | B |
| `rgba(255, 255, 255, 0.9)` | 1 | B |
| `rgba(0, 0, 0, 0.65)` | 1 | B |
| `rgba(255, 255, 255, 0.02)` | 1 | B |
| `rgba(255, 255, 255, 0.06)` | 1 | B |
| `rgba(0, 0, 0, 0.75)` | 1 | B |
| `#333` | 1 | D |
| `rgba(255, 235, 59, 0.4)` | 1 | X |
| `rgba(255, 235, 59, 0.2)` | 1 | X |
| `rgba(158, 158, 158, 0.15)` | 1 | X |
| `rgba(156, 39, 176, 0.15)` | 1 | X |
| `rgba(255, 152, 0, 0.15)` | 1 | X |
| `rgba(233, 30, 99, 0.15)` | 1 | X |
| `rgba(0, 0, 0, 0.45)` | 1 | S |
| `rgba(255, 255, 255, 0.05)` | 1 | S |
| `rgba(255, 255, 255, 0.12)` | 1 | S |
| `#4ade80` | 1 | S |
| `#b00020` | 1 | H |

**shadow** (14 distinct, 14 uses)

| value | n | files |
|---|---|---|
| `0 2px var(--space-1) rgba(0, 0, 0, 0.25)` | 1 | B |
| `0 4px 14px rgba(0, 0, 0, 0.12)` | 1 | B |
| `0 1px 3px rgba(0, 0, 0, 0.6)` | 1 | B |
| `0 1px 2px rgba(0, 0, 0, 0.6)` | 1 | B |
| `0 1px 2px rgba(0, 0, 0, 0.7)` | 1 | B |
| `0 4px 12px rgba(0, 0, 0, 0.25)` | 1 | B |
| `0 0 0 2px rgb(var(--mdui-color-primary))` | 1 | B |
| `0 1px 3px rgba(var(--mdui-color-surface-container), 0.9)` | 1 | D |
| `var(--print-preview-shadow)` | 1 | R |
| `0 16px 40px rgba(0, 0, 0, 0.45)` | 1 | S |
| `0 2px 8px rgba(0, 0, 0, 0.3)` | 1 | S |
| `0 0 0 2px rgba(var(--mdui-color-primary), 0.25)` | 1 | S |
| `0 4px 12px rgba(0, 0, 0, 0.2)` | 1 | S |
| `0 2px 6px rgba(0, 0, 0, 0.15)` | 1 | H |

**z-index** (7 distinct, 21 uses)

| value | n | files |
|---|---|---|
| `1` | 6 | BDH |
| `2` | 4 | BD |
| `3` | 4 | BDH |
| `10` | 3 | BP |
| `1000` | 2 | BD |
| `100` | 1 | B |
| `10000` | 1 | b |

**duration** (9 distinct, 37 uses)

| value | n | files |
|---|---|---|
| `0.2s` | 10 | BS |
| `150ms` | 10 | H |
| `0.15s` | 4 | BSX |
| `0.4s` | 4 | b |
| `0.6s` | 3 | b |
| `0.5s` | 2 | D |
| `0.01ms` | 2 | b |
| `200ms` | 1 | H |
| `120ms` | 1 | H |

**media** (5 distinct, 14 uses)

| value | n | files |
|---|---|---|
| `@media (max-width: 890px)` | 5 | BDHPb |
| `@media (min-width: 891px)` | 4 | BDPb |
| `@media print` | 3 | R |
| `@media (min-width: 600px)` | 1 | D |
| `@media (prefers-reduced-motion: reduce)` | 1 | b |


## 3. Dead and duplicated rules

Dead = no use in `src/**/*.ts(x)`, `tests/`, `index.html` (dynamic names such as `prop-type-badge--${type}` checked by hand).

| File | Dead or no-op rules | Status |
|---|---|---|
| `base.css` | `.text-label`, `.text-value`, `.header-nav`, `mdui-top-app-bar {}`, `@keyframes tooltip-fade-in`, redundant `border-radius` on `mdui-list-item:hover/focus/active` (same value as the base rule), `-ms-overflow-style` | removed |
| `dashboard.css` | `.hero-card`, `.hero-card__art`, `.hero-card__art-gradient`, `.hero-card__header-content`, all `.featured-card__*`, `.featured-hero__action`; `aspect-ratio` repeated in the `min-width: 600px` block; `-webkit-overflow-scrolling` (obsolete); `.other-characters-list` declared three times | removed / merged |
| `dashboard.css` | `.featured-hero__fallback` `background-color`/`color` use `var(--mdui-color-*, #333)` on RGB triplets: the declaration is invalid at computed-value time, so it renders as `transparent` / inherited | removed (identical render); see candidates |
| `dialogs.css` | `animation: fadeIn 0.2s ease-out` references a keyframe that exists nowhere | removed |
| `play.css` | `display: grid`, `gap`, repeated in the phone media block; `-webkit-overflow-scrolling` | removed |
| `builder.css` (C2) | `.builder-content`, `.card-media-placeholder`, `.card-vertical__content`, `.category-section`, `.image-dropzone`, `.image-preview`, `.image-preview-card`, `.option-item-body/-desc/-meta/-title`, `.preset-label`, `.resource-total`, `.stepper-portrait-item`, `.surface-card__body/__header/__label/__value` (`surface-card` itself is used by debug) | removed (C2); also all `.surface-card*` (no TSX uses it, debug included) and the `.dark` slider rules (no `.dark` class exists) |
| `sheet.css` (C2) | `.main-card-subtitle`, `.resource-list`, `.subtitle-line`, `.subtitle-separator`, `.weapon-item` | C2 |
| `print.css` (C2) | `.header-nav`, `.main-content`; **[card-view]** card slots | C2 |
| `debug.css` | `.debug-drawer`; `prop-type-badge--*` are dynamic (alive) | debug agent |
| `builder.css` (C2) | `.builder-content`, `.card-media-placeholder`, `.card-vertical__content`, `.category-section`, `.image-dropzone`, `.image-preview`, `.image-preview-card`, `.option-item-body/-desc/-meta/-title`, `.preset-label`, `.resource-total`, `.stepper-portrait-item`, `.surface-card__body/__header/__label/__value` (`surface-card` itself is used by debug) | C2 to delete after re-grep |
| `sheet.css` (C2) | `.main-card-subtitle`, `.resource-list`, `.subtitle-line`, `.subtitle-separator`, `.weapon-item`, `.pseudo-card.active/.selected` (no TSX sets them), the `:hover` fill and `--card-bg` fallbacks of `.activity-sheet-item` (always beaten by the `!important` fill), `.hp-input[type=number]` and the spin-button rules (the field is `type=text`), `.activity-sheet-line p` (the Markdown `p` is replaced by a div), `.dice-roller-text`, `minimal`, `.statblock-stat-item`, `.card-subtitle` colour (invalid, see section 9) | removed |
| `print.css` (C2) | `.header-nav`, `.main-content`, `.cps-page` (no element has it) with its grid rules, `.cps-extra`, `.cps-line strong/em` and `.activity-sheet-line strong` (no-ops: same colour/weight inherited), the `.activity-sheet-line span/p` colour (inherited), `.print-mode .saves-list/.resource-qty/.resource-recovery/.show-on-print/.hide-on-print` (the play main card is never inside `.print-mode`; the `@media print` rules for printing the play screen stay), `.aside-card-group {margin-bottom: 0}` (no margin set), `.print-mode mdui-icon[style*="var(--color-accent)"]` (see below), the `font-size: .85em` of the statblock section header (beaten by the `*` rule), `0.15in`/`0.2in` paddings overridden later | removed |
| `print.css` (C2) | `.print-mode mdui-icon[style*="var(--color-accent)"]` was **not** dead (accent terms get that inline colour from `TermIcons`); it is now the `icon-accent` class, so the `!important` against the inline style is gone | replaced |
| `debug.css` | none left (`.debug-drawer` is used by `DebugDrawer.tsx`) | kept |
| `debug.css`, `base.css` | `.empty-state`, `.icon-accent`, `.stack-sm`, `.cluster`, `.flex-1`, `.section-title` are used by debug TSX: keep these utility names stable | n/a |

Duplicated: the dashboard row and the featured banner repeat the same subtitle styling (now one shared group); `.section-title` and `.title-secondary` repeated six declarations (now one group); `rgb(var(--mdui-color-outline-variant))` with `1px solid` appears 9 times (now `--border-subtle`).

## 4. Specificity

| File | Max compound selectors | Notes |
|---|---|---|
| all C1 files | 2 | 2 only for `.mdui-theme-light/dark .x`, `.x > *`, `.play-content__aside .title-primary` |
| `builder.css` | 2 | 2 only for state/context (`.x.is-y .z`, `.x .y` inside a block); 1 `::part` |
| `sheet.css` | 3 | 15 two-part, 1 three-part |
| `print.css` | 4 | 123 two-part (`.print-mode .x`), 18 three-part, 4 four-part (`.print-mode .statblock-card .auto-fit-inner *` / `.card-content` / `.card-description`) |
| `debug.css` | 2 | |

No ids anywhere. `!important`: base (6: `.col-span-full`, `.mobile-hidden`, `.desktop-hidden`, 3 reduced-motion lines, all commented), sheet (3: activity row fill/border, wins over `:hover`), print (3: display none, ink colour, `font-size: inherit`, padding 0), print-overrides (1, the `override` layer exists only for it). Builder already has none. After C2: sheet 0, print-overrides and the `override` layer deleted, print 1 (`.app-main-layout` padding against mdui's inline style); the auto-fit size is now the custom property `--auto-fit-size`, so print overrides it by layer order, and `.icon-accent` replaced the inline-colour attribute selector.

## 5. mdui overrides

| Mechanism | Where | Count |
|---|---|---|
| `::part(...)` | base (select menu/text-field/chips/chip, list-item description, text-field container, navigation-drawer panel x2), dialogs (dialog panel), builder (list-item container) | 12 |
| Host attribute selectors | base (`mdui-list-item[active]`, `mdui-text-field[focused]`, `mdui-navigation-drawer[mobile]`), print (`mdui-card`-related) | 5 |
| Element selectors that restyle mdui hosts globally | base (`mdui-list-item`, `mdui-text-field`, `mdui-chip`, `mdui-collapse`, `mdui-divider`, `mdui-ripple`, `mdui-select`), builder (`mdui-fab`, `mdui-text-field`, `mdui-list-item.card-vertical-item`) | 20 |
| Redefined mdui token | dialogs (`--mdui-shape-corner-extra-large`), base (`mdui-ripple --shape-corner*`) | 3 |
| Fallbacks on mdui vars (`var(--mdui-typescale-body-small-size, 0.8rem)`) | 30 occurrences across base/dashboard/builder/sheet; the fallback never applies and was usually different from the real value (real body-small is 0.75rem) | removed in C1 files |

`--mdui-motion-duration-short1` was written with a `150ms` fallback in sheet/builder; the real value is 50ms. Keep the token (that is what renders); do not "fix" it to 150ms.

## 6. Naming inconsistencies

| Issue | Where | Action |
|---|---|---|
| Block name differs from its elements (`featured-hero-banner` vs `featured-hero__*`) | dashboard | renamed `featured-hero` |
| Layout block named for content (`other-characters-list`, used for all characters) | dashboard | renamed `dashboard-list` |
| Elements named with a hyphen instead of `__` (`play-content-main/-aside`) | play | renamed `play-content__main/__aside` (test selector updated) |
| Descendant tag selector in dialogs (`.recipe-dialog__avatar img`) | dialogs | `recipe-dialog__avatar-img` |
| Modifier without base (`recipe-icon--x`, no `.recipe-icon` rule) | dialogs | `.recipe-icon` base added |
| State as bare words (`active`, `selected`, `used`, `completed`, `disabled`, `minimal`, `options-active`) | builder, sheet | convention: `is-*`; C2 may keep bare words where TSX renaming is not worth it |
| Prefix families (`option-item-*`, `card-vertical__*`, `option-card-vertical`, `surface-card`, `step-*`, `cps-*`, `aside-card-group`, `activity-sheet-*`) with no consistent block | builder, sheet, print | C2 |
| Utility names mixed with component names in `base.css` (`.container`, `.empty-state`) | base | left; used by 10+ TSX files and tests |
| Custom properties: `--space-*` (scale), `--print-*`, `--hero-primary-rgb`, `--slider-*`, `--dots-per-row`, `--main-card-height`, `--page-w` | various | convention: `--<block>-<thing>` |

## 7. Breakpoints and Lightning CSS (decision)

Raw breakpoints in use: `(max-width: 890px)` x5 and `(min-width: 891px)` x4 (an exact complement pair), `(min-width: 600px)` x1, plus `print` x3 and `prefers-reduced-motion`. No other widths. For comparison mdui's own tokens are 600/840/1080.

**Decision: adopted.** Vite now uses Lightning CSS (`css.transformer`, `build.cssMinify`, `drafts.customMedia`, `lightningcss` devDependency). `tokens/media.css` defines `@custom-media --narrow (max-width: 890px)`, `--wide (min-width: 891px)`, `--sm-up (min-width: 600px)`. Checks:

- `@custom-media` defined unlayered works when used inside `@layer app` blocks after `@import ... layer()` inlining; output media queries are `(max-width:890px)`/`(min-width:891px)`/`(min-width:600px)`, byte-for-byte the previous form because targets are pinned (Chrome 107, Edge 107, Firefox 104, Safari 16: Vite's default baseline); without targets Lightning emitted range syntax (`width <= 890px`), which Safari 16.0-16.3 lacks.
- Built CSS diffed against the esbuild output after normalising both: only formatting-equivalent differences (`to right` -> `90deg`, gradient stop order, `background-position: center` -> `50%`, split vendor scrollbar selectors, two `--lightningcss-light/dark` helper declarations injected for mdui's `color-scheme`).
- Size with only the transformer swapped: 93.7 kB vs 94.3 kB (gzip 16.3 vs 16.4); `npm run budget` unaffected (JS only).
- Visual suite: 30 passed.
- Nesting: not used yet; Lightning lowers it for these targets, so it can be adopted later (conventions allow one level for state/pseudo/media).

## 8. Visual-suite flake (pre-existing, not caused by C1)

`desktop light en > export dialog and import preview` compares a textarea that was `fill()`ed while the dialog opens; the caret scroll position is timing-dependent (scrollTop varies by 1 between runs). Under load it fails on the untouched baseline too: `--repeat-each=6` on `e2d3386` failed 4/6, with Lightning CSS 4/6, on C1 6/6 (4 workers busy), while single and normal full runs pass. Treat a failure of only this test as a re-run, then investigate the test (wait for the dialog's open animation before `fill`, or snapshot with the textarea scrolled to a fixed position) rather than the CSS. Not changed here.

## 9. Latent bugs found (rendering preserved)

| Where | What | Rendered today | Intended |
|---|---|---|---|
| `base.css` `@media (min-width: 891px) body` | `rgb(var(--mdui-color--container))` (typo, undefined variable) | `transparent` | `--mdui-color-surface-container`; **visible change on every desktop page** |
| `dashboard.css` `.featured-hero__fallback` | `var(--mdui-color-surface-container-highest, #333)` on a triplet | `transparent`, inherited colour | surface-container-highest bg, on-surface-variant text; visible only for a phone banner without portrait |
| `dialogs.css` `.recipe-preview-card` | `animation: fadeIn` without keyframes | none | a 0.2s fade-in |
| `sheet.css:218` (C2) | `var(--mdui-color-primary, #b00020)` as a colour | invalid, falls back to inherited | `rgb(var(--mdui-color-primary))` |
| `builder.css` | `.dark .custom-slider-tick` (and zone variants) never matched: no element carries `.dark` (mdui uses `.mdui-theme-dark`) | tick is black at 15% alpha in both themes | white tick in dark mode |
| sheet transitions | `var(--mdui-motion-duration-short1, 150ms)` | 50ms | 150ms |
| `sheet.css` `.statblock-card__section` (was `.statblock-section-header`) | `var(--mdui-color-primary, #b00020)` as a colour | invalid, inherited | `rgb(var(--mdui-color-primary))`; declaration dropped, render preserved |
| `sheet.css` `.card-subtitle` | `var(--mdui-color-on-surface-variant)` as a colour | invalid, inherited | `rgb(var(--mdui-color-on-surface-variant))`; declaration dropped, render preserved |
| `sheet.css` `.activity-sheet-item` | `:hover` fill and `--card-bg(-hover)` | never applied: the `!important` fill beat them; the item has a fixed lowest-container fill and only the border changes on hover | `rgba(surface-container-high, .9)` on hover (visible change if wanted) |
| `builder.css` (C2) | `#ffffff`/`#fff` text colours, fixed black/white alphas | | |
| sheet/builder transitions | `var(--mdui-motion-duration-short1, 150ms)` | 50ms | 150ms |

## 10. Normalization candidates (off-scale values kept as named local properties)

Not snapped. Impact is an estimate of the visible change if snapped to the nearest step. Everything below is in a `--component-*` custom property today.

| Value | Where (property) | Nearest step | Impact |
|---|---|---|---|
| body background `transparent` at >=891px | base.css | `--mdui-color-surface-container` (bug fix, see section 9) | whole page background on desktop |
| `0.825rem` | dashboard `--hero-card-subtitle-size` | `--font-size-md` 0.85 / `-sm` 0.8 | 0.4px |
| `0.785rem` | dashboard `--hero-subtitle-secondary-size` | `--font-size-sm` 0.8 | 0.24px |
| `1.05rem` | dashboard `--hero-card-title-size` | `--font-size-xl` 1 / `-2xl` 1.1 | 0.8px |
| `0.01em` tracking | dashboard `--hero-subtitle-primary-tracking` | none (0) | 0.1px |
| `1.1` line-height | dashboard `--featured-hero-title-line-height` | `--line-height-none` 1 / tight 1.2 | ~2px per title line |
| `clamp(1.25rem, 2.5vw, 1.85rem)`, `clamp(0.85rem, 1.2vw, 1rem)` | dashboard featured title/subtitle | fluid type, no scale | n/a (intentional) |
| `100px` | dashboard `--dashboard-fab-clearance` | `--space-9` 64 + FAB height | scroll end gap |
| `340px` | dashboard `--dashboard-column-min` | none | column count at some widths |
| `88px` | dashboard `--dashboard-row-height-estimate` | none (`contain-intrinsic-size`, no visual effect) | none |
| `40rem` | dashboard `--featured-hero-max-height`, base `--boot-measure` | none | banner height cap |
| `96px` | dashboard `--hero-card-size` | `--space-9` 64 / none | component dimension |
| `20px` radius | dialogs `--recipe-dialog-radius`, base `--boot-button-radius` | `--mdui-shape-corner-large` 16 / extra-large 28 | 4px corner |
| `14px` radius | dialogs `--recipe-hero-radius` | `--mdui-shape-corner-medium` 12 | 2px corner |
| `6px` radius | dialogs `--recipe-small-radius`; print `--print-radius` | `--mdui-shape-corner-extra-small` 4 / small 8 | 2px corner |
| `48px` | dialogs `--recipe-avatar-size` | `--space-8` (already 48) | none, could use the token |
| `0.88rem` | dialogs `--recipe-body-size` | `--mdui-typescale-body-medium-size` 0.875 | 0.08px |
| `0.82rem` | dialogs `--recipe-text-size` | `--font-size-sm` 0.8 / `-md` 0.85 | 0.3px |
| `0.84rem` | dialogs `--recipe-pill-size` | `--font-size-md` 0.85 | 0.16px |
| `0.78rem` | dialogs `--recipe-paste-size` | `--font-size-sm` 0.8 | 0.3px |
| `1.45`, `1.3` line-height | dialogs | `--line-height-snug` 1.4 / normal 1.5, `--print-lh-body` 1.3 | up to 1px per line |
| `90px` | dialogs `--recipe-textarea-min-height` | none | textarea height |
| `92vw`, `540px` | dialogs panel | none | dialog width |
| shadows `0 16px 40px .45`, `0 2px 8px .3`, `0 4px 12px .2` | dialogs | `--mdui-elevation-level3`/`level4` (different look) | visible |
| `#4ade80` | dialogs `--recipe-success-color` | no mdui token (tertiary/green is theme-dependent) | colour |
| `0.2em` | base `--divider-margin` | `--space-0-5` 2px (= 0.2em at ~10px) | sub-pixel |
| `2.5vw`, `30vw`, `95vw` | base `--container-gutter`, `--drawer-width`, `--select-max-width` | none | layout |
| `400px`, `24px`, `0.5em` | base select menu/chip fade/padding | `--space-5`, `--space-1`/`--space-2` | few px |
| easing `ease` / `ease-out` everywhere | all | `--mdui-motion-easing-standard` (a different curve) | subtle motion only |
| `0.5px` tracking | dashboard, dialogs (`--tracking-uppercase`) | `--tracking-wide` 0.05em | sub-pixel |
| breakpoint 890/891 | tokens/media.css | mdui `md` 840 | 50px band changes layout |
| `0.825rem`, line-height `1.35` | builder `--card-vertical-media-body-size`, `--card-vertical-media-body-line-height` | `--font-size-md` 0.85 / `--line-height-snug` 1.4 | 0.4px, ~1px per line |
| `1.2rem`, line-height `1.25` | builder `--card-vertical-headline-size`, `--card-vertical-headline-line-height` | `--font-size-2xl` 1.1 / `--line-height-tight` 1.2 | 1.6px, <1px per line |
| `0.95rem` | builder `--portrait-picker-title-size` | `--font-size-lg` 0.9 / `--font-size-xl` 1 | 0.8px |
| shadows `0 4px 14px .12`, `0 1px 3px .6`, `0 1px 2px .6/.7`, `0 2px 4px .25` | builder `--card-vertical-shadow`, `--card-vertical-*-shadow`, `--custom-slider-thumb-shadow` | `--mdui-elevation-level1`/`level2` (different look) | visible |
| `1.5px` border | builder `--custom-slider-cap-border-width` | `--border-width-hairline` 1 / `-thick` 2 | 0.5px |
| `36px` | builder `--stepper-indicator-size` | `--space-7` 40 / `--space-6` 32 | indicator and connector geometry |
| `30px` | builder `--stepper-body-indent-mobile` | `--space-6` 32 | 2px |
| `22px` | builder `--custom-slider-thumb-size` | `--space-4-5` 20 / `--space-5` 24 | 1-2px |
| `72px`, `80px` | builder `--options-list-clearance`, `--builder-screen-main-clearance` | `--space-9` 64 / none | scroll end gap (FAB clearance) |
| `88px` | builder `--options-list-row-estimate` | none (`contain-intrinsic-size`, no visual effect) | none |
| `350px`, `320px` | builder `--instructions-panel-min-height`, `--instructions-panel-text-width` | none | panel height / text measure |
| `90px`, `380px` | builder `--portrait-picker-cell-min`, `--portrait-picker-max-height` | none | thumbnail columns, grid height |
| gradients with `4px`/`8px` stripes | builder `--custom-slider-inactive-hatch`, `--custom-slider-cap-hatch` | none | n/a |
| `rem` spacing -> px tokens | dashboard margins (1rem/2rem/.25rem/.75rem/1.25rem/1.5rem) | same value at the default 16px root | none at default font size; with a user-enlarged root font they no longer scale |

Sheet, print and debug rows are listed below. The remaining C2 file (builder) and debug add roughly the same families: see section 2 for every value; the notable off-scale groups are font sizes `0.6/0.7/0.78/0.82/0.825/0.84/0.88/0.95/1.05/1.2/1.4` rem, line heights `1.1/1.25/1.3/1.35/1.45/1.6/0.9`, radii `6/14/20px`, spacings `3px/5px/10px/14px/17px/20px/30px/36px/40px/72px/80px/100px`, border widths `0.5px/1.5px`, shadows (10 distinct), durations `120ms`, and `.55`/`.65`/`.7`/`.85` alphas.

### Sheet, print, debug (C2)

| Value | Where (property) | Nearest step | Impact |
|---|---|---|---|
| `800` weight | sheet `--adv-dis-indicator-weight` | `--font-weight-bold` 700 | glyph weight of the A/D badge |
| `0.7em` | sheet `--statblock-card-marker-size` (list marker) | none (em) | marker size |
| `30px 18px 20px auto`, `20px 20px auto` | sheet `--main-card-skill-columns`, `--main-card-saves-columns` | `--space-*` has 20 (`--space-4-5`) but not 18/30 | column widths of the play rows |
| `18px`, `30px` | sheet `--main-card-qty-min-width`, `--main-card-recovery-min-width` | `--space-4-5` 20 / `--space-6` 32 | 2px |
| `3px` | sheet `--dice-roller-gap`; print `--print-activity-slot-offset`, `--print-stat-hp-pad`, `--print-statblock-section-gap` | `--space-0-5` 2 / `--space-1` 4 | 1px |
| `0.22` alpha | sheet `--dice-roller-hover-alpha` | `--alpha-20` / `--alpha-25` | tint of the hovered formula |
| `0 2px 6px .15` shadow | sheet `--dice-roller-shadow` | `--mdui-elevation-level1` | hover shadow |
| `0.9em` | sheet `--dice-roller-icon-size` | `--font-size-lg` 0.9rem (em follows the text) | icon size |
| `70px`, `1.4rem` | sheet `--hp-input-max-width`, `--hp-input-size` | none / `--font-size-3xl` 1.5 | HP field |
| `120ms` | sheet `--resource-dot-transform-duration` | `--mdui-motion-duration-short2` 100 / `short3` 150 | dot hover spin |
| `1.45` line-height | sheet `--activity-sheet-line-height` | `--line-height-snug` 1.4 | up to 1px per line (every activity line) |
| `150ms ease` transitions | sheet dice roller, HP field, activity item, dots | `--mdui-motion-duration-short3` (equal, used) | none; easing stays `ease` |
| `var(--mdui-motion-duration-short1, 150ms)` | sheet statblock card | the token (50 ms) is what rendered; kept | 100 ms |
| `0.1in` | print `--print-panel-gap` (panel gap and padding; the `0.15in`/`0.2in` variants were overridden or unused) | none (physical unit) | column gutter |
| `5px` | print `--print-item-gap` | `--space-1` 4 / `--space-1-5` 6 | 1px |
| `20px` | print `--print-stat-blank-height` (write-in line) | `--space-4-5` (already 20) | none, could use the token |
| `1.1`, `0.9` line-height | print `--print-stat-label-line-height`, `--print-icon-line-height` | `--line-height-none` 1 / `--line-height-tight` 1.2 | sub-pixel |
| `18px 8px 14px 1fr`, `10px 15px 1fr` | print `--print-row-skill-columns`, `--print-row-save-columns` | partly `--space-2`, `--space-3-5` | column widths |
| `12px`, `18px` | print `--print-qty-min-width`, `--print-recovery-min-width` | `--space-3`, `--space-4-5` 20 | up to 2px |
| `11 / 8.5`, `8.5 / 11` | print `--print-page-ratio` | none (page ratio) | none |
| `color: black` | print `.print-half`, `.statblock-card--static` | `rgb(var(--black))` (equal, used) | none |
| `ui-monospace, monospace` | debug `--debug-json-font` | `--font-mono` (a longer fallback list) | font fallback on some systems |
| `50vh` | debug `--debug-json-max-height` (the sheet width is `--pane-fixed-width`) | none | layout |

## 9. M3 Expressive redesign (since `f4672d9`)

Net CSS change of the redesign: 19 stylesheets, +716 / -684 lines (`git diff --numstat f4672d9 -- '*.css'`). Added: `tokens/{type,shape,motion,layout}.css` (+119 incl. media), `ui/ui.css` (+64, shell, app bar, toolbar). Rewritten: `builder.css` (+263 / -351), `dashboard.css` (+158 / -234), `play.css` (+44 / -25), `debug.css` (+34 / -15). `base.css` lost 52 lines: the global list-item and text-field boxed styling, the italic list description and the `mdui-navigation-drawer` rules (the debug side sheet styles itself). Removed with them: the `--drawer-width` and `--app-bar-height` tokens, the stepper rules in `builder.css`, the `--main-card-height` padding rule and the `ResizeObserver` that published it.

New stylesheet facts: raw lengths and colours outside custom properties 0, `!important` 0 added, ids 0. Component-local custom properties are named at the top of each file. Print is untouched: `print.css` gained one rule (`.print-screen { font-family: var(--print-body-font) }`) because the rest of the app moved to Roboto Flex while paper keeps Google Sans. Play restyles of shared classes (`.activity-sheet-item`, `.title-primary`) are scoped under `.play-screen` so the print route keeps the originals.
