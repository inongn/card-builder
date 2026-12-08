# Material 3 Expressive redesign

The app stays on mdui 2 (which already provides the M3 colour roles, shape, elevation and motion tokens) and adds an Expressive token layer plus new layouts per window size class. The mockup was the visual target; the owner's corrections took priority. Print was out of scope: every `print-*` screenshot passes unchanged.

## Token layer

| File | Adds |
|---|---|
| `styles/tokens/type.css` | Roboto Flex type scale: `--type-<role>` font shorthands (display to label, small to large) and `--tracking-<role>`. |
| `styles/tokens/shape.css` | Corner steps mdui lacks (`large-increased`, `extra-large-increased`, `extra-extra-large`). The rest is `--mdui-shape-corner-*`. |
| `styles/tokens/motion.css` | Spring easings as `linear()` curves with their durations. |
| `styles/tokens/layout.css` | `--page-margin`, `--pane-list-width`, `--pane-fixed-width`, `--top-bar-height`, `--toolbar-height`, `--target-size` (48dp). |
| `styles/tokens/media.css` | Custom media for the window classes next to the old `--narrow` / `--wide`. |
| `styles/fonts.css` | Self-hosted Roboto Flex (variable, wght 300-800, slnt, Latin subset, 36 kB). Google Sans and Google Sans Flex stay for print only. |

`src/app/windowClass.ts` mirrors the limits in JS (`useWindowClass()`, `windowClassForWidth`, `isAtLeast`; unit-tested) for layouts that change the React tree. Reduced motion is respected through the existing global rule.

## Layouts per window class

Window classes: compact < 600, medium 600-839, expanded 840-1199, large 1200-1599, extra-large >= 1600.

| Screen | Compact | Medium | Expanded and up |
|---|---|---|---|
| Shell | Small top app bar (`src/ui/AppBar.tsx`) that elevates on scroll, surface background, page margin 16 | margin 24 | same |
| Dashboard | List-style feed of character cards, one FAB opening a menu (New / Import), settings in the bar | grid, 3 columns | grid, 4 / 5 / 6 columns; featured "last played" card spans two |
| Builder | One pane: the step list, or the open step (back arrow returns to the list); bottom toolbar with progress, Previous, Auto-pick, Next | list-detail from 600: flat step list beside the open step | same, wider list at large |
| Play | Tabs: Sheet, Actions (core, action, bonus, reaction), Features (free action, other; hidden when empty), Allies (only when there are statblocks) | same | Sheet beside a supporting pane (fixed width) with all activity groups and allies; both scroll on their own |
| Play bar | Back, avatar, tonal Edit, overflow menu: Export, Print, Delete (confirm dialog), theme, language, Debug | same | same |
| Debug | Full-width modal side sheet | side sheet at `--pane-fixed-width` | same |

The sheet keeps its density, resource icons, plain rotated-square markers and grouping by activity time. Sheet cards (`.inner-card`) and activity lines are filled tonal containers in the play screen only.

## Components added and removed

Added: `AppBar` / `AppBarAction`, `ConfirmDialog` (basic M3 dialog, used for delete and for clearing saved characters), `StepToolbar`, `DebugSideSheet` (was `DebugDrawer`), `windowClass.ts`. Removed with their CSS: the stepper tree look (`StepNav` is a flat list), the play avatar-as-menu trigger, the `--main-card-height` observer, the debug navigation-drawer rules.

