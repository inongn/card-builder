# 2024 rules vs our data: feature-by-feature comparison

Scope: D&D 2024 (5.5e) up to level 8, compared with `data/` at commit `745dc16` (rows marked "Fixed" were corrected afterwards in the bug-fix pass; counts below are updated). Source for the rules text: https://dnd2024.wikidot.com/ (fetched 2026-12-05, cached outside the repo; pages carry a `Source:` line). Our side was read from YAML, `tests/golden/formatter/debug-all-activities.json.gz` (rendered English text of all 549 activities) and the engine docs in `docs/v2/`.

How this was checked:
- **Audited** (class tables, species, backgrounds, spells, feats): wiki text read against our YAML and rendered text. Spells, backgrounds, always-prepared subclass spell lists and class progression numbers were also diffed by script.
- **Parity-only** (most subclass rows): feature name, level and node type were matched against the wiki; wording and numbers were spot-checked for about 40 subclass features (the notes mark them) but not line-audited. Treat `parity` as "present and plausibly right".
- Wiki pages whose `Source:` is not the 2024 PHB (Eberron, Heroes of Faerun, Ravenloft, World of Warcraft, Arcana Unleashed) are noted; Arcana Unleashed and World of Warcraft are third-party, so "faithful" there means "matches the wiki's conversion".
- Level cap: features at level 9+ are not listed. Absence of them is the level-8 cap, not "missing".

## Summary counts

| Classification | Count | Meaning |
|---|---|---|
| faithful | 96 | matches the wiki text/numbers (audited) |
| parity | 167 | name, level and structure match; wording not line-audited |
| simplified | 50 | same intent, rules text dropped (see note) |
| restructured | 80 | same rules, different shape (activity / effect / slot / resource) |
| homebrew | 8 | differs on purpose (or looks like it) |
| drift | 0 | looks unintentional (wrong number, outdated rule) |
| missing | 0 | in the rules at level <= 8 but not in data |
| extra | 20 | in data, not in the 2024 PHB / wiki |
| **total rows** | 421 | |

Rows are features, not files. A few rows are aggregates standing for many items (for example "236 spells", "43 general feats", the origin-feat row), so the totals are indicative, not exact item counts.

## Classes

### Fighter

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Fighting Style | 1 | restructured | Slot `fightingStyle OR arcaneWarrior`; style feats are renamed (see Feats). Dueling and Blind Fighting absent. | `data/classes/fighter.yml` |
| Second Wind | 1 | faithful | Activity + Resource; 1d10+level; uses 2,2,2,3,3,3,3,3 (matches table). | `data/classes/fighter.yml` |
| Weapon Mastery | 1 | simplified | Only a boolean `weaponMastery`; the 3/4 weapon pick count is not modelled; mastery properties are Effects on every weapon activity carrying the tag. | `data/classes/fighter.yml` |
| Action Surge | 2 | faithful | Resource 1, short rest; payload `action` general (RAW: extra action except Magic). | `data/classes/fighter.yml` |
| Tactical Mind | 2 | restructured | Activity triggered on `make_check`, spends a Second Wind use; "not expended on failure" is a text rider. | `data/classes/fighter.yml` |
| Fighter Subclass | 3 | faithful | Slot `fighterSubclass`. | `data/classes/fighter.yml` |
| Ability Score Improvement | 4 | restructured | Becomes generic "Level N Feat" Slots at 4, 6, 8 (same levels as RAW). | `data/classes/fighter.yml` |
| Extra Attack | 5 | simplified | Reference to core `extraAttack` Trait ("attack twice per turn" text); no engine count. | `data/core/coreExtras/extraAttack.yml` |
| Tactical Shift | 5 | faithful | Effect pushes a movement payload (half Speed, no OA) onto Second Wind. | `data/classes/fighter.yml` |

### Barbarian

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Rage | 1 | simplified | Activity + Form + Resource; resistance, damage, STR advantage modelled; dropped: no heavy armor, no spellcasting/concentration, ends-early rules. Uses 2,2,3,3,3,4,4,4 and +2 damage correct. | `data/classes/barbarian.yml` |
| Unarmored Defense | 1 | faithful | Effect sets AC 10+Dex+Con (shield allowance not encoded). | `data/classes/barbarian.yml` |
| Weapon Mastery | 1 | simplified | Flag only (2 -> 3 picks at 4 not modelled). | `data/classes/barbarian.yml` |
| Danger Sense | 2 | simplified | Reference `dexAdvantage` (Incapacitated exception dropped). | `data/classes/barbarian.yml` |
| Reckless Attack | 2 | faithful | Activity with two advantage payloads (self STR attacks, attackers against you) until start of next turn. | `data/classes/barbarian.yml` |
| Subclass | 3 | faithful |  | `data/classes/barbarian.yml` |
| Primal Knowledge | 3 | simplified | Skill slot ok; the "use Strength for 5 skills while raging" part is one real Effect (Acrobatics) plus a text payload on Rage. | `data/classes/barbarian.yml` |
| ASI | 4 | restructured | Level 4/8 feat Slots. | `data/classes/barbarian.yml` |
| Extra Attack | 5 | simplified | Reference only. | `data/classes/barbarian.yml` |
| Fast Movement | 5 | faithful | +10 ft, gated on `!attributes.heavyArmorWorn` (flag set by Chain Mail, Ring Mail, Splint, Plate). | `data/classes/barbarian.yml` |
| Feral Instinct | 7 | faithful | Reference `initiativeAdvantage`. | `data/classes/barbarian.yml` |
| Instinctive Pounce | 7 | restructured | Effect pushes a movement payload onto Rage. | `data/classes/barbarian.yml` |

### Bard

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Bardic Inspiration | 1 | restructured | Resource (max(1,CHA)) + Activity; die d6 -> d8 at 5; granting is a text payload (no tracking of the die on the target). | `data/classes/bard.yml` |
| Spellcasting | 1 | faithful | Full caster, cantrips 2->3 at 4, prepared 4,5,6,7,9,10,11,12 (matches). | `data/classes/bard.yml` |
| Expertise | 2 | faithful | Slot of 2 expertises (second pair at 9 is out of cap). | `data/classes/bard.yml` |
| Jack of All Trades | 2 | restructured | 18 `*HalfProficiency` References, one per skill. | `data/classes/bard.yml` |
| Bard Subclass | 3 | faithful |  | `data/classes/bard.yml` |
| ASI | 4 | restructured | Feat Slots 4, 8. | `data/classes/bard.yml` |
| Font of Inspiration | 5 | restructured | Fixed: Activity `fontOfInspiration` (spend a slot, regain a use; text payload) and `bardicInspiration` `sr` is `all` from level 5. No restore-resource payload exists, so the effect is text. | `data/classes/bard.yml` |
| Countercharm | 7 | faithful | Reaction Activity, trigger `fail_save` + text filter; reroll with advantage payloads. | `data/classes/bard.yml` |
| Musical instrument proficiencies (3) | 1 | faithful | Fixed: `musicalInstrument` Reference is on the class. | `data/classes/bard.yml` |

