# Homebrew and divergences from the 2024 rules

Companion to `5e-comparison.md` (feature-by-feature tables) and `translation-examples.md` (side-by-side YAML). This file answers three questions:

1. Where does our data differ from the 2024 rules on purpose, and why (inferred)?
2. Which house principles can an agent safely apply when porting new content?
3. What looks like a mistake and needs the owner's decision?

Evidence base: the 2024 rules text on https://dnd2024.wikidot.com/ (fetched 2026-12-05) against `data/` at `745dc16`. No owner statement of intent was available beyond the brief ("a few homebrew calls, both for personal table taste and for schematization sanity"), so every motive below is **inferred from the data**. Where a row could be a deliberate call or a slip, it is in section 4 rather than section 1.

## 1. Catalogue of deliberate-looking divergences

### 1.1 Table taste (content breadth and names)

| # | Rules as written | Ours | Inferred principle | Where |
|---|---|---|---|---|
| T1 | Wild Shape: you learn 4 Beast forms from the Monster Manual list; Circle of the Moon has Circle Forms with stat tweaks. No Temporary HP from the base feature. | Wild Shape forms are **statblock templates** built from the character (`Beast of Land / Sea / Sky`, stats `$(stats.wis.score)`, AC 10 + Wis, one "Bestial Strike" attack using the spell attack bonus). Base Wild Shape grants Temporary HP = Druid level; Moon grants 3 x level and has 12 lunar templates (4 / 6 / 8 known). Resource is called "Channel Nature". | Replace monster lookup with a small set of templates that scale with the character; no outside book is needed at the table. | `data/classes/druid.yml`, `data/statblocks/wildShape/`, `data/classes/subclasses/druid/circleOfTheMoon.yml`, `docs/lunar_wild_shapes.md` |
| T2 | Fighting Style feats are named Archery, Defense, Great Weapon Fighting, Interception, Protection, Thrown Weapon Fighting, Two-Weapon Fighting, Unarmed Fighting. | Renamed to agent nouns: Archer, Defender, Great Weapon Fighter, Interceptor, Protector, Thrown Weapon Fighter, Two-Weapon Fighter, Unarmed Fighter. Dueling and Blind Fighting do not exist. | Feat names read as "what you are" as a title (inference; the ids are unchanged: `archery`, `defense`, ...). Dueling and Blind Fighting simply not ported yet. | `data/feats/fightingStyles/` |
| T3 | Armor of Agathys, Arms of Hadar, Hunger of Hadar keep their Forgotten Realms names in the 2024 PHB. | Renamed Eldritch Armor, Eldritch Arms, Eldritch Hunger (ids still `armorOfAgathys`, `armsOfHadar`, `hungerOfHadar`). The 2024 possessive removals (Acid Arrow, Hideous Laughter, Tiny Hut, Black Tentacles, ...) are faithful, not homebrew. | Strip setting-specific proper names that are not already neutralised by the 2024 book. | `data/spells/level1Spells/armorOfAgathys.yml`, `armsOfHadar.yml`, `level3Spells/hungerOfHadar.yml` |
| T4 | 2024 PHB species: Aasimar, Dragonborn, Dwarf, Elf, Gnome, Goliath, Halfling, Human, Orc, Tiefling. | Also Gith (2 lineages), Leonin, Minotaur, Satyr, Triton (2014 Mythic Odysseys, not on the wiki) and Warforged (Eberron: Forge of the Artificer 2025, on the wiki). | The data set is a superset of the PHB; any playable 5e species is welcome, written in 2024 style. | `data/species/` |
| T5 | PHB classes only (12). | Also **Artificer** (Eberron: Forge of the Artificer) and **Psion** (no wiki page; Unearthed Arcana style), with 6 subclasses each (Alchemist, Armorer, Artillerist, Battle Smith, Cartographer, Reanimator; Metamorph, Psi Warper, Psykinetic, Seer, Shaper, Telepath) and about 25 psion-tagged spells. | Same as T4. | `data/classes/artificer.yml`, `psion.yml` |
| T6 | 2024 PHB subclasses: 4 per class (3 for some). | 6 per class for most: adds Heroes of Faerun, Ravenloft, World of Warcraft and Arcana Unleashed (third-party) subclasses, 2014 leftovers (Oathbreaker, Ancestral Guardian, Arcane Archer, Banneret), and unsourced ones (Lament, Circle of Preservation, Circle of the Titan, Warrior of Venom, Demonic Sorcery). | Same as T4. Source is recorded in the wiki, not in the data. | `data/classes/subclasses/` (see `5e-comparison.md`) |
| T7 | Magic Initiate is one feat with three list options. | Three feats: `magicInitiateCleric`, `magicInitiateDruid`, `magicInitiateWizard`. | Each variant is its own node so backgrounds can reference it by id (see S4). | `data/feats/origin/` |
| T8 | Artificer Replicate Magic Item: learn 4+ magic-item plans, make items. | A `Slot` of 2 (3 at level 6) from a list of spell ids with `resource: limited`: the plans become spells you can cast once. Tinker's Magic item list not modelled. | A feature that needs an item economy is reduced to the nearest thing the engine can do (a limited-use spell). | `data/classes/artificer.yml` |

