# Schema v2: complete list of changed English sentences

Phase 3d-migrate, clusters 1 (narrative), 2 (duration, action, cast) and 3-5 (roll modifiers, damage reduction, restrictions, stat modifiers, damage timing, light, senses, defense, triggers, prompts), for owner review. Generated from the formatter golden
corpus (old baseline against current output) with `npx tsx tools/golden/sentenceDiff.mjs --all --lang en`. Counts are the
number of differing corpus values (base and ui variants, samples and debug-all-activities counted separately).
Cluster 1 (narrative) changes no English sentence.

## Finesse attacks render as melee (172 values, 27 sentences)

The `finesse` attack classification is a melee attack for display. The old text printed the raw classification.
Only the roll heading changes; the weapon name, bonus and reach or range are as before.

| Old | New | Count |
| --- | --- | --- |
| **Club.** _Finesse Attack Roll:_ +6, reach 5 feet. | **Club.** _Melee Attack Roll:_ +6, reach 5 feet. | 4 |
| **Club.** _Finesse Attack Roll:_ +7, reach 5 feet. | **Club.** _Melee Attack Roll:_ +7, reach 5 feet. | 6 |
| **Dagger.** _Finesse Attack Roll:_ +3, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +3, range 20 feet. | 20 |
| **Dagger.** _Finesse Attack Roll:_ +4, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +4, range 20 feet. | 28 |
| **Dagger.** _Finesse Attack Roll:_ +5, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +5, range 20 feet. | 14 |
| **Dagger.** _Finesse Attack Roll:_ +7, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +7, range 20 feet. | 10 |
| **Dagger.** _Finesse Attack Roll:_ +8, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +8, range 20 feet. | 10 |
| **Dagger.** _Finesse Attack Roll:_ +9, range 20 feet. | **Dagger.** _Melee Attack Roll:_ +9, range 20 feet. | 2 |
| **Psychic Blade.** _Finesse Attack Roll:_ +3, range 60 feet. | **Psychic Blade.** _Melee Attack Roll:_ +3, range 60 feet. | 2 |
| **Psychic Blade.** _Finesse Attack Roll:_ +8, range 60 feet. | **Psychic Blade.** _Melee Attack Roll:_ +8, range 60 feet. | 2 |
| **Quarterstaff.** _Finesse Attack Roll:_ +6, reach 5 feet. | **Quarterstaff.** _Melee Attack Roll:_ +6, reach 5 feet. | 4 |
| **Quarterstaff.** _Finesse Attack Roll:_ +7, reach 5 feet. | **Quarterstaff.** _Melee Attack Roll:_ +7, reach 5 feet. | 6 |
| **Rapier.** _Finesse Attack Roll:_ +3, reach 5 feet. | **Rapier.** _Melee Attack Roll:_ +3, reach 5 feet. | 2 |
| **Rapier.** _Finesse Attack Roll:_ +5, reach 5 feet. | **Rapier.** _Melee Attack Roll:_ +5, reach 5 feet. | 6 |
| **Rapier.** _Finesse Attack Roll:_ +7, reach 5 feet. | **Rapier.** _Melee Attack Roll:_ +7, reach 5 feet. | 6 |
| **Rapier.** _Finesse Attack Roll:_ +8, reach 5 feet. | **Rapier.** _Melee Attack Roll:_ +8, reach 5 feet. | 10 |
| **Rapier.** _Finesse Attack Roll:_ +9, reach 5 feet. | **Rapier.** _Melee Attack Roll:_ +9, reach 5 feet. | 2 |
| **Scimitar.** _Finesse Attack Roll:_ +3, reach 5 feet. | **Scimitar.** _Melee Attack Roll:_ +3, reach 5 feet. | 2 |
| **Scimitar.** _Finesse Attack Roll:_ +7, reach 5 feet. | **Scimitar.** _Melee Attack Roll:_ +7, reach 5 feet. | 4 |
| **Scimitar.** _Finesse Attack Roll:_ +8, reach 5 feet. | **Scimitar.** _Melee Attack Roll:_ +8, reach 5 feet. | 2 |
| **Shortsword.** _Finesse Attack Roll:_ +3, reach 5 feet. | **Shortsword.** _Melee Attack Roll:_ +3, reach 5 feet. | 2 |
| **Shortsword.** _Finesse Attack Roll:_ +5, reach 5 feet. | **Shortsword.** _Melee Attack Roll:_ +5, reach 5 feet. | 2 |
| **Shortsword.** _Finesse Attack Roll:_ +7, reach 5 feet. | **Shortsword.** _Melee Attack Roll:_ +7, reach 5 feet. | 8 |
| **Shortsword.** _Finesse Attack Roll:_ +8, reach 5 feet. | **Shortsword.** _Melee Attack Roll:_ +8, reach 5 feet. | 4 |
| **Whip.** _Finesse Attack Roll:_ +3, reach 5 feet. | **Whip.** _Melee Attack Roll:_ +3, reach 5 feet. | 2 |
| _Finesse Attack Roll:_ +6, reach 5 feet. | _Melee Attack Roll:_ +6, reach 5 feet. | 4 |
| _Finesse Attack Roll:_ +7, reach 5 feet. | _Melee Attack Roll:_ +7, reach 5 feet. | 8 |