### Cleric

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Cantrips 3 -> 4 at 4; prepared 4,5,6,7,9,10,11,12. | `data/classes/cleric.yml` |
| Divine Order | 1 | faithful | Slot of classOptions: Protector (martial + heavy), Thaumaturge (extra cantrip + max(1,WIS) to Arcana/Religion). | `data/classes/classOptions/cleric/` |
| Channel Divinity | 2 | faithful | Resource 2 (3 at 6), 1 per short rest. | `data/classes/cleric.yml` |
| Divine Spark | 2 | faithful | Choice Activity (heal / CON save damage); dice 1d8 -> 2d8 at 7. | `data/classes/cleric.yml` |
| Turn Undead | 2 | faithful | Save Activity; frightened + incapacitated ending on damage. | `data/classes/cleric.yml` |
| Cleric Subclass | 3 | faithful |  | `data/classes/cleric.yml` |
| ASI | 4 | restructured | Feat Slots 4, 8. | `data/classes/cleric.yml` |
| Sear Undead | 5 | restructured | Effect pushes a damage payload onto Turn Undead `failure` (max(1,WIS) d8). | `data/classes/cleric.yml` |
| Blessed Strikes | 7 | faithful | Slot: Divine Strike or Potent Spellcasting. | `data/classes/classOptions/cleric/` |

### Druid

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Fixed: prepared spells `4,5,6,7,9,10,11,12`; Wild Companion (Find Familiar for a slot or Wild Shape use, Fey) added. | `data/classes/druid.yml` |
| Druidic | 1 | simplified | Speak with Animals Reference only; Druidic language/hidden messages dropped. | `data/classes/druid.yml` |
| Primal Order | 1 | faithful | Slot: Magician / Warden. | `data/classes/classOptions/druid/primalOrder/` |
| Wild Shape | 2 | homebrew | Replaced by statblock templates (Beast of Land / Sea / Sky) with Wis-derived stats, "Bestial Strike" attack and Temporary HP = level; resource renamed "Channel Nature"; uses 2,2,2,2,3,3,3 match RAW. See homebrew doc. | `data/statblocks/wildShape/wildShape.yml` |
| Wild Companion | 2 | simplified | Reference to Find Familiar; "spell slot or Wild Shape use", "Fey", "vanishes at Long Rest" dropped. | `data/classes/druid.yml` |
| Druid Subclass | 3 | faithful |  | `data/classes/druid.yml` |
| ASI | 4 | restructured | Feat Slots. | `data/classes/druid.yml` |
| Wild Resurgence | 5 | restructured | Fixed: Activities `wildResurgenceWildShape` / `wildResurgenceSpellSlot` plus Resource `wildResurgence`; effect text only (no restore payload). | `data/classes/druid.yml` |
| Elemental Fury | 7 | faithful | Slot: Potent Spellcasting / Primal Strike (Primal Strike also pushes a Multiattack onto Wild Shape statblocks at L5). | `data/classes/classOptions/druid/elementalFury/` |

### Monk

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Martial Arts | 1 | restructured | Effects rewrite every `weaponAttack` activity (Dex finesse, die 6 -> 8 at 5) + Bonus Unarmed Strike Activity. | `data/classes/monk.yml` |
| Unarmored Defense | 1 | faithful | Effect AC 10+Dex+Wis. | `data/classes/monk.yml` |
| Monk's Focus | 2 | faithful | Focus Points = level (2..8); Flurry of Blows, Patient Defense, Step of the Wind are Activities costing `1 focusPoints`. | `data/classes/monk.yml` |
| Unarmored Movement | 2 | simplified | +10/+15 unconditional (armor/shield condition dropped). | `data/classes/monk.yml` |
| Uncanny Metabolism | 2 | restructured | Fixed: Activity + Resource `uncannyMetabolism` (healing on Initiative, text for Focus Points). | `data/classes/monk.yml` |
| Deflect Attacks | 3 | restructured | Reaction + separate "Redirect Attacks" Activity (the focus-point rider). | `data/classes/monk.yml` |
| Monk Subclass | 3 | faithful |  | `data/classes/monk.yml` |
| Slow Fall | 4 | faithful | Reaction, 5 x level. | `data/classes/monk.yml` |
| Extra Attack | 5 | simplified | Reference. | `data/classes/monk.yml` |
| Stunning Strike | 5 | faithful | Save Activity; success branch (half speed, next attack advantage) modelled. Restriction to Monk weapons/unarmed dropped. | `data/classes/monk.yml` |
| Empowered Strikes | 6 | simplified | Effect forces damage type to Force; RAW is a choice. | `data/classes/monk.yml` |
| Evasion | 7 | simplified | Trait with text only (no engine effect). | `data/classes/monk.yml` |

### Paladin

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Lay On Hands | 1 | restructured | Resource = level charges, 5 HP per charge (RAW pool = 5 x level HP); poison-removal option dropped. | `data/classes/paladin.yml` |
| Spellcasting | 1 | faithful | Fixed: `halfCaster` level 1 has 2 slots. Paladin also gets free Divine Smite (`paladinsSmite`) and Find Steed (`faithfulSteed`) casts. | `data/core/spellcasting/halfCaster.yml` |
| Weapon Mastery | 1 | simplified | Flag only. | `data/classes/paladin.yml` |
| Fighting Style / Blessed Warrior | 2 | faithful | Slot `fightingStyle OR blessedWarrior`. | `data/classes/classOptions/fightingStyles/blessedWarrior.yml` |
| Paladin's Smite | 2 | simplified | Reference to Divine Smite; free cast once per long rest dropped. | `data/classes/paladin.yml` |
| Paladin Subclass | 3 | faithful |  | `data/classes/paladin.yml` |
| Channel Divinity | 3 | faithful | Resource 2; Divine Sense Activity. | `data/classes/paladin.yml` |
| ASI | 4 | restructured |  | `data/classes/paladin.yml` |
| Extra Attack | 5 | simplified |  | `data/classes/paladin.yml` |
| Faithful Steed | 5 | simplified | Find Steed Reference; free cast dropped. | `data/classes/paladin.yml` |
| Aura of Protection | 6 | faithful | Aura block + statModifier saves +max(1,CHA); "one aura at a time" dropped. | `data/classes/paladin.yml` |

### Ranger

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Fixed: `halfCaster` level 1 has 2 slots. Free Hunter's Mark casts come from `favoredEnemy`. | `data/core/spellcasting/halfCaster.yml` |
| Favored Enemy | 1 | restructured | Resource (2,2,2,2,3,3,3,3) + Effect retargeting Hunter's Mark's `resource`. | `data/classes/ranger.yml` |
| Weapon Mastery | 1 | simplified | Flag only. | `data/classes/ranger.yml` |
| Deft Explorer | 2 | simplified | Expertise Slot only; two languages dropped. | `data/classes/ranger.yml` |
| Fighting Style / Druidic Warrior | 2 | faithful |  | `data/classes/ranger.yml` |
| Ranger Subclass | 3 | faithful |  | `data/classes/ranger.yml` |
| ASI | 4 | restructured |  | `data/classes/ranger.yml` |
| Extra Attack | 5 | simplified |  | `data/classes/ranger.yml` |
| Roving | 6 | simplified | +10 ft, climb = swim = walk; no Heavy-armor condition. | `data/classes/ranger.yml` |