### 1.2 Schematization sanity (same rules, easier shape; or reduced to fit)

| # | Rules as written | Ours | Inferred principle | Where |
|---|---|---|---|---|
| S1 | Lay On Hands is a pool of 5 x level HP spent in any amounts. | `Resource` of `level` charges, each charge heals 5. | Express pools as integer charges; fixed increments are fine. Cost: the "5 HP removes Poisoned" option has no representation. | `data/classes/paladin.yml` |
| S2 | Pact Magic: a few slots of one level, regained on a short rest. | One `Resource` `pactMagicSpellSlot` (`sr: all`) + Attribute `maxSpellLevel = ceil(level/2)`; no `*SpellSlot` references. | Do not reuse the slot tables for a different casting model. | `data/classes/warlock.yml` |
| S3 | Ability Score Improvement is a class feature that gives +2/+1 or a feat. | Generic `Slot` "Level N Feat" over the `feat` tag; ASI itself is a feat; three feats ASI I/II/III let you repeat it. Feats that add +1 push to `attributes.asiPoolLimit`. | The ASI is a feat choice, so one mechanism covers both. | `data/classes/*.yml`, `data/feats/general/abilityScoreImprovement*.yml` |
| S4 | Backgrounds grant an origin feat; Magic Initiate has variants. | Origin feats are referenced by id from backgrounds (`magicInitiateCleric`). | Every choice that must be reachable from another file gets its own id. | `data/backgrounds/*.yml` |
| S5 | Jack of All Trades: half proficiency on checks that use no proficiency. | 18 `*HalfProficiency` References, one per skill. | A rule over "every skill" is an explicit list of skill-level nodes. | `data/classes/bard.yml`, `data/core/skills/skillHalfProficiencies/` |
| S6 | Deflect Attacks and its Redirect rider are one feature. | Two Activities: `deflectAttacks` (reaction) and `redirectAttacks` (cost 1 FP). | A rider with its own cost becomes its own Activity. | `data/classes/monk.yml` |
| S7 | Warrior of Mercy Physician's Touch (L6) is a separate feature. | Merged into Hand of Harm / Hand of Healing via `$(meta.level >= 6 ? ...)` in the description. | Fold a later upgrade into the earlier node when it only extends the same action. | `data/classes/subclasses/monk/mercy.yml` |
| S8 | Champion: Improved Critical and Remarkable Athlete are two features. | Improved Critical Trait contains the crit-then-move rider; Remarkable Athlete is two References (initiative / Athletics advantage). | Same as S7. | `data/classes/subclasses/fighter/champion.yml` |
| S9 | Cunning Strike options; Open Hand Technique options; Rage of the Wilds options. | `mode: choice` Activity; options are blocks (sometimes pushed in by Effects). | Menus of effects are a single Activity with named blocks, not several Activities. | `data/classes/rogue.yml`, `.../monk/openHand.yml`, `.../barbarian/wildHeart.yml` |
| S10 | Eldritch Invocations, Metamagic, Maneuvers, Arcane Shots, Divine Order, Primal Order, Elemental Fury, Blessed Strikes. | One file per option under `classOptions/<class>/<family>/`; the class has a `Slot` with `target: <tag>`; counts follow the table (`progression(1,3,3,3,5,5,6,6)` for invocations). | Option families live in `classOptions`, tagged by family. | `data/classes/classOptions/` |
| S11 | "You can cast X without a slot once per long rest" (Fiendish Vigor, High Elf Detect Magic, Favored Enemy). | `Reference` to the spell with `overwrite: resource: null` (at will) or `limited` (once a day); Favored Enemy rewrites the spell\'s `resource` to its own counter via an `Effect`. | Free casting = reuse the spell node, change who pays. (Paladin\'s Smite, Faithful Steed and Wild Companion were left without the free cast: see section 4.) | `data/classes/classOptions/warlock/invocations/`, `data/species/elf/highElf.yml`, `data/classes/ranger.yml` |
| S12 | Summon spells and companions use stat blocks from the book. | Spell is a narrative stub, creature variants are `Statblock` children (`bestialSpiritLand`, ...), companions are statblocks with formulas on the character (`steelDefender` HP `5 + 5 x level`). | Creatures are data, not text. | `data/statblocks/`, `data/spells/level2Spells/summonBeast.yml` |
| S13 | Weapon mastery: you choose N weapons. | Boolean `weaponMastery`; the property Effects match weapon tags for every weapon. | Not worth a per-weapon pick UI (inference); drop the count and the choice. | `data/core/coreExtras/masteryProperties.yml` |
| S14 | Conditions are rules glossary entries. | No Condition nodes: payloads use an enum (`poisoned`, `prone`...); resistance / immunity / "advantage on saves against X" are tiny Reference-able Effects. | Define rules concepts only where a character can own them. | `data/core/advantages/`, `immunities/`, `resistances/` |
| S15 | Extra Attack is "twice instead of once". | Trait text; features that change it push lines to `traits[id=extraAttack].extra` (War Magic, Thirsting Blade, Command Primal Companion). | Counting attacks is left to the player; the sheet lists the replacements. | `data/core/coreExtras/extraAttack.yml` |
| S16 | Non-expressible effects (Evasion, Portent, Arcane Ward, Counterspell outcome, Hex choice, Innate Sorcery bonuses). | Trait text or `type: text` payload (147 `type: text` payloads and 42 Traits in `data/`). | If no payload type fits, write the rule as one sentence so it still prints; do not invent a payload. | everywhere |

