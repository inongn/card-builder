# Known bugs

Logged, not yet scheduled. Fix only when the owner says so; remove an entry when its fix lands.

## Sheet and play

| # | Bug | Where it shows | Notes |
|---|---|---|---|
| 30 | The Spanish text of Bless, Water Breathing and Water Walk doesn't say how many creatures they affect. | Bendición, Respirar bajo el agua and Caminar sobre el agua, play and print. | Same gap Aid had: a translated `mechanic.text` replaces the whole sentence, so it has to name the targets itself. |
| 31 | An aura with `move.action: free_action` reads "You can take an action to move the area". | Any aura that moves for free; no shipped data uses it. | Found while adding Conjure Vermin, which describes its movement as text instead. |
| 32 | Print companion cards have a fixed height and clip a long stat block: the last traits and the actions are cut off. | Print, companions page. | The Circle of Vermin Swarm of Rats loses Deliver Spell and its attack. |
| 33 | `payloads` on an `aura` block are not rendered, with no warning (the schema allows them). | Play Actions, print. | Conjure Vermin works around it with a separate `automatic` block. |
| 34 | Four icons are not in the bundled Material Icons font, so they render blank: `skull` (Necrotic), `test_tube` (Poison), `explosion` (Bludgeoning) and `airwave`. | Anywhere `termIcons.ts` is used. | Checked against the ligatures in `src/fonts/material-icons.woff2`. |
| 35 | Healing Light heals a full pool of d6s "per charge expended"; the rule spends dice one by one, up to your Charisma modifier. | Celestial warlock, play and print. | Found in the activity text audit. The wording is right for the data; the data needs a rules fix. |
| 36 | Some effects don't say when they end: the Slow weapon mastery, Ray of Frost, Color Spray, Ray of Sickness. | Play and print. | Audit: needs a check against the rules, then an `end` in the data. |
| 37 | Weapon mastery Vex reads as Advantage for anybody who attacks the target; the rule is your next attack roll. | Rapier, Shortsword, Shortbow with the mastery. | Audit: the data has `recipient: self`, but `attacksAgainstAdvantage` ignores it. |
| 38 | Doubtful rules values: Telekinetic Propel ("5d6 feet"), Ego Whip's trigger (your own roll), Thunderwave as an Emanation, and ranged weapons that only state their normal range. | Play and print. | Audit: needs a check against the source text. |

## Cleanup (not visible)

| # | Item | Notes |
|---|---|---|
| 11 | Content-id special cases left in the builder (`sortStatblockActions`, `AllyPane` id heuristics, `BuilderScreen`/`InputPane` ids, `termIcons.ts`, `optionLists.ts` substring filter). | Tied to the builder step tables (system-as-data recommendation 6, not approved). |
| 13 | CSS normalization candidates await owner decisions. | `docs/v2/css-audit.md`. |
