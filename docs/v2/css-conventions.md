# CSS conventions

Binding for every stylesheet in `src/`. Tokens live in `src/styles/tokens/`; the reasoning and the per-file inventory are in `css-audit.md`.

## 1. Layers

`src/styles/index.css` declares `@layer vendor, override, app, print;`.

| Layer | Holds |
|---|---|
| `vendor` | `mdui/mdui.css` only |
| `app` | everything else: `base.css` (reset, utilities, mdui theming), feature stylesheets |
| `print` | `features/print/print.css` (wins over `app` by layer order, no `!important`) |
| `override` | the few print declarations that must beat an `!important` in `app` (the earlier layer wins for `!important`). Should shrink to nothing. |

Tokens and `@custom-media` are **unlayered** (`tokens.css`), imported first. Feature CSS is imported from `index.css` with `layer(app)`; a component's CSS lives next to the component (`features/<x>/<x>.css`).

## 2. Tokens only

Raw values are written exactly once, in a custom-property definition. Everywhere else a declaration uses a token.

A literal is allowed in a normal declaration when it is: `0`, `auto`, `none`, `inherit`, `currentcolor`, `transparent`, any percentage, `fr`, `fit-content`/`min-content`/`max-content`, `100vh`/`100vw`/`100dvh`, a CSS-wide or keyword value, a unitless ratio in `aspect-ratio`, `flex`, `grid-column` / `grid-row` spans, `scale()`/`order`, an angle (`45deg`, `to right`), or a `calc()` / `clamp()` / `minmax()` that combines only tokens and the literals above.

Everything else (px, rem, em, in, vw ≠ 100, ms/s, hex/`rgb()` numbers, bare `z-index`, `font-weight`, `line-height`, alpha numbers) must be a `var(--token)`.

Where a token comes from, in order:

1. **mdui token** if mdui has one: `--mdui-color-*` (triplets, `rgb(var(--mdui-color-primary))`), `--mdui-shape-corner-*`, `--mdui-elevation-level*`, `--mdui-motion-duration-*`, `--mdui-motion-easing-*`, `--mdui-typescale-<role>-<size|weight|line-height|tracking>`. Never add a `var()` fallback to an mdui token (mdui is always loaded; a fallback only hides drift).
2. **Global scale token** from `src/styles/tokens/scale.css` (spacing `--space-*`, `--font-size-*`, `--font-weight-*`, `--line-height-*`, `--tracking-*`, `--border-width-*`, `--z-*`, `--alpha-*`, `--blur-*`, `--black`/`--white` triplets). Semantic aliases are in `semantic.css`; game colours in `game.css`; print in `print.css`.
3. **Component-local custom property** for a value that is a real, named component dimension or an off-scale design value. Declared at the component root in the component's own stylesheet, prefixed by the block name (`--hero-card-size: 96px`), consumed with `var()`. This is the only place a magic number may live besides `tokens/`. Never snap an off-scale value to the nearest step: name it locally and record it in `css-audit.md` > Normalization candidates.

Do not put component sizes in global tokens. Do not use `rem`/`em` for spacing: spacing tokens are `px`; font sizes are `rem`.

Motion: durations come from `--mdui-motion-duration-*` (all existing 0.15/0.2/0.4/0.5/0.6 s values equal an mdui step). Easing is an mdui easing token or a CSS keyword (`ease`, `linear`).

Shadows, text shadows and gradients with numbers are declared as a component-local custom property (`--hero-card-shadow: 0 4px 12px rgba(var(--black), var(--alpha-25))`), colours inside them still use tokens.

## 3. Naming

BEM: `block`, `block__element`, `block--modifier`, `block__element--modifier`. Lowercase, hyphens inside a word (`dashboard-hero-card__media`). A block is named for the component (`recipe-dialog`), never for its look (`big-red`). Elements do not nest (`a__b__c` is wrong; use `a__c`).

State is an `is-*` class (`is-active`, `is-selected`, `is-disabled`) or a native/ARIA attribute (`[disabled]`, `[aria-expanded]`, `[open]`). Existing bare state words (`active`, `selected`, `used`) are accepted until the owning stylesheet is rewritten.

