# Schema v2: complete list of changed English sentences

Phase 3d-migrate, clusters 1 (narrative) and 2 (duration, action, cast), for owner review. Generated from the formatter golden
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