### Rogue

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Expertise | 1 | faithful | 2 at 1, 2 more at 6. | `data/classes/rogue.yml` |
| Sneak Attack | 1 | simplified | Dice 1,1,2,2,3,3,4,4 correct; trigger is text "hit with Advantage"; ally-adjacent alternative, weapon-type restriction and once-per-turn are not encoded. | `data/classes/rogue.yml` |
| Thieves' Cant | 1 | simplified | Fixed as Trait `thievesCant` (languages are not modelled, so the extra language is text). | `data/classes/rogue.yml` |
| Weapon Mastery | 1 | simplified | Flag only. | `data/classes/rogue.yml` |
| Cunning Action | 2 | faithful | Bonus Activity with `options: [dash, disengage, hide]`. | `data/classes/rogue.yml` |
| Rogue Subclass / Steady Aim | 3 | faithful | Steady Aim Activity (advantage, Speed 0 as text). | `data/classes/rogue.yml` |
| ASI | 4 | restructured |  | `data/classes/rogue.yml` |
| Cunning Strike | 5 | restructured | Choice Activity with empty `blocks`; Effects push Poison / Trip / Withdraw blocks (DC 8+Dex+prof). | `data/classes/rogue.yml` |
| Uncanny Dodge | 5 | faithful | Reaction halving damage. | `data/classes/rogue.yml` |
| Evasion | 7 | simplified | Trait text only. | `data/classes/rogue.yml` |
| Reliable Talent | 7 | faithful | Effect `skills[proficiency>=1].min = 10` (RAW also covers tool proficiencies). | `data/classes/rogue.yml` |

### Sorcerer

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Cantrips 4 -> 5; prepared 2,4,6,7,9,10,11,12. | `data/classes/sorcerer.yml` |
| Innate Sorcery | 1 | simplified | Activity + 2-use Resource; DC +1 and advantage are only a text payload. | `data/classes/sorcerer.yml` |
| Font of Magic | 2 | simplified | Sorcery Points = level modelled; slot <-> point conversion absent. | `data/classes/sorcerer.yml` |
| Metamagic | 2 | restructured | Slot of 2; each option an Activity costing `N sorceryPoints` (all 10 PHB options present). | `data/classes/classOptions/sorcerer/metamagic/` |
| Sorcerer Subclass | 3 | faithful |  | `data/classes/sorcerer.yml` |
| ASI | 4 | restructured |  | `data/classes/sorcerer.yml` |
| Sorcerous Restoration | 5 | restructured | Fixed: Activity + Resource `sorcerousRestoration`, plus `convertSlotToPoints`, `createSpellSlot`, `sorceryIncarnate`. | `data/classes/sorcerer.yml` |
| Sorcery Incarnate | 7 | simplified | Only the "two Metamagic options" clause appears in the Innate Sorcery text; the 2-SP activation is absent. | `data/classes/sorcerer.yml` |

### Warlock

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Pact Magic | 1 | restructured | Not slots: Resource `pactMagicSpellSlot` (1 then 2 per short rest), `maxSpellLevel = ceil(level/2)`; prepared 2..9 and cantrips 2/3 correct. | `data/classes/warlock.yml` |
| Eldritch Invocations | 1 | faithful | Slot `eldritchInvocation OR classOptions`, count 1,3,3,3,5,5,6,6 (matches). | `data/classes/classOptions/warlock/invocations/` |
| Magical Cunning | 2 | restructured | Fixed: Activity + Resource `magicalCunning` (text payload). | `data/classes/warlock.yml` |
| Warlock Subclass | 3 | faithful |  | `data/classes/warlock.yml` |
| ASI | 4 | restructured |  | `data/classes/warlock.yml` |

### Wizard

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Cantrips 3 -> 4, prepared 4,5,6,7,9,10,11,12. | `data/classes/wizard.yml` |
| Ritual Adept | 1 | simplified | Fixed as Trait `ritualAdept`; there is still no spellbook concept. | `data/classes/wizard.yml` |
| Arcane Recovery | 1 | restructured | Fixed: Activity + Resource `arcaneRecovery` (level/2 combined slot level in text). The engine no longer drops it by id. | `data/classes/wizard.yml` |
| Scholar | 2 | faithful | Slot of 1 expertise among 7 knowledge skills. | `data/classes/wizard.yml` |
| Wizard Subclass | 3 | faithful |  | `data/classes/wizard.yml` |
| ASI | 4 | restructured |  | `data/classes/wizard.yml` |
| Memorize Spell | 5 | simplified | Fixed as Trait `memorizeSpell` (level 5+); no spellbook. | `data/classes/wizard.yml` |

### Artificer (Eberron: Forge of the Artificer)

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 1 | faithful | Fixed: `halfCaster` level 1 has 2 slots. | `data/core/spellcasting/halfCaster.yml` |
| Tinker's Magic | 1 | simplified | Mending Reference; item-creation list absent. | `data/classes/artificer.yml` |
| Replicate Magic Item | 2 | homebrew | Recast as a Slot of spells (2, then 3 at 6 = the "Magic Items" column) with `resource: limited`; plans, the Magic Item Plans table and item rules are not modelled. | `data/classes/artificer.yml` |
| Artificer Subclass | 3 | faithful |  | `data/classes/artificer.yml` |
| Magic Item Tinker | 6 | simplified | Fixed: Activity `magicItemTinker` with the three options as text; the item economy (what is created, charges) is narrative. | `data/classes/artificer.yml` |
| Flash of Genius | 7 | faithful | Reaction + Resource max(1,INT). | `data/classes/artificer.yml` |

### Psion (not on the wiki)

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Entire class | 1 | extra | No 2024 PHB / wikidot page (404). Appears to be the Unearthed Arcana 2025 Psion; six subclasses, ~30 `psion` tagged spells. | `data/classes/psion.yml` |

## Subclasses

### Artificer subclasses

**Alchemist**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Tools of the Trade | 3 | parity | Name and level present; text not line-audited. Source: Eberron - Forge of the Artificer. | `data/classes/subclasses/artificer/alchemist.yml` |
| Alchemist Spells. | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/artificer/alchemist.yml` |
| Experimental Elixir | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/alchemist.yml` |
| Alchemical Savant | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/alchemist.yml` |

**Armorer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Tools of the Trade | 3 | parity | Name and level present; text not line-audited. Source: Eberron - Forge of the Artificer. | `data/classes/subclasses/artificer/armorer.yml` |
| Armorer Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/artificer/armorer.yml` |
| Arcane Armor | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/armorer.yml` |
| Armor Model | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/armorer.yml` |
| Extra Attack | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/armorer.yml` |

**Artillerist**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Tools of the Trade | 3 | parity | Name and level present; text not line-audited. Source: Eberron - Forge of the Artificer. | `data/classes/subclasses/artificer/artillerist.yml` |
| Artillerist Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/artificer/artillerist.yml` |
| Eldritch Cannon | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/artillerist.yml` |
| Arcane Firearm | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/artillerist.yml` |

**Battle Smith**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Tools of the Trade | 3 | parity | Name and level present; text not line-audited. Source: Eberron - Forge of the Artificer. | `data/classes/subclasses/artificer/battleSmith.yml` |
| Battle Smith spells | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/battleSmith.yml` |
| Battle Ready | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/battleSmith.yml` |
| Steel Defender | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/battleSmith.yml` |
| Extra Attack | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/battleSmith.yml` |

**Cartographer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Tools of the Trade | 3 | parity | Name and level present; text not line-audited. Source: Eberron - Forge of the Artificer. | `data/classes/subclasses/artificer/cartographer.yml` |
| Cartographer Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/artificer/cartographer.yml` |
| Adventurer's Atlas | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/cartographer.yml` |
| Mapping Magic | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/cartographer.yml` |
| Guided Precision | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/cartographer.yml` |