### 1.3 Level-8 cap (scope, not rules)

| # | Cap effect | Where |
|---|---|---|
| L1 | Every table column is `progression(...)` with exactly 8 values. | 23 files |
| L2 | Spell data only covers levels 0-4 (261 spell files); slot Resources exist only for levels 1-4 (`data/core/spellSlots/`). Subclass spell lists stop at the level-7 row (level-4 spells). | `data/spells/`, `data/core/spellSlots/` |
| L3 | Features of level 9+ are absent: Indomitable, Brutal Strike, Contact Patron, Mystic Arcanum, Magical Secrets, Epic Boons. Subclass features at 10+ are absent; subclass files have features at 3, 5-7 only. | all classes |
| L4 | Shortcuts valid only to 8: Wild Shape hours `level / 2`, Superiority die constant `8` (d10 at 10), `maxSpellLevel` formulas, one-third caster `level >= 7 ? 2 : 1`. | `data/classes/druid.yml`, `data/classes/subclasses/fighter/battleMaster.yml`, `data/core/spellcasting/oneThirdCaster.yml` |
| L5 | Level-gated slots/features use the idiom `condition: $(meta.level >= N)` rather than separate files, so raising the cap means editing arrays and adding conditions in place. | everywhere |

### 1.4 UI / print constraints (weakest evidence; inferred)

