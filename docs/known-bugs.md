# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 27 | Flat bonuses inside prose get a roll chip, such as "+5 bonus to AC". | Play Actions, for example Shield. | Same cause as bug 18, but outside the upcast: `processDice` treats every standalone `+N` as a roll. |
| 28 | Branches of the Tree reads "when a creature within starts its turn", without the distance. | World Tree Barbarian, play and print. | The authored trigger text in `data/classes/subclasses/barbarian/worldTree.yml` is missing the distance. |
| 29 | The Spanish text of Aid doesn't say that it affects up to 3 creatures. | Auxilio, play and print. | The Spanish text of a block with a fixed translation leaves out the target. |

## Cleanup (not visible)

| # | Item | Notes |
|---|---|---|
| 11 | Content-id special cases left in the builder (`sortStatblockActions`, `AllyPane` id heuristics, `BuilderScreen`/`InputPane` ids, `termIcons.ts`, `optionLists.ts` substring filter). | Tied to the builder step tables (system-as-data recommendation 6, not approved). |
| 13 | CSS normalization candidates await owner decisions. | `docs/v2/css-audit.md`. |
