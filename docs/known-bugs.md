# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 3 | Champion Improved Critical is text only. | Champion Fighter. | The engine has no critical-range field; needs an engine field plus renderer wording. |
| 4 | Features that regain uses by spending something else are text only (Arcane Recovery, Font of Inspiration, Sorcerous Restoration, Natural Recovery and similar). | Play sheet resource tracking. | No restore-resource payload exists. |
| 5 | Languages are not modelled: Thieves' Cant and Telepathic Utterance are traits only. | Rogue, Psion. | |
| 6 | Wizard spellbook features are text only: Ritual Adept, Memorize Spell, the school Savants. | Wizard. | No spellbook model. |
| 16 | Whip shows reach 5 ft; the 2024 Whip has the Reach property (10 ft). | Play Actions, print. | `data/equipment/weapons/whip.yml`: `range`/`target.range` are 5 feet and there is no `reach` tag. |
| 17 | Ice Knife's burst reads "centered on a point within inherit". | Ice Knife, any caster. | The second part's range is `inherit` and the renderer prints it literally. |
| 18 | Upcast text that isn't a roll gets a roll chip: Charm Person and Hold Person show "+1" as a tappable chip before "Humanoid target". | Play Actions. | Upcast target counts should render as plain text. Fixed in round 3 (PR 4), reverted with it. |

## Builder

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 8 | Unavailable feats are rendered so faint they are hard to read. | Builder, Feats step. | Disabled option cards; contrast below what M3 allows for informative text. |

## Tests

| # | Bug | Notes |
|---|---|---|
| 15 | The phone `allies` visual test (`play-druid-allies-viewport`) can fail in a full `visual:check` run: about 1,000 pixels differ in the tinted stat and tab icons. It passes when run alone. Seen 2026-12-08 in the pinned image. | Likely the hero colour settling late under four workers. `desktop-dark-es` `builder-species-options` also rewrites its baseline with `--update-snapshots=all` without a visible change. |

## Saved characters

| # | Bug | Notes |
|---|---|---|
| 9 | Pact of the Chain warlocks saved before the data fix lose their familiar pick. | `pactOfTheChainFolder` became a Folder, so the pick is no longer on the recipe path. The player redoes the pick, or add a one-off recipe fix. |
| 10 | Artisan characters saved before the data fix lose their Skilled pick. | Artisan now grants Crafter. |

## Cleanup (not visible)

| # | Item | Notes |
|---|---|---|
| 11 | Content-id special cases left in the builder (`sortStatblockActions`, `AllyPane` id heuristics, `BuilderScreen`/`InputPane` ids, `termIcons.ts`, `optionLists.ts` substring filter). | Tied to the builder step tables (system-as-data recommendation 6, not approved). |
| 12 | One `!important` left in print CSS (`.app-main-layout` padding vs the mdui inline style). | |
| 13 | CSS normalization candidates await owner decisions. | `docs/v2/css-audit.md`. |