| # | Observation | Reading |
|---|---|---|
| U1 | Every option node has a short `summary:` (one line); Activities have no `description` (rejected by `data:check`). | The option list shows the one-liner. Write `summary` for every option. |
| U2 | `time: free action` is used 97 times, including for "when X happens" riders. | The time field is required for an Activity; "free action" means "no action cost; rides on something else". |
| U3 | The text of an Activity is generated from `mechanic` (see rendered text), or is its `summary` when the rule is narrative. Numbers are `$( )` expressions so they cannot drift. | `summary` for narrative, the mechanic block otherwise. |
| U4 | Debug rendering of all activities shows the weak spots of the vocabulary (see 4.2); the owner already tracks structural issues in `docs/v2/data-review.md` (B1-B4, D1-D6, E1-E5). | Cross-check that file before filing new "bugs". |

## 2. House principles for porting new content

Each principle has at least three instances in the data.

1. **Anything repeatable you can do is an Activity** (action, bonus action, reaction, free). 480 files declare `type: Activity`: spells, weapons (`data/equipment/weapons/*.yml` are attack Activities), core actions, maneuvers, metamagic options, species powers (Breath Weapon, Adrenaline Rush, Large Form).
2. **Passive numbers are Effects that write into `attributes.*` or `skills.*`** (Dwarf darkvision `set`, Barbarian Fast Movement `add`, Reliable Talent `skills[proficiency>=1].min`, Draconic Resilience AC/HP, Archery +2).
3. **A feature that changes another feature edits it; it does not duplicate it.** 143 `target: activities[...]` Effects. Instances: Tactical Shift -> `secondWind`, Instinctive Pounce -> `rage`, Sear Undead -> `turnUndead.failure`, Agonizing Blast -> `eldritchBlast`, Sentinel -> `opportunityAttack`, Moon THP -> `wildShapeActivity`, Cunning Strike options -> `cunningStrike`, Potent Spellcasting -> all `cantrip AND damageSpell`.
4. **Counted uses are a Resource sharing the Activity\'s id**, linked by `resource:`; recharge via `sr: all | N | 0` (Action Surge, Rage, Second Wind, Breath Weapon, Stonecunning, Healing Light). Proficiency-bonus counts are `$(attributes.prof)`.
5. **A choice is a Slot over a tag query; each option is its own tagged file** (maneuvers, invocations, metamagic, fighting styles, divine order, primal order, ancestries, lineages, circle spells by land type, aspect of the wilds, vestige domains).
6. **Scale with `$(meta.level ...)` or `progression(8 values)`; never copy a table into prose.** Use a ternary for a two-step change (bard die), `progression` for columns (rage uses, sneak attack dice, focus points, favored enemy).
7. **A level gate is a `condition: $(meta.level >= N)` on the node**, not a separate file (Action Surge, Aura of Protection, Stunning Strike, Flash of Genius).
8. **Free spell casting means Reference + `overwrite.resource`** (`null` at will, `limited` once a day) or an Effect that retargets the spell\'s `resource` (Fiendish Vigor, Otherworldly Leap, Master of Myriad Forms, High Elf, Favored Enemy).
9. **Creatures are Statblocks with formulas on the character**, and a feature gives a command Activity or a Reference to them (Steel Defender, Primal Companion, Wild Shape templates, Summon spells, Vestige, Reanimated Companion).
10. **If no payload type fits, write one sentence (`type: text` / `Trait`) rather than inventing structure** (Evasion, Innate Sorcery, Portent, Arcane Ward, Bardic Inspiration, Hex ability choice, Counterspell result). It still prints in the rendered text.
11. **Refer to existing core nodes by id** instead of re-describing them (saves, proficiencies, resistances, immunities, `extraAttack`, spell ids).
12. **Express the rule as a `mechanic` block with the numbers as expressions; use a one-line `summary` (and a `narrative` payload) only for narrative.** Activities have no `description`.

Things an agent should **not** infer as principles: the renamed fighting styles (T2) and the three Eldritch spell names (T3) are one-off decisions; neither is a naming policy until the owner says so.