**Reanimator**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Reanimator Spells | 3 | parity | Always-prepared list present (verified against wiki table). Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/artificer/reanimator.yml` |
| Reanimator’s Skill Set | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/reanimator.yml` |
| Reanimated Companion | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/reanimator.yml` |
| Strange Modifications | 5 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/artificer/reanimator.yml` |

### Barbarian subclasses

**Path of the Spiritual Guardian**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spiritual Protectors | 3 | parity | Name and level present; text not line-audited. Source: World of Warcraft. | `data/classes/subclasses/barbarian/spiritualGuardian.yml` |
| Spirit Shield | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/barbarian/spiritualGuardian.yml` |

**Path of the Berserker**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Frenzy | 3 | restructured | Effect pushes a text payload onto Reckless Attack; extra damage not computed. | `data/classes/subclasses/barbarian/berserker.yml` |
| Mindless Rage | 6 | simplified | Charmed/Frightened immunity References bound to the `rage` form; "end existing" clause dropped. | `data/classes/subclasses/barbarian/berserker.yml` |

**Path of the Lament**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Path of the Lament (whole subclass) | 3-8 | extra | Not on the wiki. Our nodes: L3 Banshee's Wail, L6 Horrifying Strike | `data/classes/subclasses/barbarian/lament.yml` |

**Path of the Wild Heart**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Animal Speaker | 3 | simplified | Beast Sense / Speak with Animals Reference; ritual-only clause dropped. | `data/classes/subclasses/barbarian/wildHeart.yml` |
| Rage of the Wilds | 3 | restructured | Choice Activity Bear / Eagle / Wolf. | `data/classes/subclasses/barbarian/wildHeart.yml` |
| Aspect of the Wilds | 6 | restructured | Slot of classOptions owl / panther / salmon. | `data/classes/subclasses/barbarian/wildHeart.yml` |

**Path of the World Tree**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Vitality of the Tree | 3 | restructured | Split into Effect "Vitality Surge" + Activity "Life-Giving Force". | `data/classes/subclasses/barbarian/worldTree.yml` |
| Branches of the Tree | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/barbarian/worldTree.yml` |

**Path of the Zealot**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Divine Fury | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/barbarian/zealot.yml` |
| Warrior of the Gods | 3 | restructured | Activity + Resource (pool of d12s). | `data/classes/subclasses/barbarian/zealot.yml` |
| Fanatical Focus | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/barbarian/zealot.yml` |

### Bard subclasses

**College of Dance**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Dazzling Footwork | 3 | restructured | Several Effects (unarmed damage, unarmored defense, agile strikes) + Reference. | `data/classes/subclasses/bard/dance.yml` |
| Inspiring Movement | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/dance.yml` |
| Tandem Footwork | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/dance.yml` |

**College of Glamour**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Beguiling Magic | 3 | restructured | Activity with save payload; free-cast of the spell not modelled. | `data/classes/subclasses/bard/glamour.yml` |
| Mantle of Inspiration | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/glamour.yml` |
| Mantle of Majesty | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/glamour.yml` |

**College of Lore**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Bonus Proficiencies | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/lore.yml` |
| Cutting Words | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/lore.yml` |
| Magical Discoveries | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/lore.yml` |

**College of the Moon**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Moon's Inspiration | 3 | parity | Name and level present; text not line-audited. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/bard/moon.yml` |
| Primal Lore | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/moon.yml` |
| Blessing of Moonlight | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/moon.yml` |

**College of Spirits**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Channeler | 3 | parity | Name and level present; text not line-audited. Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/bard/spirits.yml` |
| Spirits from Beyond | 3 | restructured | Effects at 3 and 5 plus 6-level "Power from Beyond" effects; d6 table is text. | `data/classes/subclasses/bard/spirits.yml` |
| Empowered Channeling | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/spirits.yml` |

**College of Valor**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Combat Inspiration | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/valor.yml` |
| Martial Training | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/bard/valor.yml` |
| Extra Attack | 6 | faithful | Fixed: granted at 6. | `data/classes/subclasses/bard/valor.yml` |

### Cleric subclasses

**Grave Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Grave Domain Spells | 3 | parity | Always-prepared list present (verified against wiki table). Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/cleric/grave.yml` |
| Circle of Mortality | 3 | simplified | Trait + Effect for max healing; ok. | `data/classes/subclasses/cleric/grave.yml` |
| Path to the Grave | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/grave.yml` |
| Sentinel at Death’s Door | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/grave.yml` |

**Knowledge Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Blessings of Knowledge | 3 | restructured | Three Slots (tool, skills, expertise). Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/cleric/knowledge.yml` |
| Knowledge Domain Spells | 3 | faithful | Fixed: Arcane Eye added to the level 7 list. | `data/classes/subclasses/cleric/knowledge.yml` |
| Mind Magic | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/knowledge.yml` |
| Unfettered Mind | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/knowledge.yml` |

**Life Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Disciple of Life | 3 | restructured | Folder; bonus healing added to healing spells as Effects. | `data/classes/subclasses/cleric/life.yml` |
| Life Domain Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/cleric/life.yml` |
| Preserve Life | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/life.yml` |
| Blessed Healer | 6 | simplified | Trait text only. | `data/classes/subclasses/cleric/life.yml` |

**Light Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Light Domain Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/cleric/light.yml` |
| Radiance of the Dawn | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/light.yml` |
| Warding Flare | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/light.yml` |
| Improved Warding Flare | 6 | restructured | Effect "Warding Flare (Level 6)" modifying the Activity. | `data/classes/subclasses/cleric/light.yml` |

**Trickery Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Blessing of the Trickster | 3 | restructured | Trickster's Transposition is merged into Invoke Duplicity (Move text, level 6+); this row was mislabelled missing. | `data/classes/subclasses/cleric/trickery.yml` |
| Trickery Domain Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/cleric/trickery.yml` |
| Invoke Duplicity | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/trickery.yml` |
| Trickster’s Transposition | 6 | restructured | Merged into Invoke Duplicity (Move text, level 6+); this row was mislabelled missing. | `data/classes/subclasses/cleric/trickery.yml` |

**War Domain**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Guided Strike | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/war.yml` |
| War Domain Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/cleric/war.yml` |
| War Priest | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/war.yml` |
| War God’s Blessing | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/cleric/war.yml` |

### Druid subclasses

**Circle of the Land**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Circle of the Land Spells | 3 | restructured | Land type is a Slot; circle spells are classOptions per terrain. | `data/classes/subclasses/druid/circleOfTheLand.yml` |
| Land’s Aid | 3 | restructured | Land type is a Slot; circle spells are classOptions per terrain. | `data/classes/subclasses/druid/circleOfTheLand.yml` |
| Natural Recovery | 6 | restructured | Fixed: Activities + Resources `naturalRecoveryCast` / `naturalRecoveryRestore`. | `data/classes/subclasses/druid/circleOfTheLand.yml` |

**Circle of the Moon**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Circle Forms | 3 | homebrew | Replaced by 12 "Lunar Wild Shape" templates (4/6/8 known), THP = 3 x level. | `data/classes/subclasses/druid/circleOfTheMoon.yml` |
| Circle of the Moon Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/druid/circleOfTheMoon.yml` |
| Improved Circle Forms | 6 | homebrew | Replaced by 12 "Lunar Wild Shape" templates (4/6/8 known), THP = 3 x level. | `data/classes/subclasses/druid/circleOfTheMoon.yml` |