Two behaviours changed to make the layouts work: play and the builder open scrolled to the top (the scrolling layout outlives screens, so the dashboard's scroll was carried over), and a click on a bare-slot step row sets the URL step from the section it sits in.

## Deviations from the mockup

| Mockup | Here | Why |
|---|---|---|
| Search and sort on the dashboard | None; the settings icon opens a menu | No such features exist; no information-architecture change was requested. |
| Navigation rail | None | One top-level destination. |
| Per-character colour tint | Existing hero tint kept, nothing new | Owner decision. |
| Wavy progress indicator | Linear progress in the toolbar | The mockup's was broken; linear is the supported mdui component. |
| Split button for Auto-pick | Plain tonal button | mdui has no split button. |
| Builder list-detail from 840 | From 600 | A 600-839 window fits a list plus a pane and avoids a second navigation model. |
| 56dp sheet rows, density setting | Sheet at today's density | Owner decision. |
| Settings button not fully left, uneven dashboard card heights, uneven builder card borders | Aligned, equal heights, uniform borders | Mockup artifacts. |
| Roboto Flex full axes | Subset: wght 300-800, slnt, Latin | Bundle size; every UI string is Latin (EN, ES). |
| Roboto Flex on the print route | Google Sans kept there | Print screenshots must not change. |
| M3 side sheet component | mdui's right-hand navigation drawer restyled | mdui has no side sheet. |
| Allies as a fixed tab | Shown only when the character has statblocks | An empty tab is noise. |
| Features tab | Free action and other groups | They are the least used in a turn; the Actions tab stays short. |

## Verification

Gates: lint, lint:css, typecheck, test, data:check, i18n:check, samples:check, golden:check (375/375), build, budget (initial JS 219.3 kB gzip of 250), and the visual suite in the pinned container. New UI strings exist in EN and ES. Non-print baselines were regenerated and each was reviewed; `print-*` baselines were not touched.

## Allies cards (play)

Companions, wild shapes and summons in play are `AllyCard` (`src/features/play/AllyCard.tsx`, styles in `play.css`): a tonal card,
collapsed by default, with AC / HP / Speed chips (no HP chip on a wild shape: the character keeps its own Hit Points). Open, it shows
speeds, senses and languages, the ability scores as a grid (3 x 2 below 600dp, 6 across above) with a save line only where a save
differs from the modifier, traits as compact text, and actions as tonal entries with dice chips under Actions / Bonus Actions /
Reactions. The detail is built on first open and kept, so closing animates. Printed sheets keep `StatblockCard`, which is now
print-only (the play `collapsible` variant and the `mdui-collapse` components are gone). Print output was compared byte for byte
before and after for the Moon Druid, Beast Master and Celestial Warlock samples in both orientations.

## Compact Sheet and Actions (play, approved 2026-12-08)

The owner lifted the information-architecture freeze for these two views and asked for "as at a glance as possible".

- **Sheet** (`src/features/play/PlaySheet.tsx`, replaces `CharacterSheet`): a one-line identity; one vitals card with HP / max (and the
  hit-die roll) and Temp over a strip of AC, Initiative, Speed, Proficiency Bonus and Passive Perception; one row per resource; six ability
  tiles with each save under its check (the saves card is gone); skills in two columns without the ability column; features, then the
  passive info rows on one line. From expanded up it lays out in two columns.
- **Actions** (`src/features/play/PlayActions.tsx`, play no longer uses `ActivitySheet`): one segmented tonal group per action time, core
  actions last and collapsed. Each item is a name row over its text. The resource icon moved to the end of the name row with the uses
  left ("3/4", read from the sheet's tracker, which `PlayScreen` now owns), so every name starts at the same edge (option A of the
  proposal). Plain weapon attacks are one line (to-hit, damage, type, reach); duration and concentration are tags on the name row. Both
  come from `formatMechanicParts` (i18n/mechanic), which reuses the renderers: `formatMechanic` output is unchanged (golden check).
- Roll chips are solid tonal without the dice icon in play; print keeps the dashed ones.
- Print is untouched: print-screen and print-media screenshots were compared pixel for pixel before and after (wizard and fighter, both
  layouts).

Normalization candidates (component-local values, not on the token scale): `--play-sheet-hp-size` 2.25rem, `--play-sheet-row` 1.75rem,
`--play-sheet-prof-size` 0.625rem, `--play-sheet-recovery-width` 2.5rem, `--play-actions-chip-height` 2rem.

### Compact attacks and saves (approved 2026-12-08)

- `formatMechanicParts` returns a `head` for any single attack or save whose first hit or failure effect is one plain damage roll, or a save with no damage at all. The head holds the roll or DC, the damage roll, the short reach, range or area, and every other effect as one short-label sentence: the rider.
- In each group, heads with no cost, duration or upcast come first. Each is a one-line segmented row with the name, roll or DC, damage and meta inline. (Owner, 2026-12-08: inline, not columns; segment gaps, not divider lines.) Everything else stays a segmented item. A head there opens its text, and a save's DC sits on the name row.
- The DC chip is outlined (`.play-action__dc`), because it is a number to beat, not a roll.
- The upcast is split from the text. It gets roll chips only when it adds dice, so "+1 Humanoid target" stays plain text. Print still uses `formatMechanic`, which is unchanged.
- Not included yet: weapon mastery and versatile damage.
- An area drops "each creature in" and "centered on you" ("5-ft Emanation"). A thrown weapon reads "5 ft or 20/60 ft". _Hit or Miss_ and _Miss_ outcomes go in the rider. The rider and target take only the unit short forms (ft, min, HP), not the print label short forms: labels keep their colon, and "Half damage" stays whole.