Generic utilities (`.stack`, `.cluster`, `.spread`, `.text-secondary`, `.icon-small`, `.mobile-hidden`) live only in `base.css`. They are single-purpose and the only rules that may use `!important` besides reduced motion, with a comment saying why.

Custom properties: `--<block>-<thing>` for component-local; scales are `--<category>-<step>`.

## 4. Selectors

- No ids, no `!important` (exceptions: utilities that must beat component display rules, `prefers-reduced-motion`, the `override` layer; each with a one-line comment).
- No qualified selectors (`div.foo`), no tag selectors except in `base.css` reset/typography/mdui element theming.
- Max 3 compound selectors (`.print-mode .x .y`); prefer 1 (a single class). A two-compound rule is for state/context (`.mdui-theme-dark .x`, `.print-mode .x`).
- Style a component through its own classes. Do not reach into another component's elements.
- Breakpoints: `@media (--narrow)`, `@media (--wide)`, `@media (--sm-up)` (see section 7). No raw `@media (max-width: ...)`.
- Nesting: allowed one level only, for `&:hover`, `&:focus-visible`, `&[attr]`, `&::before`, `&::part(x)`, and `@media`. Never nest descendants or build names with `&__el`.

## 5. Styling mdui components

Preference order:

1. mdui's own **attributes/props** in TSX (`variant`, `icon`, `full-width`).
2. mdui's documented **custom properties** on the host (`mdui-dialog.recipe-dialog { --shape-corner: ... }`; names are the unprefixed ones in the mdui docs, e.g. `--shape-corner`, `--z-index`).
3. A host **attribute selector** for state (`mdui-list-item[active]`).
4. **`::part(name)`** for internals, one `::part` per rule, no descendant after it.
5. Never target an mdui internal tag or shadow DOM class.

Global mdui theming (list-item/text-field surfaces) is in `base.css` section "mdui theming". Per-component mdui styling goes in that component's stylesheet, scoped by a class on the host.

## 6. Dynamic values from TSX

TSX never writes presentation through `style={{ ... }}` for static styling. When a value is computed at runtime, set a custom property: `style={{ '--slider-fill': '35%' } as CSSProperties}` and consume it in CSS with a documented fallback: `width: var(--slider-fill, 0%)`. The custom property name is `--<block>-<thing>` and is documented at the top of the component's CSS block. State (selected, used, open) goes via class/attribute, not inline style.

## 7. Breakpoints

Decision recorded in `css-audit.md` section 7: Vite uses Lightning CSS, so `@custom-media` works. Defined once in `tokens/media.css`:

| Name | Query | Use |
|---|---|---|
| `--narrow` | `(max-width: 890px)` | phone/tablet layout |
| `--wide` | `(min-width: 891px)` | desktop layout |
| `--sm-up` | `(min-width: 600px)` | large-phone and up |

`@media print` and `@media (prefers-reduced-motion: reduce)` stay as written.

## 8. Print

All print-only rules live in `features/print/` (layer `print`). Screen stylesheets do not contain `@media print`, except unavoidable cases in the component's own stylesheet that reset a screen-only value, marked `/* print */`. Print literals use `--print-*` tokens (`tokens/print.css`), including physical units (`in`).

## 9. File structure of a stylesheet

1. Header comment: what the file styles, its custom properties.
2. Rules in DOM order: block, then its elements, then modifiers, then state, then `@media`.
3. One declaration per line, grouped: layout (display/position/grid/flex/gap), box (size/spacing/border/radius), type, colour, effects.

## 10. Lint gate

`npm run lint:css` (stylelint) enforces: no `!important`, no ids, max 3 compound selectors, class-name pattern, no raw length/duration/colour literals outside custom-property definitions, no bare `z-index`/`font-weight`/`line-height` numbers. Files not yet converted are listed in `stylelint.config.js` under `ignoreFiles` (TODO list below).

### TODO (remove each ignore as it lands)

- `src/features/builder/builder.css` (phase C2)
- `src/features/sheet/sheet.css` (phase C2)
- `src/features/print/print.css`, `print-overrides.css` (phase C2)
- `src/features/debug/debug.css` (debug rewrite)