**Circle of the Sea**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Circle of the Sea Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/druid/circleOfTheSea.yml` |
| Wrath of the Sea | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/druid/circleOfTheSea.yml` |
| Aquatic Affinity | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/druid/circleOfTheSea.yml` |

**Circle of the Stars**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Star Map | 3 | restructured | Resource + Guiding Bolt Reference. | `data/classes/subclasses/druid/circleOfTheStars.yml` |
| Starry Form | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/druid/circleOfTheStars.yml` |
| Cosmic Omen | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/druid/circleOfTheStars.yml` |

**Circle of the Titan**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Circle of the Titan (whole subclass) | 3-8 | extra | Not on the wiki (uses `titanForm` wild shape statblock). Our nodes: L5 Multiattack, L6 Elemental Rend, L6 Shock Wave | `data/classes/subclasses/druid/circleOfTheTitan.yml` |

**Circle of Vermin**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Vermin Connection | 3 | missing | Flavor table; the app has no place for it. | `data/classes/subclasses/druid/circleOfVermin.yml` |
| Circle of Vermin Spells | 3 | parity | Lists up to level 7. Conjure Vermin is a new level 4 spell. Source: D&D Beyond Drops, December 2026. | `data/classes/subclasses/druid/circleOfVermin.yml` |
| Vermin Companions | 3 | homebrew | The swarm scales with the homebrew Otherworldly Familiar, not with a flat stat block. | `data/classes/subclasses/druid/circleOfVermin.yml`, `data/statblocks/companions/familiar/verminSwarm/` |
| Strengthened Swarm | 6 | parity | Greater Vigor and Vile Bites are in the swarm stat blocks; Scamper is an Effect. | `data/classes/subclasses/druid/circleOfVermin.yml`, `data/statblocks/companions/familiar/verminSwarm/` |

### Fighter subclasses

**Arcane Archer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Arcane Archer Lore | 3 | parity | Name and level present; text not line-audited. Source: Arcana Unleashed. | `data/classes/subclasses/fighter/arcaneArcher.yml` |
| Arcane Shot | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/arcaneArcher.yml` |
| Curving Shot | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/arcaneArcher.yml` |
| Magical Ammunition | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/arcaneArcher.yml` |

**Banneret**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Knightly Envoy | 3 | parity | Name and level present; text not line-audited. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/fighter/banneret.yml` |
| Group Recovery | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/banneret.yml` |
| Team Tactics | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/banneret.yml` |

**Battle Master**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Combat Superiority | 3 | restructured | Resource (4, 5 at 7) + Slot of maneuvers (3 -> 5) + one Activity per maneuver; die d8 constant (d10 at 10 out of cap). | `data/classes/subclasses/fighter/battleMaster.yml` |
| Student of War | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/battleMaster.yml` |
| Know Your Enemy | 7 | simplified | Costs a Superiority Die each use; RAW is once per long rest plus optional restore by die. | `data/classes/subclasses/fighter/battleMaster.yml` |

**Champion**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Improved Critical | 3 | simplified | Trait text only, nothing changes the crit range; text also absorbs half of Remarkable Athlete. | `data/classes/subclasses/fighter/champion.yml` |
| Remarkable Athlete | 3 | restructured | Advantage on initiative/Athletics via References; crit-move clause merged into Improved Critical trait. | `data/classes/subclasses/fighter/champion.yml` |
| Additional Fighting Style | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/champion.yml` |

**Eldritch Knight**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 3 | restructured | `oneThirdCaster` + `intCaster`; slots 2,3,3,3,4,4 at 3-8. | `data/classes/subclasses/fighter/eldritchKnight.yml` |
| War Bond | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/fighter/eldritchKnight.yml` |
| War Magic | 7 | restructured | Reference `extraAttackCantrip` (adds "a cantrip" to Extra Attack trait). | `data/classes/subclasses/fighter/eldritchKnight.yml` |

**Psi Warrior**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Psionic Power | 3 | restructured | Resource psi dice + Protective Field / Psionic Strike / Telekinetic Movement Activities. | `data/classes/subclasses/fighter/psiWarrior.yml` |
| Telekinetic Adept | 7 | restructured | Psi-Powered Leap Activity + `telekineticThrust` Effect. | `data/classes/subclasses/fighter/psiWarrior.yml` |

### Monk subclasses

**Warrior of the Elements**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Elemental Attunement | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/elements.yml` |
| Manipulate Elements | 3 | restructured | `elementalism` + `wisCaster` References. | `data/classes/subclasses/monk/elements.yml` |
| Elemental Burst | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/elements.yml` |