## 3. Things the schema could not express (and what was done)

| Rule | What was written | Section |
|---|---|---|
| Evasion (replace save outcome) | Trait text only (Monk, Rogue) | 1.2 S16 |
| Crit range (Champion) | Trait text only | 4.1 |
| Ally-adjacent Sneak Attack, weapon-type limit, once per turn | `trigger.text` | 4.1 |
| "Same damage type as the triggering damage" (Redirect Attacks) | `damageType: same type` string | 1.2 S6 |
| Dice rolled ahead of time (Portent), shared absorb pool (Arcane Ward) | text payload | 1.2 S16 |
| Resource regained by spending something else (Font of Inspiration, Wild Resurgence, Sorcerous Restoration, Arcane Recovery, Uncanny Metabolism, Natural Recovery, Mystic Focus, Magical Cunning, slot/point conversion) | an Activity with a mechanic `text` payload; the Resource itself is not changed (there is no restore-resource payload) | 4.1 |
| Choice of a weapon with a prerequisite | `prerequisite` text + `prerequisiteCondition` expression (Thirsting Blade) | `translation-examples.md` |
| Spellbooks, rituals, languages | Traits (Ritual Adept, Memorize Spell, school Savants, Thieves' Cant, Primordial, Telepathic); nothing is tracked | 4.1 |

## 4. Suspected bugs and drift (for owner triage)

Items 1-14 of the first review were fixed in the data bug-fix pass (see `tests/golden/divergences.md`, "Data bug-fix and missing-feature pass"); they are no longer listed. What remains is below.

### 4.1 Likely mistakes

| # | Finding | Evidence | Suggested fix |
|---|---|---|---|
| 15 | (Fixed.) Trigger events now carry an actor (`subject: creature` on Riposte) and the renderers print `attackFilter`; Parry (`attackFilter: melee`) and Divine Smite (`melee`, `weaponOrUnarmed`) say "melee". Still data omissions: Divine Smite's Fiend/Undead bonus damage, Parry's "another creature" is implied. | `riposte`, `parry`, `divineSmite`. | Model the Fiend/Undead rider. |
| 16 | Unarmed Strike damage uses `Math.max(1, melee.bonus)` (rule: 1 + Str mod, no floor beyond 1); Martial Arts and Dance damage use `Math.max(1, finesse.bonus)` where the rule has no minimum. | `data/core/` unarmed strike, `data/classes/monk.yml`, `bard/dance.yml`. | Decide intent; likely drop the floor. |
| 17 | Barbarian Fast Movement lacks the "not wearing Heavy armor" condition. | `data/classes/barbarian.yml`. | Gate on a heavy-armor flag (only `armorWorn` exists now). |
| 18 | Champion Improved Critical stays a Trait: the engine has no critical-range field. | `data/classes/subclasses/fighter/champion.yml`. | Engine/renderer field for crit range. |
| 19 | Dragonborn Breath Weapon lacks the 30-ft line option. | `data/species/dragonborn/`. | Add a `mode: choice` block. |
| 20 | Duplicate id `auraOfAlacrity` in Oath of Glory (unverified; `docs/v2/data-review.md` D3). | `data/classes/subclasses/paladin/oathOfGlory.yml`. | Check and rename. |

### 4.2 Smaller notes

- Ranger Deft Explorer lacks languages (languages are outside the schema).
- Barbarian Primal Knowledge only wires Acrobatics as a real Effect.
- Subclass-level 6 features for Berserker and Zealot are present but numbers were not line-audited (see parity rows).
- Debug renders contain unresolved `$(...)` placeholders (for example `$(attributes.superiorityDie)`, `$(attributes.martialArtsDie)`) because the debug character lacks the class; this is the debug context, not a data bug.
- Everything not in the 2024 text and with no wiki page (Lament, Preservation, Titan, Venom, Demonic, Psion) was not compared at all.
- Not compared: equipment (weapons, armor, tools), starting equipment, languages, skills table, conditions text, the full 2024 glossary, spells of levels 5+.
