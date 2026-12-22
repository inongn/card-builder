# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 31 | An aura with `move.action: free_action` reads "You can take an action to move the area". | Any aura that moves for free; no shipped data uses it. | Found while adding Conjure Vermin, which describes its movement as text instead. |
| 32 | Print companion cards have a fixed height and clip a long stat block: the last traits and the actions are cut off. | Print, companions page. | The Circle of Vermin Swarm of Rats loses Deliver Spell and its attack. |
| 33 | `payloads` on an `aura` block are not rendered, with no warning (the schema allows them). | Play Actions, print. | Conjure Vermin works around it with a separate `automatic` block. |
| 34 | Four icons are not in the bundled Material Icons font, so they render blank: `skull` (Necrotic), `test_tube` (Poison), `explosion` (Bludgeoning) and `airwave`. | Anywhere `termIcons.ts` is used. | Checked against the ligatures in `src/fonts/material-icons.woff2`. |
| 39 | Guiding Bolt and Stunning Strike (on a success) give Advantage on every attack roll against the target; the rule is only the next one. | Play and print. | Same mistake as Vex had. Needs a phrase for "the next attack roll against the target". Guiding Bolt also lacks its end (the end of your next turn). |

## Cleanup (not visible)

| # | Item | Notes |
|---|---|---|
| 11 | Content-id special cases left in the builder (`sortStatblockActions`, `AllyPane` id heuristics, `BuilderScreen`/`InputPane` ids, `termIcons.ts`, `optionLists.ts` substring filter). | Tied to the builder step tables (system-as-data recommendation 6, not approved). |
| 13 | CSS normalization candidates await owner decisions. | `docs/v2/css-audit.md`. |
