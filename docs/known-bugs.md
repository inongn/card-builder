# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 1 | Spanish spell-slot resources all read "Espacio Conjuro" with no level (EN reads "Lv. 1 Spell Slot" ...). | Play sheet, resource card (ES). | Translation of the slot resource names loses the level. |
| 2 | Arcane Recovery has no resource icon: the sheet shows a plain dot, and Special Actions prints the raw id `arcaneRecovery` where the icon goes. | Wizard play sheet (resource card, Special Actions). | The resource has no icon mapping. |
| 3 | Champion Improved Critical is text only. | Champion Fighter. | The engine has no critical-range field; needs an engine field plus renderer wording. |
| 4 | Features that regain uses by spending something else are text only (Arcane Recovery, Font of Inspiration, Sorcerous Restoration, Natural Recovery and similar). | Play sheet resource tracking. | No restore-resource payload exists. |
| 5 | Languages are not modelled: Thieves' Cant and Telepathic Utterance are traits only. | Rogue, Psion. | |
| 6 | Wizard spellbook features are text only: Ritual Adept, Memorize Spell, the school Savants. | Wizard. | No spellbook model. |

## Builder

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 7 | The Character Image step shows the image file path (`subclass_headshot/evoker.webp`) as its value. | Builder step list. | Should show a readable label or a thumbnail. |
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