## Other sentences (61 values, 17 sentences)

- [4x] old: **Blessing of Moonlight.** You cast Moonbeam and glow faintly shedding Dim Light in a 5-foot radius.
  new: **Blessing of Moonlight.** You cast Moonbeam, and glow faintly shedding Dim Light in a 5-foot radius.
- [3x] old: The spirit makes 2 Claw attacks.
  new: The spirit makes two Claw attacks.
- [2x] old: The spirit makes 2 Crystal Strike attacks.
  new: The spirit makes two Crystal Strike attacks.
- [2x] old: The spirit makes 2 Deathly Touch attacks.
  new: The spirit makes two Deathly Touch attacks.
- [2x] old: The spirit makes 2 Ectoplasmic Splash attacks.
  new: The spirit makes two Ectoplasmic Splash attacks.
- [2x] old: The spirit makes 2 Ephemeral Ray attacks.
  new: The spirit makes two Ephemeral Ray attacks.
- [3x] old: The spirit makes 2 Eye Ray attacks.
  new: The spirit makes two Eye Ray attacks.
- [9x] old: The spirit makes 2 Fey Blade attacks.
  new: The spirit makes two Fey Blade attacks.
- [2x] old: The spirit makes 2 Grave Bolt attacks.
  new: The spirit makes two Grave Bolt attacks.
- [3x] old: The spirit makes 2 Psychic Slam attacks.
  new: The spirit makes two Psychic Slam attacks.
- [12x] old: The spirit makes 2 Rend attacks.
  new: The spirit makes two Rend attacks.
- [2x] old: The spirit makes 2 Rotting Claw attacks.
  new: The spirit makes two Rotting Claw attacks.
- [7x] old: The spirit makes 2 Slam attacks.
  new: The spirit makes two Slam attacks.
- [2x] old: Until the end of your next turn, any creature that hits the target with a melee attack roll takes 1d$(attributes.bardicDie) Force damage.
  new: Any creature that hits the target with a melee attack roll takes 1d$(attributes.bardicDie) Force damage until the end of your next turn.
- [2x] old: Until the end of your next turn, any creature that hits the target with a melee attack roll takes 1d8 Force damage.
  new: Any creature that hits the target with a melee attack roll takes 1d8 Force damage until the end of your next turn.
- [2x] old: _Response:_ You gain a 1d$(attributes.psiDice) to your AC until the start of your next turn.
  new: _Response:_ You gain 1d$(attributes.psiDice) to your AC until the start of your next turn.
- [2x] old: _Response:_ You gain a 1d8 to your AC until the start of your next turn.
  new: _Response:_ You gain 1d8 to your AC until the start of your next turn.

## Reasons