**Warrior of Mercy**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Hand of Harm | 3 | restructured | Activity; the level-6 Poisoned rider (Physician's Touch) is folded into its description by a `meta.level` ternary. | `data/classes/subclasses/monk/mercy.yml` |
| Hand of Healing | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/mercy.yml` |
| Implements of Mercy | 3 | faithful | Reference insight/medicine/herbalism kit. | `data/classes/subclasses/monk/mercy.yml` |
| Physician’s Touch | 6 | restructured | Merged into Hand of Harm / Hand of Healing descriptions. | `data/classes/subclasses/monk/mercy.yml` |

**Warrior of the Mystic Arts**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 3 | parity | Always-prepared list present (verified against wiki table). Source: Arcana Unleashed. | `data/classes/subclasses/monk/mysticArts.yml` |
| Mystic Fighting Style | 6 | restructured | Already covered by the `extraAttackCantrip` Reference; this row was mislabelled missing. | `data/classes/subclasses/monk/mysticArts.yml` |
| Mystic Focus | 6 | restructured | Fixed: Activities `mysticFocusPoints` / `mysticFocusSlots` (text payloads). | `data/classes/subclasses/monk/mysticArts.yml` |

**Warrior of the Open Hand**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Open Hand Technique | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/openHand.yml` |
| Wholeness of Body | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/openHand.yml` |

**Warrior of Shadow**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Shadow Arts | 3 | restructured | Darkness + Minor Illusion References + darkvision Effect. | `data/classes/subclasses/monk/shadows.yml` |
| Shadow Step | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/monk/shadows.yml` |

**Warrior of Venom**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Warrior of Venom (whole subclass) | 3-8 | extra | Not on the wiki. Our nodes: L3 Envenom Weapon, L3 Potent Arsenal, L3 Potent Arsenal, L6 Toxic Touch | `data/classes/subclasses/monk/venom.yml` |

### Paladin subclasses

**Oath of Devotion**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Oath of Devotion Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/paladin/oathOfDevotion.yml` |
| Sacred Weapon | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfDevotion.yml` |
| Aura of Devotion | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfDevotion.yml` |

**Oath of the Noble Genies**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Elemental Smite | 3 | parity | Name and level present; text not line-audited. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/paladin/oathOfGenies.yml` |
| Genie Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/paladin/oathOfGenies.yml` |
| Genie's Splendor | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfGenies.yml` |
| Aura of Elemental Shielding | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfGenies.yml` |

**Oath of Glory**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Inspiring Smite | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfGlory.yml` |
| Oath of Glory Spells. | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/paladin/oathOfGlory.yml` |
| Peerless Athlete | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfGlory.yml` |
| Aura of Alacrity | 7 | simplified | Two Effects (duplicate id was flagged in data-review D3). | `data/classes/subclasses/paladin/oathOfGlory.yml` |

**Oath of the Ancients**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Nature's Wrath | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfTheAncients.yml` |
| Oath of the Ancients Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/paladin/oathOfTheAncients.yml` |
| Aura of Warding | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfTheAncients.yml` |

**Oath of Vengeance**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Oath of Vengeance Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/paladin/oathOfVengeance.yml` |
| Vow of Enmity | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfVengeance.yml` |
| Relentless Avenger | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/paladin/oathOfVengeance.yml` |

**Oathbreaker**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Oathbreaker (whole subclass) | 3-8 | extra | 2014 DMG option; not in the 2024 PHB. Our nodes: L1/3 Conjure Undead, L1/3 Dreadful Aspect, L7 Aura of Hate | `data/classes/subclasses/paladin/oathbreaker.yml` |

### Psion subclasses

**Metamorph**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Metamorph (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L3 Mutable Form, L3 Bone Blade, L3 Flesh Maul, L3 Viscera Launcher, L6 fleshWarper | `data/classes/subclasses/psion/metamorph.yml` |

**Psi Warper**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Psi Warper (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L1/3 teleportationMistyStep, L3 warpPropel, L6 teleporterCombat | `data/classes/subclasses/psion/psiWarper.yml` |

**Psykinetic**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Psykinetic (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L3 Boost, L6 Destructive Trance, L6 Rebounding Field | `data/classes/subclasses/psion/psykinetic.yml` |

**Seer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Seer (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L3 precognitiveDefense, L3 Instant Slip, L6 foresightPropel, L6 Temporal Glitch | `data/classes/subclasses/psion/seer.yml` |

**Shaper**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Shaper (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L3 astralShapingBeast, L5 astralShapingFey, L5 astralShapingAstral, L7 astralShapingAberration, L7 astralShapingElemental, L3 ectoplasmicShiftPropel, L6 empoweredServitorHp, L6 empoweredServitorPsionicStrike, L6 Harmonic Conduit | `data/classes/subclasses/psion/shaper.yml` |

**Telepath**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Telepath (whole subclass) | 3-8 | extra | Not on the wiki (UA / third-party / 2014). Our nodes: L3 mindInfiltrator, L3 Telepathic Distraction, L6 Bulwark Mind | `data/classes/subclasses/psion/telepath.yml` |

### Ranger subclasses

**Beast Master**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Primal Companion | 3 | restructured | Slot of beast types + statblocks + "Command Companion" Activity; Extra Attack text edited via Effect. | `data/classes/subclasses/ranger/beastMaster.yml` |
| Exceptional Training | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/beastMaster.yml` |

**Fey Wanderer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Dreadful Strikes | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/feyWanderer.yml` |
| Fey Wanderer Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/ranger/feyWanderer.yml` |
| Otherworldly Glamour. | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/feyWanderer.yml` |
| Beguiling Twist | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/feyWanderer.yml` |

**Gloom Stalker**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Dread Ambusher | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/gloomStalker.yml` |
| Gloom Stalker Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/ranger/gloomStalker.yml` |
| Umbral Sight | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/gloomStalker.yml` |
| Iron Mind | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/gloomStalker.yml` |

**Hollow Warden**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Hollow Warden Spells | 3 | parity | Always-prepared list present (verified against wiki table). Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/ranger/hollowWarden.yml` |
| Wrath of the Wild | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/hollowWarden.yml` |
| Hungering Might | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/hollowWarden.yml` |

**Hunter**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Hunter's Lore | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/hunter.yml` |
| Hunter's Prey | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/hunter.yml` |
| Defensive Tactics | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/hunter.yml` |

**Winter Walker**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Frigid Explorer | 3 | parity | Name and level present; text not line-audited. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/ranger/winterWalker.yml` |
| Hunter's Rime | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/winterWalker.yml` |
| Winter Walker Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/ranger/winterWalker.yml` |
| Fortifying Soul | 7 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/ranger/winterWalker.yml` |

### Rogue subclasses

**Arcane Trickster**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Spellcasting | 3 | restructured | `oneThirdCaster` + `intCaster`. | `data/classes/subclasses/rogue/arcaneTrickster.yml` |
| Mage Hand Legerdemain | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/arcaneTrickster.yml` |

**Assassin**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Assassinate | 3 | simplified | Surprising Strike: damage/advantage as text payload + Trait. | `data/classes/subclasses/rogue/assassin.yml` |
| Assassin's Tools | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/assassin.yml` |

**Phantom**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Wails from the Grave | 3 | parity | Name and level present; text not line-audited. Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/rogue/phantom.yml` |
| Whispers of the Dead | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/phantom.yml` |

**Scion**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Bloodthirst | 3 | parity | Name and level present; text not line-audited. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/rogue/scion.yml` |
| Dread Allegiance | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/scion.yml` |

**Soulknife**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Psionic Power | 3 | restructured | Resource psi dice + Psi-Bolstered Knack / Psychic Whispers Activities. | `data/classes/subclasses/rogue/soulknife.yml` |
| Psychic Blades | 3 | restructured | Psychic Blade Activity. | `data/classes/subclasses/rogue/soulknife.yml` |

**Thief**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Fast Hands | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/thief.yml` |
| Second Story Work | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/rogue/thief.yml` |

### Sorcerer subclasses

**Aberrant Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Psionic Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/sorcerer/aberrant.yml` |
| Telepathic Speech | 3 | faithful | Fixed: Activity `telepathicSpeech`. | `data/classes/subclasses/sorcerer/aberrant.yml` |
| Psionic Sorcery | 6 | simplified | Fixed as Trait `psionicSorcery`; casting by Sorcery Points is not modelled. | `data/classes/subclasses/sorcerer/aberrant.yml` |
| Psychic Defenses | 6 | faithful | References (id typo `pyschicDefenses`). | `data/classes/subclasses/sorcerer/aberrant.yml` |

**Clockwork Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Clockwork Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/sorcerer/clockwork.yml` |
| Restore Balance | 3 | restructured | Reaction Activity + Resource. | `data/classes/subclasses/sorcerer/clockwork.yml` |
| Bastion of Law | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/clockwork.yml` |

**Demonic Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Demonic Sorcery (whole subclass) | 3-8 | extra | Not on the wiki. Our nodes: L3 Abyssal Rupture, L6 Abyssal Realm | `data/classes/subclasses/sorcerer/demonic.yml` |

**Draconic Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Draconic Resilience | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/draconic.yml` |
| Draconic Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/sorcerer/draconic.yml` |
| Elemental Affinity | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/draconic.yml` |

**Shadow Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Shadow Spells | 3 | parity | Always-prepared list present (verified against wiki table). Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/sorcerer/shadow.yml` |
| Power of Shadow | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/shadow.yml` |
| Beasts of Ill Omen | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/shadow.yml` |

**Wild Magic Sorcery**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Wild Magic Surge | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/wildMagic.yml` |
| Tides of Chaos | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/wildMagic.yml` |
| Bend Luck | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/sorcerer/wildMagic.yml` |

### Warlock subclasses

**Archfey Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Archfey Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/warlock/archfeyPatron.yml` |
| Steps of the Fey | 3 | restructured | Resource + options Effects at 3 and 6. | `data/classes/subclasses/warlock/archfeyPatron.yml` |
| Misty Escape | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/archfeyPatron.yml` |

**Celestial Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Celestial Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/warlock/celestialPatron.yml` |
| Healing Light | 3 | faithful | Fixed: `Math.max(1, CHA)`. | `data/classes/subclasses/warlock/celestialPatron.yml` |
| Radiant Soul | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/celestialPatron.yml` |

**Fiend Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Dark One’s Blessing | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/fiendPatron.yml` |
| Fiend Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/warlock/fiendPatron.yml` |
| Dark One’s Own Luck | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/fiendPatron.yml` |

**Great Old One Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Awakened Mind | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/greatOldOnePatron.yml` |
| Great Old One Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/warlock/greatOldOnePatron.yml` |
| Psychic Spells | 3 | restructured | Effect on warlock damage spells. | `data/classes/subclasses/warlock/greatOldOnePatron.yml` |
| Clairvoyant Combatant | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/greatOldOnePatron.yml` |

**Undead Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Form of Dread | 3 | parity | Name and level present; text not line-audited. Source: Ravenloft - The Horrors Within. | `data/classes/subclasses/warlock/undeadPatron.yml` |
| Undead Spells | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/warlock/undeadPatron.yml` |
| Grave Touched | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/warlock/undeadPatron.yml` |

**Vestige Patron**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Vestige Companion | 3 | restructured | Slot of vestige companions + Command Vestige Activity. Source: Arcana Unleashed. | `data/classes/subclasses/warlock/vestigePatron.yml` |
| Vestige Spells | 3 | restructured | Slot of vestige companions + Command Vestige Activity. | `data/classes/subclasses/warlock/vestigePatron.yml` |
| Vestige Power | 6 | restructured | Slot of vestige companions + Command Vestige Activity. | `data/classes/subclasses/warlock/vestigePatron.yml` |

### Wizard subclasses

**Abjurer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Abjuration Savant | 3 | simplified | Fixed as Trait `abjurationSavant`; no spellbook. | `data/classes/subclasses/wizard/abjurer.yml` |
| Arcane ward | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/abjurer.yml` |
| Projected Ward | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/abjurer.yml` |

**Bladesinger**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Bladesong | 3 | faithful | Fixed: `Math.max(1, INT)`; Extra Attack at 6. Source: Forgotten Realms - Heroes of Faerun. | `data/classes/subclasses/wizard/bladesinger.yml` |
| Training in War and Song | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/bladesinger.yml` |
| Extra Attack | 6 | faithful | Fixed: granted at 6. | `data/classes/subclasses/wizard/bladesinger.yml` |

**Diviner**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Divination Savant | 3 | simplified | Fixed as Trait `divinationSavant`; no spellbook. | `data/classes/subclasses/wizard/diviner.yml` |
| Portent | 3 | simplified | Text payload only; dice are not rolled/tracked. | `data/classes/subclasses/wizard/diviner.yml` |
| Expert Divination | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/diviner.yml` |

**Evoker**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Evocation Savant | 3 | simplified | Fixed as Trait `evocationSavant`; no spellbook. | `data/classes/subclasses/wizard/evoker.yml` |
| Potent Cantrip | 3 | restructured | Two Effects force `halfDamage` on cantrip miss/success. | `data/classes/subclasses/wizard/evoker.yml` |
| Sculpt Spells | 6 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/wizard/evoker.yml` |

**Illusionist**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Illusion Savant | 3 | simplified | Fixed as Trait `illusionSavant`; no spellbook. | `data/classes/subclasses/wizard/illusionist.yml` |
| Improved Illusions | 3 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/illusionist.yml` |
| Phantasmal Creatures | 6 | restructured | Summon Beast / Summon Fey References. | `data/classes/subclasses/wizard/illusionist.yml` |

**Necromancer**

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Necromancy Savant | 3 | parity | Name and level present; text not line-audited. Source: Arcana Unleashed. | `data/classes/subclasses/wizard/necromancer.yml` |
| Necromancy Spellbook | 3 | parity | Always-prepared list present (verified against wiki table). | `data/classes/subclasses/wizard/necromancer.yml` |
| Grave Power | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/necromancer.yml` |
| Undead Thralls | 6 | parity | Name and level present; text not line-audited. | `data/classes/subclasses/wizard/necromancer.yml` |


## Species

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Aasimar | 1 | faithful | Healing Hands (Prof d4), Celestial Revelation (choice of three transformations at 3), Light, resistances, darkvision. | `data/species/aasimar.yml` |
| Dragonborn (+10 ancestries) | 1 | faithful | Breath Weapon 1d10 -> 2d10 at 5 and Draconic Flight at 5 present; Breath Weapon is a `mode: choice` of a 15-ft Cone or a 30-ft Line. | `data/species/dragonborn.yml` |
| Dwarf | 1 | faithful | Darkvision 120, poison resistance + poisoned advantage, Stonecunning (Resource Prof). Dwarven Toughness is `attributes.hp += 1` (per-level growth unverified). | `data/species/dwarf.yml` |
| Elf (Drow / High / Wood) | 1 | faithful | Lineage Slot; Keen Senses Slot; Fey Ancestry reference; Trance as Trait. | `data/species/elf.yml` |
| Gnome (Forest / Rock) | 1 | parity | Present with two lineages. | `data/species/gnome.yml` |
| Goliath (6 giant ancestries) | 1 | faithful | Speed 35, Giant Ancestry Slot + Resource (Prof), Large Form at 5. | `data/species/goliath.yml` |
| Halfling | 1 | restructured | All traits are text Traits plus `frightenedAdvantage`; Luck (reroll 1s) is narrative. | `data/species/halfling.yml` |
| Human | 1 | faithful | Resourceful trait, Skillful Slot, Versatile originFeat Slot. | `data/species/human.yml` |
| Orc | 1 | faithful | Adrenaline Rush (Prof uses, short rest), darkvision 120, Relentless Endurance (`resource: limited`). | `data/species/orc.yml` |
| Tiefling (Abyssal / Chthonic / Infernal) | 1 | parity | Three legacies. | `data/species/tiefling.yml` |
| Warforged | 1 | extra | Eberron: Forge of the Artificer (wiki has the page; not in the 2024 PHB). | `data/species/warforged.yml` |
| Gith (Githyanki / Githzerai) | 1 | extra | 2014 Mythic Odysseys / MotM; no wiki page. | `data/species/gith.yml` |
| Leonin | 1 | extra | Same (no wiki page). | `data/species/leonin.yml` |
| Minotaur | 1 | extra | Same. | `data/species/minotaur.yml` |
| Satyr | 1 | extra | Same. | `data/species/satyr.yml` |
| Triton | 1 | extra | Same. | `data/species/triton.yml` |

## Backgrounds

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Acolyte | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/acolyte.yml` |
| Artisan | 1 | faithful | Fixed: grants Crafter. | `data/backgrounds/artisan.yml` |
| Charlatan | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/charlatan.yml` |
| Criminal | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/criminal.yml` |
| Entertainer | 1 | faithful | Skills, feat, ability trio match; the "choose one instrument/gaming set" is a Reference to the whole category, not a Slot. | `data/backgrounds/entertainer.yml` |
| Farmer | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/farmer.yml` |
| Guard | 1 | faithful | Skills, feat, ability trio match; the "choose one instrument/gaming set" is a Reference to the whole category, not a Slot. | `data/backgrounds/guard.yml` |
| Guide | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/guide.yml` |
| Hermit | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/hermit.yml` |
| Merchant | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/merchant.yml` |
| Noble | 1 | faithful | Skills, feat, ability trio match; the "choose one instrument/gaming set" is a Reference to the whole category, not a Slot. | `data/backgrounds/noble.yml` |
| Sage | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/sage.yml` |
| Sailor | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/sailor.yml` |
| Scribe | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/scribe.yml` |
| Soldier | 1 | faithful | Skills, feat, ability trio match; the "choose one instrument/gaming set" is a Reference to the whole category, not a Slot. | `data/backgrounds/soldier.yml` |
| Wayfarer | 1 | faithful | Skills, feat, ability trio match the wiki (checked by script). | `data/backgrounds/wayfarer.yml` |

## Feats and fighting styles

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Alert / Healer / Musician / Skilled / Tough | 1 | parity | Origin feats present (name parity). | `data/feats/origin/` |
| Crafter | 1 | faithful | Fast Crafting table as Activity. | `data/feats/origin/crafter.yml` |
| Lucky | 1 | restructured | Luck Points Resource = Prof (long rest) + text Activity (advantage / impose disadvantage). | `data/feats/origin/lucky.yml` |
| Magic Initiate (Cleric / Druid / Wizard) | 1 | restructured | One feat file per list (2024 has one feat with three variants). | `data/feats/origin/magicInitiate*.yml` |
| Savage Attacker | 1 | simplified | Trait "reroll damage once per turn" (take-higher clause lost). | `data/feats/origin/savageAttacker.yml` |
| Tavern Brawler | 1 | restructured | Effects pushed onto core `unarmed` (reroll 1s, push 5 ft). | `data/feats/origin/tavernBrawler.yml` |
| 43 general feats (Actor ... Weapon Master) | 4 | parity | Every PHB general feat exists (Martial Weapon Training added); ASI +1 expressed as Effect `attributes.asiPoolLimit`. Sentinel / Great Weapon Master audited and faithful as restructured Effects/Activities. | `data/feats/general/` |
| Ability Score Improvement I/II/III | 4 | homebrew | Three feats (repeat ASI) instead of one repeatable feat. | `data/feats/general/abilityScoreImprovement*.yml` |
| Martial Weapon Training | 4 | simplified | `martialWeaponTraining.yml`: ASI +1 and martial weapon proficiency; the "Strength or Dexterity only" restriction of the +1 is not modelled (any ability, like the other general feats). | `data/feats/general/` |
| Archery -> "Archer" | 2 | homebrew | Fighting Style renamed; +2 ranged attack Effect. | `data/feats/fightingStyles/archery.yml` |
| Defense -> "Defender" | 2 | simplified | Renamed; +1 AC unconditional (RAW: while wearing armor). | `data/feats/fightingStyles/defense.yml` |
| Great Weapon / Interception / Protection / Thrown / Two-Weapon / Unarmed | 2 | homebrew | Six more renamed styles (Great Weapon Fighter, Interceptor, Protector, ...). | `data/feats/fightingStyles/` |
| Dueling | 2 | faithful | Fixed: `dueling.yml` (+2 melee damage, one-handed, no off-hand weapon). Named "Duelist". | `data/feats/fightingStyles/` |
| Blind Fighting | 2 | faithful | Fixed: `blindFighting.yml` (Blindsight 10). Named "Blind Fighter". | `data/feats/fightingStyles/` |
| Arcane / Blessed / Druidic Warrior | 2 | faithful | Blessed and Druidic are PHB options; Arcane Warrior is an extra fighter analogue (wiki: Arcana Unleashed tab). | `data/classes/classOptions/fightingStyles/` |

## Spells

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| 236 spells with a wiki page (levels 0-4) | 0 | faithful | Level, casting time, range, duration, school and class list all agree except the rows below (script-checked). | `data/spells/` |
| Flame Blade | 2 | faithful | Fixed: Bonus Action. | `data/spells/level2Spells/flameBlade.yml` |
| Flaming Sphere | 2 | faithful | Fixed: Evocation. | `data/spells/level2Spells/flamingSphere.yml` |
| Mind Sliver | 0 | faithful | Fixed: duration 1 round. | `data/spells/cantrips/mindSliver.yml` |
| Armor of Agathys / Arms of Hadar / Hunger of Hadar | 1 | homebrew | Renamed Eldritch Armor / Eldritch Arms / Eldritch Hunger (wiki keeps the FR names). | `data/spells/level1Spells/armorOfAgathys.yml` |
| Melf's / Tasha's / Leomund's / Mordenkainen's ... (12 spells) | 2 | faithful | Ours uses the 2024 de-possessived names (Acid Arrow, Hideous Laughter, Tiny Hut, Black Tentacles ...). | `data/spells/` |
| Blinding Smite, Staggering Smite, Lightning Arrow, Conjure Barrage, Giant Insect | 3 | faithful | Fixed: all five spells added (Giant Insect with three statblocks). The level 3+ Paladin/Ranger spells are out of reach below level 9 for those classes. | `data/spells/` |
| ~25 psion spells (Ego Whip, Mind Whip, Psychic Lance, Intellect Fortress, Life Siphon, Telekinetic Fling...) | 0 | extra | Psion list from UA; no wiki page. | `data/spells/` |
| Summon spells (Beast, Fey, Undead, Aberration, Construct, Elemental, Astral Entity) | 2 | restructured | Spell Activity is a narrative payload; the creature is a Statblock child (`data/statblocks/summons`). | `data/spells/level2Spells/summonBeast.yml` |
| Find Familiar / Find Steed | 1 | restructured | Range/duration empty; companion statblocks drive the mechanics. | `data/spells/level1Spells/findFamiliar.yml` |

## Core rules

| Feature | Lvl | Class | Note | Data path |
|---|---|---|---|---|
| Actions (Dash, Disengage, Dodge, Help, Hide, Influence, Ready, Search, Study) | 1 | faithful | One Activity each; 2024 action names including Influence and Study. | `data/core/coreActivities/` |
| Opportunity Attack, Off-hand attack | 1 | restructured | Activities with trigger `leave_reach` (`enter_reach` too with Polearm Master); Sentinel edits them via Effects. | `data/core/coreActivities/opportunityAttack.yml` |
| Short / Long Rest | 1 | faithful | Activities with time 1 hour / 8 hours; resources carry `sr:`. | `data/core/coreActivities/longRest.yml` |
| Conditions | 1 | restructured | No Condition nodes: conditions are enum values inside payloads; `*Advantage` Effects push the condition name onto `attributes.advantages`, `*Immunity` files do the same for immunities. | `data/core/advantages/` |
| Weapon Mastery (graze, slow, nick, cleave, push, topple, vex, sap) | 1 | simplified | Effects patch weapon activities by tag; no per-character "chosen weapons". | `data/core/coreExtras/masteryProperties.yml` |
| Spell slots 1-4, half / third / full caster, Pact Magic | 1 | restructured | Slots are Resources `levelNSpellSlot` quantified per caster Reference; half-caster level 1 is zero (drift). | `data/core/spellSlots/ data/core/spellcasting/` |

