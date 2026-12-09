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
| 17 | Ice Knife's burst reads "centered on a point within inherit". | Ice Knife in print (play shows the area without a range). | The second part's range is `inherit` and the renderer prints it literally. |
| 19 | Counterspell's trigger reads "When you cast a spell"; it should be a creature within 60 feet casting a spell. | Counterspell, play and print. | `data/spells/level3Spells/counterspell.yml`: `trigger.event: cast_spell` has no subject or range. |
| 20 | Aid's upcast reads "0 targets"; it should add 5 Hit Points per slot level above 2. | Aid. | `data/spells/level2Spells/aid.yml`: the upcast adds 0 to `target.count`. |
| 21 | Reaction saves show two labels in a row: "_Response:_ _Dexterity Saving Throw:_". | Hellish Rebuke, Counterspell. | The renderer adds the Response label before a save block. |
| 22 | Spike Growth ends with the fragment "Per 5 feet traveled." after "When a creature moves within range". | Spike Growth. | `data/spells/level2Spells/spikeGrowth.yml`: damage text `per 5 feet traveled` is rendered as its own sentence. |
| 23 | Celestial Revelation puts its duration inside the choice prompt: "Choose one of the following transformations: _Duration:_ 1 minute." | Celestial Revelation, print. | Duration is appended to the choice preamble. |
| 24 | Turn Undead repeats "(ends if the target takes damage)" for Frightened and for Incapacitated. | Turn Undead. | Two condition payloads with the same end rule are not merged. |
| 25 | Lay On Hands reads "regains 5 Hit Points. Per charge expended." instead of spending from a pool of Hit Points. | Lay On Hands. | The pool is modelled as charges; related to bug 4. |
| 26 | Some condition end rules print as raw codes: Banshee's Wail shows "(1_minute)" and Fear shows "(break_line_of_sight)". | Play and print. | The renderer prints the authored end code when it has no phrase for it. |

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