- "makes 2 X attacks" becomes "makes two X attacks": counts 0 to 10 are written as words in both languages (structured `action` payload).
- A leading "Until the end of your next turn, ..." becomes a trailing duration phrase: durations are structured (`duration`) and render after the clause.
- "You gain a 1d8 to your AC" becomes "You gain 1d8 to your AC": the stray article is dropped by the normalized wording.
- Blessing of Moonlight: the compound sentence is split into a `cast` payload and a text payload, joined with ", and".

## Clusters 3-5: changed sentences (53 groups)

Each group is one activity; `-` is the old sentence, `+` the new one (sentence-level diff from `npx tsx tools/golden/sentenceDiff.mjs --lang en`
against the cluster 2 baseline). Rationale per change is in `tests/golden/divergences.md`.

```
en rage
  - **Rage.** You gain Resistance to Bludgeoning, Piercing, and Slashing damage, add $(formatBonus(attributes.rageDamage)) to Strength-based attack damage, and gain Advantage on Strength checks and Strength saving throws.
  + **Rage.** You gain Resistance to Bludgeoning, Piercing, and Slashing damage, add $(formatBonus(attributes.rageDamage)) to Strength-based damage rolls, and have Advantage on Strength checks and Strength saving throws.
en recklessAttack
  - **Reckless Attack.** You gain Advantage on Strength-based attack rolls until the start of your next turn, and attack rolls against you have Advantage until the start of your next turn.
  + **Reckless Attack.** You have Advantage on Strength-based attack rolls until the start of your next turn, and attack rolls against you have Advantage until the start of your next turn.
en graspingShot
  - **Grasping Shot.** When you hit a creature with an attack, the target takes 2d6 Slashing damage, and has its Speed reduced by 10 feet, and takes 2d6 Slashing damage the first time it moves on a turn without teleporting.
  + **Grasping Shot.** When you hit a creature with an attack, the target takes 2d6 Slashing damage and has its Speed reduced by 10 feet, and takes 2d6 Slashing damage the first time it moves on a turn without teleporting.
en feintingAttack
  - **Feinting Attack.** You have Advantage on your next attack roll.
  - If that attack hits, add 1d$(attributes.superiorityDie) to the attack's damage roll.
  + **Feinting Attack.** You have Advantage on your next attack roll, and if that attack hits, add 1d$(attributes.superiorityDie) to the attack's damage roll.
en bolsteringPrecognition
  - **Bolstering Precognition.** When you cast a spell, one creature within 60 feet adds 1d$(attributes.psiDice) to the next D20 Test the target makes until the end of your next turn.
  + **Bolstering Precognition.** When you cast a spell, one creature within 60 feet adds 1d$(attributes.psiDice) to its next D20 Test until the end of your next turn.
en stunningStrike
  - _Success:_ Attack rolls against the target have Advantage, and the target's Speed is halved until the start of your next turn.
  + _Success:_ The target has its Speed halved until the start of your next turn, and attack rolls against the target have Advantage.
en uncannyDodge
  - _Response:_ You halve the attack's damage against you (round down).
  + _Response:_ You halve the attack's damage (round down).
en experimentalElixir
  - **Experimental Elixir.** When you finish a Long Rest, roll 1d6 to determine the effect:
  - The target gains a +10 bonus to Speed feet.
  - Drinker gains a Fly Speed of 10 feet.
  + **Experimental Elixir.** _Condition:_ When you finish a Long Rest.
  + Roll 1d6 to determine the effect:
  + The target has its Speed increased by 10 feet.
  + The target gains a Fly Speed of 10 feet.
en adventurersAtlas
  - **Adventurer's Atlas.** When you long rest, the target adds 1d4 to the initiative, and knows the location of all other map holders on the same plane and can the target them with spells regardless of sight or cover within range.
  + **Adventurer's Atlas.** When you long rest, the target adds 1d4 to the initiative and knows the location of all other map holders on the same plane and can the target them with spells regardless of sight or cover within range.
en spiritualProtectors
  - **Spiritual Protectors.** _Condition:_ while Raging, when you hit a creature with a weapon or Unarmed Strike.
  + **Spiritual Protectors.** _Condition:_ While Raging, when you hit a creature with a weapon or Unarmed Strike.
en spiritShield
  - **Spirit Shield.** _Trigger:_ while Raging, when a creature takes damage.
  + **Spirit Shield.** _Trigger:_ While Raging, when a creature takes damage.
en lunarVitality
  - The target gains a +10 bonus to Speed feet until the end of its next turn.
  + The target has its Speed increased by 10 feet until the end of its next turn.
en blessingOfMoonlight
  - **Blessing of Moonlight.** You cast Moonbeam, and glow faintly shedding Dim Light in a 5-foot radius.
  + **Blessing of Moonlight.** You cast Moonbeam and glow faintly shedding Dim Light in a 5-foot radius.
en spiritChanneling
  - One creature within 30 feet gains 1d$(attributes.bardicDie)+8 Temporary Hit Points, and gains a +10 bonus to Speed feet.
  + One creature within 30 feet gains 1d$(attributes.bardicDie)+8 Temporary Hit Points, and has its Speed increased by 10 feet.
en unfetteredMindTelepathy
  - **Unfettered Mind.** Up to 1 creature within 60 feet gains telepathy to simultaneously contact up to 1 creatures.
  + **Unfettered Mind.** Up to 1 creature within 60 feet gains telepathy to simultaneously contact up to 1 creature.
en shadowStep
  - **Shadow Step.** You teleport up to 60 feet to an unoccupied space in Dim Light or Darkness, and gain Advantage on your next melee attack before the end of the current turn.
  + **Shadow Step.** You teleport up to 60 feet to an unoccupied space in Dim Light or Darkness and gain Advantage on your next melee attack before the end of the current turn.
en envenomWeapon
  - **Envenom Weapon.** _Condition:_ When you hit a creature with an attack. choose one of the following:
  - The target's Speed is halved until the start of your next turn, and the target can't take Reactions, and can take either an action or a Bonus Action on its turn, not both.
  + **Envenom Weapon.** _Condition:_ When you hit a creature with an attack.
  + Choose one of the following:
  + The target has its Speed halved and can't take Reactions or take both an action and a Bonus Action on its turn until the start of your next turn.
en elementalSmite
  - You teleport to an unoccupied space within 30 feet and gain Resistance to Bludgeoning, Piercing, and Slashing damage, and Immunity to the Grappled, Prone, and Restrained conditions until the end of your next turn.
  + You teleport up to 30 feet to an unoccupied space you can see, gain Resistance to Bludgeoning, Piercing, and Slashing damage, and gain Immunity to the Grappled, Prone, and Restrained conditions until the end of your next turn.
en temporalGlitch
  - **Temporal Glitch.** _Trigger:_ When you or a creature you can see fail a saving throw.
  + **Temporal Glitch.** _Trigger:_ When you or a creature within 30 feet fail a saving throw.
en bulwarkMind
  - **Bulwark Mind.** You gain Resistance to Psychic damage, and add 1d$(attributes.psiDice) to Intelligence, Wisdom, and Charisma saving throws.
  + **Bulwark Mind.** You gain Resistance to Psychic damage and add 1d$(attributes.psiDice) to Intelligence, Wisdom, and Charisma saving throws.
en dreadAmbusherLeap
  - **Ambusher's Leap.** You increase your Speed by 10 feet until the end of this turn.
  + **Ambusher's Leap.** Your Speed increases by 10 feet until the end of the current turn.
en celestialRevelation
  - You shed Bright Light in a 10-foot radius and Dim Light for 10 feet; at the end of each turn, each creature within 10 feet takes 3 Radiant damage, and once per turn deal 3 extra Radiant damage.
  + You shed Bright Light in a 10-foot radius and Dim Light for an additional 10 feet, and at the end of each turn, each creature within 10 feet takes 3 Radiant damage, and once per turn deal 3 extra Radiant damage.
en frostsChill
  - **Frost's Chill.** When you hit a creature with an attack, the target takes 1d6 Cold damage, and the target has its Speed reduced by 10 feet.
  + **Frost's Chill.** When you hit a creature with an attack, the target takes 1d6 Cold damage, and the target has its Speed reduced by 10 feet until the start of your next turn.
en chillTouch
  - _Hit:_ 2d10 Necrotic damage, and the target cannot regain hit points until the end of your next turn.
  + _Hit:_ 2d10 Necrotic damage, and the target can't regain Hit Points until the end of your next turn.
en shockingGrasp
  - _Hit:_ 2d8 Lightning damage, and the target cannot make Opportunity Attacks until the start of its next turn.
  + _Hit:_ 2d8 Lightning damage, and the target can't make Opportunity Attacks until the start of its next turn.
en starryWisp
  - _Hit:_ 2d8 Radiant damage, and until the end of your next turn, the target emits Dim Light in a 10-foot radius and can't benefit from the Invisible condition.
  + _Hit:_ 2d8 Radiant damage, and the target sheds Dim Light in a 10-foot radius and can't benefit from the Invisible condition until the end of your next turn.
en armsOfHadar
  - _Failure:_ 2d6 Necrotic damage, and each target can't take reactions until the start of its next turn.
  + _Failure:_ 2d6 Necrotic damage, and each target can't take Reactions until the start of its next turn.
en armsOfHadar
  - _Failure:_ 3d6 Necrotic damage, and each target can't take reactions until the start of its next turn.
  + _Failure:_ 3d6 Necrotic damage, and each target can't take Reactions until the start of its next turn.
en armsOfHadar
  - _Failure:_ 4d6 Necrotic damage, and each target can't take reactions until the start of its next turn.
  + _Failure:_ 4d6 Necrotic damage, and each target can't take Reactions until the start of its next turn.
en armsOfHadar
  - _Failure:_ 5d6 Necrotic damage, and each target can't take reactions until the start of its next turn.
  + _Failure:_ 5d6 Necrotic damage, and each target can't take Reactions until the start of its next turn.
en armsOfHadar
  - _Failure:_ 6d6 Necrotic damage, and each target can't take reactions until the start of its next turn.
  + _Failure:_ 6d6 Necrotic damage, and each target can't take Reactions until the start of its next turn.
en compelledDuel
  - _Failure:_ The target has Disadvantage on attack rolls against creatures other than you.
  + _Failure:_ The target has Disadvantage on attack rolls against targets other than you.
en ensnaringStrike
  - _Failure:_ The target has the Restrained condition (escape DC 17), and takes 1d6 Piercing damage at start of its turn.
  + _Failure:_ The target has the Restrained condition (escape DC 17) and takes 1d6 Piercing damage at the start of each of its turns.
en heroism
  - **Heroism.** One creature you touch has Immunity to the Frightened condition, and gains 6 Temporary Hit Points at the start of each of its turns.
  + **Heroism.** One creature you touch has Immunity to the Frightened condition and gains 6 Temporary Hit Points at the start of each of its turns.
en longstrider
  - **Longstrider.** One creature you touch gains a +10 bonus to Speed feet.
  + **Longstrider.** One creature you touch has its Speed increased by 10 feet.
en crownOfMadness
  - _Failure:_ The target has the Charmed condition (repeats save at end of each turn), and must use its action before moving to make a melee attack against a creature you choose.
  + _Failure:_ The target has the Charmed condition (repeats save at end of each turn) and must use its action before moving to make a melee attack against a creature you choose.
en mindSpike
  - _Failure:_ 3d8 Psychic damage, and you always know the target's location for the duration.
  + _Failure:_ 3d8 Psychic damage, and you know the target's location.
en mindSpike
  - _Failure:_ 4d8 Psychic damage, and you always know the target's location for the duration.
  + _Failure:_ 4d8 Psychic damage, and you know the target's location.
en mindSpike
  - _Failure:_ 5d8 Psychic damage, and you always know the target's location for the duration.
  + _Failure:_ 5d8 Psychic damage, and you know the target's location.
en mindSpike
  - _Failure:_ 6d8 Psychic damage, and you always know the target's location for the duration.
  + _Failure:_ 6d8 Psychic damage, and you know the target's location.
en phantasmalForce
  - _Failure:_ The target has the Charmed condition, and treats a phantasmal illusion as real and takes 2d8 Psychic damage on each of its turns if the phantasm is dangerous.
  + _Failure:_ The target has the Charmed condition and treats a phantasmal illusion as real and takes 2d8 Psychic damage on each of its turns if the phantasm is dangerous.
en shiningSmite
  - _Failure:_ The target sheds Bright Light in a 5-foot radius, attack rolls against it have Advantage, and it can't benefit from the Invisible condition.
  + _Failure:_ The target sheds Bright Light in a 5-foot radius and can't benefit from the Invisible condition, and attack rolls against the target have Advantage.
en suggestion
  - _Failure:_ The target has the Charmed condition, and pursues your suggested course of activity to the best of its ability.
  + _Failure:_ The target has the Charmed condition and pursues your suggested course of activity to the best of its ability.
en wardingBond
  - **Warding Bond.** One creature you touch gains a +1 bonus to AC, and gains +1 to saves, Resistance to all damage, and you take the same amount of damage whenever it takes damage.
  + **Warding Bond.** One creature you touch gains a +1 bonus to AC and gains +1 to saves, Resistance to all damage, and you take the same amount of damage whenever it takes damage.
en zoneOfTruth
  - _Failure:_ The target can't speak a deliberate lie.
  + _Failure:_ The target can't knowingly tell a lie.
en enemiesAbound
  - _Failure:_ The target has the Charmed condition (repeats save whenever it takes damage), and regards all creatures it can see as enemies.
  + _Failure:_ The target has the Charmed condition (repeats save whenever it takes damage) and regards all creatures it can see as enemies.
en fear
  - _Failure:_ Each target has the Frightened condition (break_line_of_sight), and must drop whatever it is holding and flee.
  + _Failure:_ Each target has the Frightened condition (break_line_of_sight) and must drop whatever it is holding and flee.
en haste
  - **Haste.** One creature within 30 feet gains a +2 bonus to AC, and speed is doubled, gains Advantage on Dex saves, and gets an additional action on each turn.
  + **Haste.** One creature within 30 feet gains a +2 bonus to AC, has its Speed doubled, and has Advantage on Dexterity saving throws and gets an additional action on each turn.
en slow
  - _Failure:_ Each target has its AC reduced by 2, and speed is halved, has -2 to Dex saves, and can't use reactions or take both action and Bonus Action on a turn.
  + _Failure:_ Each target has its AC reduced by 2, has its Speed halved, subtracts 2 from Dexterity saving throws, and can't take Reactions or take both an action and a Bonus Action on its turn.
en stinkingCloud
  - _Failure:_ The target has the Poisoned condition, and can't take an action or bonus action on its turn.
  + _Failure:_ The target has the Poisoned condition and can't take an action or a Bonus Action on its turn.
en charmMonster
  - _Failure:_ The target has the Charmed condition (ends if the target takes damage), and ends early if you or your allies damage the target.
  + _Failure:_ The target has the Charmed condition (ends if the target takes damage) and ends early if you or your allies damage the target.
en vitriolicSphere
  - _Failure:_ 10d4 Acid damage, and each target takes an additional 5d4 Acid damage at the end of its next turn.
  + _Failure:_ 10d4 Acid damage, and each target takes an extra 5d4 Acid damage at the end of its next turn.
en vitriolicSphere
  - _Failure:_ 12d4 Acid damage, and each target takes an additional 5d4 Acid damage at the end of its next turn.
  + _Failure:_ 12d4 Acid damage, and each target takes an extra 5d4 Acid damage at the end of its next turn.

53 changed sentence group(s)
```

## PM review fix (after clusters 3–5)

en mindSpike
  - _Failure:_ 3d8 Psychic damage, and you know the target's location.
  + _Failure:_ 3d8 Psychic damage, and you know the target's location for the duration.
(restores the meaning lost in cluster 4 via `duration: { while: spellDuration }`; ES "mientras dure el conjuro". Same at every upcast level.)

## Owner review

All EN and ES changes listed in this file and in `tests/golden/divergences.md` (3a-drift, schema v2 clusters 1–5) were approved by the owner.
