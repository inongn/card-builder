# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 30 | The Spanish text of Bless, Water Breathing and Water Walk doesn't say how many creatures they affect. | Bendición, Respirar bajo el agua and Caminar sobre el agua, play and print. | Same gap Aid had: a translated `mechanic.text` replaces the whole sentence, so it has to name the targets itself. |

## Cleanup (not visible)

| # | Item | Notes |
|---|---|---|
| 11 | Content-id special cases left in the builder (`sortStatblockActions`, `AllyPane` id heuristics, `BuilderScreen`/`InputPane` ids, `termIcons.ts`, `optionLists.ts` substring filter). | Tied to the builder step tables (system-as-data recommendation 6, not approved). |
| 13 | CSS normalization candidates await owner decisions. | `docs/v2/css-audit.md`. |
