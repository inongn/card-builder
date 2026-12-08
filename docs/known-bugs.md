# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 1 | Spanish spell-slot resources all read "Espacio Conjuro" with no level (EN reads "Lv. 1 Spell Slot" ...). | Play sheet, resource card (ES). | Translation of the slot resource names loses the level. |
| 2 | Arcane Recovery shows a plain dot instead of a resource icon. | Wizard play sheet, resource card. | The resource has no icon mapping. |
| 3 | Champion Improved Critical is text only. | Champion Fighter. | The engine has no critical-range field; needs an engine field plus renderer wording. |
| 4 | Features that regain uses by spending something else are text only (Arcane Recovery, Font of Inspiration, Sorcerous Restoration, Natural Recovery and similar). | Play sheet resource tracking. | No restore-resource payload exists. |
| 5 | Languages are not modelled: Thieves' Cant and Telepathic Utterance are traits only. | Rogue, Psion. | |
| 6 | Wizard spellbook features are text only: Ritual Adept, Memorize Spell, the school Savants. | Wizard. | No spellbook model. |

| 6a | On compact/medium widths the redesign moved the Free Action and Other Actions groups (for example Mending, cast time 1 minute) into a "Features" tab, away from the other activity groups. On expanded widths they are still in the Actions pane. The tab holds no features, only those groups. | Play, phone and tablet. | Changes the information architecture (grouping by activity time on one surface). Fix: keep every activity group in the Actions tab; decide what, if anything, the third tab holds. |

## Builder

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 7 | The Character Image step shows the image file path (`subclass_headshot/evoker.webp`) as its value. | Builder step list. | Should show a readable label or a thumbnail. |
| 8a | Selected option card: the image is drawn over the selected-state border, so the border disappears along the image edge. | Builder, Species (any option with art). | The image needs to sit inside the border (clip/inset), or the border drawn above it. |
| 8b | Pressed state of an option card has a smaller corner radius than the card, so the press highlight's corners don't match. | Builder option cards and the Tools list. | The state layer/ripple needs the card's shape token. |
| 8 | Unavailable feats are rendered so faint they are hard to read. | Builder, Feats step. | Disabled option cards; contrast below what M3 allows for informative text. |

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
