# Pattern library: natural-language rule to schema

Part of the [authoring docs](README.md). Each pattern gives: the 5e
phrasing it recognises, the decision, a real example from `data/` (path
plus excerpt), variants, and anti-patterns. Field details are in
[schema-reference.md](schema-reference.md) and
[mechanic-reference.md](mechanic-reference.md).

Excerpts are trimmed but not altered. A path in brackets is repo-relative.

How to use this file: for each feature in the source, find the phrasing
that matches, apply the decision, copy the structure. The last section
(P70 onward) covers what to do when nothing matches. Index:

| Group | Patterns |
| --- | --- |
| Class and level skeleton | P1-P10 |
| Scaling | P11-P14 |
| Resources and recovery | P15-P21 |
| Spellcasting | P22-P33 |
| Passive numbers and flags | P34-P47 |
| Activities with mechanics | P48-P62 |
| Choices and options | P63-P70 |
| Species, background, feats | P71-P76 |
| Companions and statblocks | P77-P81 |
| Limits of schematization | P82-P86 |

---

## Class and level skeleton

### P1. Class folder

- Phrasing: any class entry ("Fighter", "Core Fighter Traits" table).
- Decision: one Folder per class, `tags: [class]`, one file in
  `data/classes/<class>.yml`, id = filename.
- Example [data/classes/fighter.yml]:
  ```yaml
  id: fighter
  name: Fighter
  description: Unmatched martial experts skilled with every weapon and armor...
  tags:
    - class
  type: Folder
  children: [...]
  ```
- Variants: subclasses are separate files under
  `data/classes/subclasses/<class>/` (P9); options the class chooses from
  live under `data/classes/classOptions/<class>/<group>/`.
- Anti-pattern: dumping the "Core Traits" table into a Trait. The table's
  rows become separate nodes (P2-P5). `fighter.yml` has a dangling
  `- id: CoreFighterTraits` child with no type: do not copy it.

### P2. Hit die

- Phrasing: "Hit Point Die: D10 per Fighter level".
- Decision: Attribute `hitDie` with the die size. The hit-dice pool and HP
  formula are in `data/base.yml`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: hitDie
    type: Attribute
    value: 10
  ```

### P3. Saving throw proficiencies

- Phrasing: "Saving Throw Proficiencies: Strength and Constitution".
- Decision: a Reference to the `<ability>Save` nodes in `data/core/saves/`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - type: Reference
    value:
      - strSave
      - conSave
  ```
- Note: Wizard writes the same thing as `intSave`, `wisSave`.

### P4. Armor and weapon training

- Phrasing: "Weapon Proficiencies: Simple and Martial weapons. Armor
  Training: Light, Medium, Heavy armor and Shield".
- Decision: a Reference to the training nodes
  (`simpleWeaponProficiency`, `martialWeaponProficiency`,
  `lightArmorTraining`, `mediumArmorTraining`, `heavyArmorTraining`,
  `shieldTraining`).
- Example [data/classes/fighter.yml]:
  ```yaml
  - type: Reference
    value:
      - simpleWeaponProficiency
      - martialWeaponProficiency
      - lightArmorTraining
      - mediumArmorTraining
      - heavyArmorTraining
      - shieldTraining
  ```
- Edge: `simpleWeaponProficiency` is on the compiler's known-issue list (it
  resolves to a warning); do not "fix" it by creating a duplicate.

### P5. Skill proficiency: choose N from a list

- Phrasing: "Skill Proficiencies: Choose 2: Acrobatics, Animal Handling..."
- Decision: a Slot, `quantity` N, `target` = the allowed proficiency ids
  joined by `OR`. Each id is `<skill>Proficiency`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: fighterskillproficiencies
    type: Slot
    name: Fighter Skill Proficiencies
    quantity: 2
    target: acrobaticsProficiency OR animalHandlingProficiency OR athleticsProficiency OR ...
  ```
- Variants: "choose one skill you lack" is the same Slot (an already-owned
  option is excluded). Register the Slot id in `SLOT_STEPS`.
- Anti-pattern: a `tags:`-based query for the whole skill list. The
  explicit OR list is the project convention and survives the class
  having a restricted list.

### P6. Subclass choice at level N

- Phrasing: "Fighter Subclass (level 3)".
- Decision: a Slot gated by level, `target: <class>Subclass`. Subclass
  folders tag themselves `<class>Subclass`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: fighterSubclass
    name: Fighter Subclass
    condition: $(meta.level >= 3)
    type: Slot
    target: fighterSubclass
  ```
- Edge: the Slot id must be registered under the subclass step in
  `steps.ts` and the artwork file is `public/subclass/<cleanedid>.webp`.

### P7. Feat / Ability Score Improvement at levels 4, 6, 8

- Phrasing: "Ability Score Improvement" / "feat" at level 4 (and 6, 8 for
  Fighter).
- Decision: one Slot per level, `target: feat`, `condition: $(meta.level >=
  N)`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: level6feat
    name: Level 6 Feat
    type: Slot
    condition: $(meta.level >= 6)
    quantity: 1
    target: feat
  ```
- Variants: the ASI feat itself is data (P44).

### P8. Fighting style or class "option from a list" at level 1

- Phrasing: "You gain a Fighting Style feat of your choice".
- Decision: Slot with the group tag; add `OR` for class-specific extras.
  Fighter: `fightingStyle OR arcaneWarrior`; Paladin: `fightingStyle OR
  blessedWarrior`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: fightingStyle
    name: Fighting Style
    type: Slot
    target: fightingStyle OR arcaneWarrior
  ```
- Edge: a second grant later is a second Slot with its own id
  (Champion's `additionalFightingStyle`, P10).

### P9. Subclass folder layout

- Phrasing: any subclass.
- Decision: Folder tagged `<class>Subclass`. Features at the subclass's
  first level need no `condition` (the folder is only chosen from level
  3). Later features carry `condition: $(meta.level >= N)`.
- Example [data/classes/subclasses/fighter/champion.yml]:
  ```yaml
  - id: improvedCritical
    name: Improved Critical
    type: Trait
    description: You score a Critical Hit on a roll of 19 or 20. Then, you can move $(Math.floor(attributes.movement.walk / 2)) feet.
    condition: $(meta.level >= 3)
  ```
  (This one does carry a redundant condition; both styles exist.)
- Variants: one file per subclass; options go in
  `data/classes/classOptions/<class>/<subclass-or-group>/`.

### P10. Gain the same choice again at a higher level

- Phrasing: "Additional Fighting Style (level 7)".
- Decision: a new Slot, new id, same target, level condition.
- Example [data/classes/subclasses/fighter/champion.yml]:
  ```yaml
  - id: additionalFightingStyle
    name: Additional Fighting Style
    type: Slot
    target: fightingStyle OR arcaneWarrior
    condition: $(meta.level >= 7)
    quantity: 1
  ```
- Anti-pattern: bumping `quantity` of the original Slot with a
  `progression`. It works, but the builder then shows one undifferentiated
  list; separate ids give separate labelled steps.

---

## Scaling

### P11. Per-level table values: `progression`

- Phrasing: "The number in the table column: 1, 1, 2, 2, 3, 3, 4, 4".
- Decision: `$(progression(...))` with exactly 8 values (levels 1 to 8).
- Example [data/classes/rogue.yml]:
  ```yaml
  - id: sneakAttackDice
    type: Attribute
    value: $(progression(1, 1, 2, 2, 3, 3, 4, 4))
  ```
- Edge: `progression` returns 0 for a 0, which is how "starts at level 2"
  is written (P12). Missing values past the end repeat the last one.
- Anti-pattern: a chain of ternaries for a table column.

### P12. Feature that starts later

- Phrasing: "At level 2 you gain ... " with a numeric pool.
- Decision: either give the Resource a leading 0 in `progression` or add
  `condition: $(meta.level >= N)`. The data does both together on
  features that also have text; a leading 0 alone suffices for a pure
  number.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: actionSurge
    type: Resource
    condition: $(meta.level >= 2)
    name: Action Surge
    quantity: $(progression(0, 1, 1, 1, 1, 1, 1, 1))
    sr: all
  ```

### P13. Step threshold: ternary

- Phrasing: "increases to 5 at level 7" (one step, not a table).
- Decision: `$(meta.level >= 7 ? 5 : 4)`.
- Example [data/classes/subclasses/fighter/battleMaster.yml]:
  ```yaml
  - id: superiorityDice
    name: Combat Superiority
    type: Resource
    quantity: '$(meta.level >= 7 ? 5 : 4)'
    sr: all
  ```
- Also on counts of dice: Breath Weapon `count: "$(meta.level >= 5 ? 2 : 1)"`
  [data/species/dragonborn.yml].

### P14. Proficiency-bonus scaling

- Phrasing: "a number of times equal to your Proficiency Bonus", "add your
  Proficiency Bonus".
- Decision: `$(attributes.prof)`. The base formula is
  `Math.floor(1 + (meta.level + 3) / 4)` in `data/base.yml`.
- Example [data/species/dragonborn.yml]:
  ```yaml
  - id: breathWeapon
    type: Resource
    name: Breath Weapon
    quantity: $(attributes.prof)
    sr: 0
  ```
- Variants: an ability modifier with a floor of 1
  (`$(Math.max(1, stats.cha.mod))`, Careful Spell).

---

## Resources and recovery

### P15. Long-rest uses

- Phrasing: "once per Long Rest", "regain all expended uses when you
  finish a Long Rest".
- Decision: Resource with no `sr`. The Activity points at it with
  `resource: <id>`.
- Example [data/classes/paladin.yml]:
  ```yaml
  - id: layOnHands
    type: Resource
    name: Lay On Hands
    quantity: $(meta.level)
  ```
  (A pool whose size is a number of points, not "uses".)

### P16. Short- or long-rest recovery

- Phrasing: "You regain all expended uses when you finish a Short or Long
  Rest".
- Decision: `sr: all`.
- Example [data/classes/fighter.yml] Action Surge (see P12).

### P17. N uses regained on a short rest

- Phrasing: "You regain one expended use when you finish a Short Rest".
- Decision: `sr: 1` (any N).
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: secondWind
    name: Second Wind
    type: Resource
    quantity: $(progression(2, 2, 2, 3, 3, 3, 3, 3))
    sr: 1
  ```
- Edge: the sheet labels this "SR: 1".

### P18. Shared pool with per-use cost

- Phrasing: "spend 1 Focus Point", "costs 2 Sorcery Points".
- Decision: one Resource; each Activity writes `resource: <N> <id>`.
- Example [data/classes/monk.yml]:
  ```yaml
  - id: flurryOfBlows
    type: Activity
    resource: 1 focusPoints
  ```
  [data/classes/classOptions/sorcerer/metamagic/quickenedSpell.yml] uses
  `resource: 2 sorceryPoints`.
- Anti-pattern: a separate Resource per option.

### P19. An Activity that spends another feature's uses

- Phrasing: "You can expend a use of Second Wind to ...".
- Decision: `resource:` names the other Resource.
- Example [data/classes/fighter.yml] Tactical Mind: `resource:
  secondWind`, `time: free action`.

### P20. Innate casting once per long rest

- Phrasing: "You can cast Faerie Fire once per Long Rest without a spell
  slot".
- Decision: Reference the spell with `overwrite: {resource: limited}`.
- Example [data/species/elf/drow.yml]:
  ```yaml
  - type: Reference
    target: faerieFire
    condition: $(meta.level >= 3)
    overwrite:
      resource: limited
  ```
- Variants: the same overwrite on a Slot makes every spell it fills
  limited (the Magic Initiate feat does this).

### P21. At-will spell grant

- Phrasing: "You can cast Mage Armor on yourself at will, without
  expending a spell slot".
- Decision: Reference with `overwrite: {resource: null}`.
- Example [data/classes/classOptions/warlock/invocations/armorOfShadows.yml]:
  ```yaml
  type: Folder
  children:
    - type: Reference
      target: mageArmor
      overwrite:
        resource: null
  ```

---

## Spellcasting

### P22. Caster scaffold

- Phrasing: "Spellcasting (full / half / third caster); Spellcasting
  Ability: Intelligence".
- Decision: two References: a progression folder and an ability folder.
- Example [data/classes/wizard.yml]:
  ```yaml
  - type: Reference
    target:
      - fullCaster
      - intCaster
  ```
  Paladin uses `halfCaster` + `chaCaster` [data/classes/paladin.yml].
- Edge: ability folders exist for Int, Wis, Cha and `chooseCaster`
  (best of the three). Warlock's spell slots are Pact Magic (P24).

### P23. Cantrips known

- Phrasing: "You know 3 cantrips (4 at level 4)".
- Decision: Slot `target: cantrip AND <class>`, quantity ternary or
  progression.
- Example [data/classes/wizard.yml]:
  ```yaml
  - type: Slot
    name: Wizard Cantrips
    id: wizardCantrips
    target: cantrip AND wizard
    quantity: '$(meta.level >= 4 ? 4 : 3)'
  ```

### P24. Pact Magic

- Phrasing: "Pact Magic: slots all of the same level, regained on a Short
  Rest".
- Decision: a Resource `pactMagicSpellSlot` with `sr: all`, and an
  explicit `maxSpellLevel` Attribute.
- Example [data/classes/warlock.yml]:
  ```yaml
  - type: Resource
    id: pactMagicSpellSlot
    name: Pact Magic Spell Slot
    quantity: '$(meta.level >= 2 ? 2 : 1)'
    sr: all
  ```
  `maxSpellLevel` is `Math.ceil(meta.level / 2)` there.
- Edge: Warlock spells upcast from the Pact slot level, not by choosing
  a higher slot (renderer rule).

### P25. Prepared spells known with a level cap

- Phrasing: "You prepare 4 spells ... from the Wizard spell list; the
  highest spell level you can prepare is limited by your slots".
- Decision: Slot with a dynamic query that excludes levels above
  `maxLevel`, `variables.maxLevel: $(attributes.maxSpellLevel)`, and
  `quantity: $(progression(...))`.
- Example [data/classes/wizard.yml] (abridged):
  ```yaml
  - type: Slot
    name: Wizard Prepared Spells
    id: wizardPreparedSpells
    target: 'wizard NOT cantrip $(local.maxLevel < 9 ? ''NOT level9Spell'' : '''') ... $(local.maxLevel < 2 ? ''NOT level2Spell'' : '''')'
    variables:
      maxLevel: '$(attributes.maxSpellLevel)'
    quantity: $(progression(4, 5, 6, 7, 9, 10, 11, 12))
  ```
- Edge: the tag is `level2Spell`; the cap lists only levels the class
  can reach. Because the level cap here is 8 and no 5e class reaches
  level 6 spells before level 11, the lines for levels 6 to 9 are dead but
  harmless (data/review E3).
- Anti-pattern: hand-listing every spell id.

### P26. Spell lists belong to the spell

- Phrasing: "Fireball: Sorcerer, Wizard" (spell list tables).
- Decision: the spell's `tags` include class names. A class's Slot
  queries by that tag. No list lives in the class file.
- Example [data/spells/level2Spells/mistyStep.yml]:
  ```yaml
  tags:
    - level2Spell
    - conjuration
    - sorcerer
    - warlock
    - wizard
  ```

### P27. Always-prepared (domain / oath / circle) spells

- Phrasing: "Oath spells: Protection from Evil and Good, Shield of Faith
  (level 3); Aid, Zone of Truth (level 5)".
- Decision: References to the spell ids, gated by level.
- Example [data/classes/subclasses/paladin/oathOfDevotion.yml]:
  ```yaml
  - type: Reference
    target:
      - aid
      - zoneOfTruth
    condition: $(meta.level >= 5)
  ```
  The first pair has no condition (subclass starts at 3).

### P28. Spell attack with a rider and upcast

- Phrasing: "Make a ranged spell attack. On a hit, 4d6 Radiant damage and
  the next attack against it has Advantage. Higher level: +1d6 per slot
  level above 1".
- Decision: `pattern: attack`, `hit` as a list (damage then rider),
  `upcast.modifications` with a bracket path into the list, `resource:
  levelNSpellSlot`, `extra:` for the "Using a Higher-Level Spell Slot"
  text.
- Example [data/spells/level1Spells/guidingBolt.yml]:
  ```yaml
  mechanic:
    pattern: attack
    attack: {classification: ranged, type: spell, bonus: $(attributes.spellcasting.attack)}
    target: {type: single, range: $(range)}
    hit:
      - {type: damage, dice: {count: 4, sides: 6}, damageType: radiant}
      - {type: rollModifier, modifierType: attacksAgainstAdvantage, targetRolls: attack}
    upcast:
      resourceStep: 1
      modifications:
        - {path: 'hit[0].dice.count', add: 1}
  ```
  (written in block style in the file; compacted here)
- Renders (Guiding Bolt): `_Ranged Attack Roll:_ +9, range 120 feet. _Hit:_
  4d6 Radiant damage ... _Duration:_ 1 round. _Upcast:_ +1d6 Radiant
  damage.`

### P29. Cantrip that scales with level

- Phrasing: "The damage increases by 1d10 at levels 5, 11, 17".
- Decision: put the step in the dice count with a ternary on `meta.level`
  (levels 5 only below the cap).
- Example: same technique as Breath Weapon `count: "$(meta.level >= 5 ?
  2 : 1)"` [data/species/dragonborn.yml].

### P30. Concentration and longer durations

- Phrasing: "Concentration, up to 1 hour".
- Decision: Activity `duration: concentration, up to 1 hour`.
- Example [data/spells/level1Spells/hex.yml]:
  ```yaml
  duration: concentration, up to 1 hour
  mechanic:
    pattern: automatic
    target: {type: single, range: $(range)}
    text: your attacks deal an extra 1d6 Necrotic damage to the target
    upcast:
      resourceStep: 1
      display:
        label: "longer Concentration (level 2: up to 4 hours, ...)"
  ```
- Renders: `_Concentration:_ Up to 1 hour`. Add the tag `ritual` for ritual
  spells.

### P31. Teleport

- Phrasing: "you teleport up to 30 feet to an unoccupied space you can
  see".
- Decision: `type: teleport`, `distance`.
- Example [data/spells/level2Spells/mistyStep.yml]:
  ```yaml
  mechanic:
    pattern: automatic
    target: {type: self, range: $(range)}
    payloads:
      - {type: teleport, distance: 30}
  ```

### P32. Spell that sets a stat

- Phrasing: "Your AC becomes 13 plus your Dexterity modifier".
- Decision: `statModifier` with `stat: ac`, `operation: set`, a numeric
  `value: $(13 + stats.dex.mod)`.
- Example [data/spells/level1Spells/mageArmor.yml] uses the prose value
  `13 plus its Dexterity modifier`. That renders but is not
  machine-readable: prefer the expression form.
- Anti-pattern: putting an AC Effect on the spell. The Activity is a
  prompt for a temporary state; the sheet does not apply it.

### P33. Invocation / feature that changes an existing spell

- Phrasing: "Agonizing Blast: add your Charisma modifier to the damage of
  Eldritch Blast".
- Decision: an Effect that targets the spell's mechanic path with `add`.
- Example [data/classes/classOptions/warlock/invocations/agonizingBlast.yml]:
  ```yaml
  type: Effect
  target: activities[id=eldritchBlast].mechanic.hit.dice.bonus
  operation: add
  condition: $(meta.level >= 2)
  value: $(stats.cha.mod)
  ```
- Variants: P60 (push a payload).

---

## Passive numbers and flags

### P34. Flat bonus to an Attribute

- Phrasing: "Your Hit Point maximum increases by twice your level".
- Decision: Effect `add` on `attributes.hp`.
- Example [data/feats/origin/tough.yml]:
  ```yaml
  - id: toughHP
    type: Effect
    target: attributes.hp
    operation: add
    value: $(2 * meta.level)
  ```

### P35. Senses

- Phrasing: "Darkvision 60 feet".
- Decision: Effect `set` on `attributes.senses.darkvision`; use `add`
  only for "increases by".
- Example [data/species/elf.yml]:
  ```yaml
  - id: elfDarkvision
    type: Effect
    target: attributes.senses.darkvision
    operation: set
    value: 60
  ```
  Owl Aspect uses `add` 60 [data/classes/classOptions/barbarian/aspectOfTheWilds/owl.yml].

### P36. Armor class formulas

- Phrasing: "While not wearing armor, your AC equals 10 + Dex + Con".
- Decision: Effect `set` on `attributes.ac`.
- Example [data/classes/barbarian.yml]:
  ```yaml
  - id: unarmoredDefense
    type: Effect
    target: attributes.ac
    operation: set
    value: $(10 + stats.dex.mod + stats.con.mod)
  ```
  Armor itself is `set` too (`$(14 + Math.min(2, stats.dex.mod))`,
  [data/equipment/armor/breastplate.yml]).
- Warning: set effects run in tree order, so this overwrites worn armor
  (verified: a Barbarian in a Breastplate gets AC 13, not 14). No data
  file adds a "not wearing armor" condition. See open-questions.

### P37. Flat AC bonus

- Phrasing: "+1 bonus to AC while wearing armor".
- Decision: Effect `add` on `attributes.ac`.
- Example [data/feats/fightingStyles/defense.yml]:
  ```yaml
  tags: [fightingStyle]
  type: Effect
  target: attributes.ac
  operation: add
  value: 1
  ```
  The "while wearing armor" clause is lost (open questions).

### P38. Advantage on a roll type

- Phrasing: "Advantage on Dexterity saving throws against effects you can
  see", "Advantage on Athletics checks".
- Decision: Reference the core advantage nodes (`dexAdvantage`,
  `athleticsAdvantage`, `charmedAdvantage`, `initiativeAdvantage`).
- Example [data/classes/barbarian.yml]:
  ```yaml
  - id: dangerSense
    type: Reference
    target: dexAdvantage
    condition: $(meta.level >= 2)
  ```
- Edge: condition advantages (`charmedAdvantage`, `blindedAdvantage`)
  push a condition name onto `attributes.advantages`; skill advantages set
  `skills.<id>.adv` to true [data/core/skills/skillAdvantages/]. The
  clause "against effects you can see" is dropped.

### P39. Damage resistance or immunity

- Phrasing: "You have Resistance to Fire damage".
- Decision: Reference `<type>Resistance` / `<type>Immunity` (core nodes
  that `push` onto `attributes.resistances` / `immunities`).
- Example [data/core/resistances/fireResistance.yml]:
  ```yaml
  type: Effect
  operation: push
  value: Fire Damage
  target: attributes.resistances
  ```
- Variant: while-raging resistances use the same References with `form:
  rage` (P55). A timed or conditional resistance is a `defense` payload.

### P40. Skill expertise or extra proficiency choice

- Phrasing: "Expertise: choose two of your skill proficiencies".
- Decision: Slot targeting `skillExpertise` (the tag shared by the
  `<skill>Expertise` nodes in `data/core/skills/skillExpertise/`).
- Example [data/classes/rogue.yml]:
  ```yaml
  - id: rogueExpertise1
    type: Slot
    name: Expertise
    quantity: 2
    target: skillExpertise
  ```
- Variants: list the allowed ones by id (Wizard's Scholar:
  `arcanaExpertise OR historyExpertise OR ...`). Another grant later is
  a second Slot with a condition (`rogueExpertise2`, level 6).

### P41. Skill floor

- Phrasing: "Reliable Talent: treat a d20 roll of 9 or lower as a 10 on
  proficient ability checks".
- Decision: Effect `set` on `skills[proficiency>=1].min`.
- Example [data/classes/rogue.yml]:
  ```yaml
  - id: reliableTalent
    type: Effect
    target: skills[proficiency>=1].min
    operation: set
    value: 10
    condition: $(meta.level >= 7)
  ```
- Anti-pattern: `rollModifier mode: floor`, which the renderer prints as
  "Disadvantage".

### P42. Skill bonus

- Phrasing: "bonus to Nature and Arcana checks equal to your Wisdom
  modifier (minimum +1)".
- Decision: Effect `add` on `skills.<id>.bonus`.
- Example [data/classes/classOptions/druid/primalOrder/magician.yml]:
  ```yaml
  - type: Effect
    target: skills.nature.bonus
    operation: add
    value: $(Math.max(1, stats.wis.mod))
  ```

### P43. Initiative

- Phrasing: "Add your Proficiency Bonus to Initiative".
- Decision: Effect `add` on `attributes.initiative`.
- Example [data/feats/origin/alert.yml]:
  ```yaml
  - type: Effect
    target: attributes.initiative
    operation: add
    value: $(attributes.prof)
  ```

### P44. Ability score improvement feat

- Phrasing: "Increase one ability score by 2, or two by 1".
- Decision: `add` to `attributes.asiPoolLimit` plus an `asiFlag`
  Attribute; the builder presents the allocation UI.
- Example [data/feats/general/abilityScoreImprovement.yml]:
  ```yaml
  - type: Effect
    target: attributes.asiPoolLimit
    operation: add
    value: 2
  - id: asiFlag
    type: Attribute
    value: 1
  ```
- Edge: "half-feats" (Grappler) add 1 to `asiPoolLimit` and carry
  Traits.

### P45. Background ability eligibility

- Phrasing: "Ability Scores: Intelligence, Wisdom, Charisma".
- Decision: Effect `push` of the allowed abilities onto
  `attributes.originEligible`.
- Example [data/backgrounds/acolyte.yml]:
  ```yaml
  - type: Effect
    target: attributes.originEligible
    operation: push
    value:
      - int
      - wis
      - cha
  ```

### P46. Flag Attributes for other rules to read

- Phrasing: "light weapon in hand", "you have this option from another
  feature".
- Decision: a boolean Attribute or an Effect `set` on an attribute flag;
  other nodes read it in a `condition`.
- Examples: `pactOfTheBlade` read by `thirstingBlade`
  (`prerequisiteCondition: $(attributes.pactOfTheBlade == true)`, P65);
  `attributes.wieldsLight` set by the dagger's `children`
  [data/equipment/weapons/dagger.yml]:
  ```yaml
  children:
    - type: Effect
      target: attributes.wieldsLight
      operation: set
      value: true
  ```

### P47. Weapon mastery properties

- Phrasing: "Graze: if you miss, deal damage equal to your ability
  modifier".
- Decision: weapons carry the property as a tag; a single shared Reference
  (`masteryProperties`) holds Effects that push payloads onto activities
  with that tag.
- Example [data/core/coreExtras/masteryProperties.yml]:
  ```yaml
  - type: Effect
    target: activities[tags=weaponAttack AND tags=slow ].mechanic.hit
    operation: push
    value:
      type: statModifier
      stat: speed
      value: -10
      operation: add
    id: slow
  ```
  Classes with Weapon Mastery add `- type: Reference / target:
  masteryProperties`. (They also carry `weaponMastery: true`, which no
  code reads.)
- Edge: Graze pushes `dice: $(attributes.prof)` (a number) onto `miss`;
  the 5e rule uses the ability modifier (open questions).

---

## Activities with mechanics

### P48. A weapon

- Phrasing: equipment table row ("Dagger 1d4 Piercing, Light, Finesse,
  Nick").
- Decision: an Activity tagged `weaponAttack` plus property tags, with an
  attack mechanic whose bonus and damage bonus read `attributes.finesse`
  (or `melee`/`ranged`/`thrown`) so class features that add to those
  apply automatically.
- Example [data/equipment/weapons/dagger.yml] (abridged):
  ```yaml
  type: Activity
  tags: [simple, melee, finesse, nick, light, weaponAttack, piercingDamage, dagger]
  mechanic:
    pattern: attack
    attack: {classification: finesse, type: weapon, bonus: $(attributes.finesse.attack)}
    target: {type: single, range: 20 feet}
    hit: {type: damage, dice: {count: 1, sides: 4, bonus: $(attributes.finesse.bonus)}, damageType: piercing}
  ```

### P49. Extra Attack

- Phrasing: "You can attack twice instead of once".
- Decision: Reference the shared Trait `extraAttack` with a level
  condition. Other features append to its text by pushing onto
  `traits[id=extraAttack].extra` (Beast Master).
- Example [data/classes/fighter.yml]:
  ```yaml
  - type: Reference
    target:
      - extraAttack
    condition: $(meta.level >= 5)
  ```
  [data/core/coreExtras/extraAttack.yml]: `type: Trait`, "You can attack
  twice per turn."

### P50. Self-heal with a bonus action

- Phrasing: "Bonus Action: regain 1d10 plus your Fighter level Hit
  Points".
- Decision: `pattern: healing`, `healing.type: hitPoints`, the level in
  `dice.bonus`.
- Example [data/classes/fighter.yml]:
  ```yaml
  - id: secondWind
    type: Activity
    time: bonus action
    resource: secondWind
    mechanic:
      pattern: healing
      healing:
        dice: {count: 1, sides: 10, bonus: $(meta.level)}
        type: hitPoints
      target: {type: self}
  ```
  Renders `You regain 1d10+8 Hit Points.` at level 8.

### P51. Healing pool measured in points

- Phrasing: "a pool of 5 times your level; spend points to heal 1 HP each".
- Decision: Resource quantity = pool size; the Activity is `healing` with
  a fixed bonus per charge and a `text`.
- Example [data/classes/paladin.yml] Lay On Hands:
  ```yaml
  healing:
    dice: {count: 0, sides: 0, bonus: 5}
    type: hitPoints
  text: 'per charge expended'
  ```
  (This is a hack: `count: 0, sides: 0`. The 5e text is "pool of 5 x
  level", the data has `quantity: $(meta.level)` and "5 HP per charge".)

### P52. Take an extra action

- Phrasing: "On your turn, you can take one additional action".
- Decision: `payloads: {type: action, actionType: general, count: 1}`,
  `time: free action`.
- Example [data/classes/fighter.yml] Action Surge.

### P53. Choose from a list of actions

- Phrasing: "Take the Dash, Disengage or Hide action as a Bonus Action".
- Decision: `type: action, options: [...]`.
- Example [data/classes/rogue.yml] Cunning Action:
  ```yaml
  payloads:
    type: action
    options: [dash, disengage, hide]
  ```

### P54. Make an attack, as an action

- Phrasing: "Make two Unarmed Strikes".
- Decision: `type: action, action: unarmedStrike, count: 2`.
- Example [data/classes/monk.yml] Flurry of Blows:
  ```yaml
  payloads:
    type: action
    action: unarmedStrike
    count: '$(2)'
  ```

### P55. Self-buff stance with a Form

- Phrasing: "Rage: advantage on Strength checks and saves, +2 damage,
  resistance to Bludgeoning, Piercing and Slashing damage".
- Decision: three parts:
  1. an Activity with the effects described by payloads (so the card
     reads right);
  2. a `Form` node (the toggle);
  3. the real numeric effects as Effects/References with `form: <id>`.
- Example [data/classes/barbarian.yml]:
  ```yaml
  - id: rage
    type: Form
    name: Rage
    abbreviation: R
  - type: Reference
    target: [bludgeoningResistance, piercingResistance, slashingResistance]
    form: rage
  - id: rageDamageBonus
    type: Effect
    target: attributes.melee.bonus
    operation: add
    value: $(attributes.rageDamage)
    form: rage
  ```
- Edge: only these Form targets work: `saves.*`, `skills.*`,
  `attributes.resistances`, `attributes.immunities`,
  `attributes.melee.bonus`. Everything else needs a text mention.

### P56. Bonus damage once per turn on a hit

- Phrasing: "once per turn, when you hit with an attack roll ... extra
  damage".
- Decision: `pattern: automatic`, `trigger` (event or text), `target:
  {inherit: trigger}`, damage payload.
- Example [data/classes/rogue.yml] Sneak Attack:
  ```yaml
  mechanic:
    trigger:
      text: when you hit with an attack with Advantage
    pattern: automatic
    target:
      inherit: trigger
    payloads:
      - type: damage
        dice: {count: $(attributes.sneakAttackDice), sides: 6}
        text: extra damage
  ```
- Edge: the schema form with `frequency: oncePerTurn` and `extra: true`
  works but loses the verb (open questions); this file's text version
  reads better.

### P57. Reaction that reduces damage

- Phrasing: "Reaction: when you take damage from a melee attack, reduce
  the damage by 1d8 + modifier".
- Decision: `time: reaction`, `trigger.event: be_hit`, `damageReduction`
  with dice.
- Example [data/classes/classOptions/fighter/battleMaster/parry.yml]:
  ```yaml
  time: reaction
  mechanic:
    pattern: automatic
    trigger: {event: be_hit}
    target: {type: self}
    payloads:
      - type: damageReduction
        dice: {count: 1, sides: $(attributes.superiorityDie), bonus: $(Math.max(1, stats.str.mod, stats.dex.mod))}
  ```
  [data/feats/fightingStyles/interception.yml] is the same with a text
  trigger ("when a creature you can see hits another creature within 5
  feet of you") and bonus `$(attributes.prof)`.

### P58. Add a die to a roll (use a limited resource)

- Phrasing: "you add 1d8 to the roll".
- Decision: `rollModifier` `mode: bonus` (or legacy `modifierType: add`)
  with `rolls` for the kinds it applies to; trigger by event.
- Example [data/classes/classOptions/fighter/battleMaster/ambush.yml]:
  ```yaml
  payloads:
    - type: rollModifier
      mode: bonus
      dice: 1d$(attributes.superiorityDie)
      rolls:
        - {kind: check, ability: dex, skill: stealth}
        - {kind: initiative}
  ```
- Variant: Precision Attack uses the legacy form with `targetRolls:
  attack` on `miss_with_attack`.

### P59. Save forced by a rider on your hit

- Phrasing: "When you hit a creature, you can force a Strength save or
  push it 15 feet; add the die to the damage".
- Decision: `pattern: save`, `trigger: hit_with_attack`, `target:
  {inherit: trigger}`, `failureOrSuccess` for damage that happens either
  way, `failure` for the rider.
- Example [data/classes/classOptions/fighter/battleMaster/pushingAttack.yml]:
  ```yaml
  mechanic:
    pattern: save
    trigger: {event: hit_with_attack}
    save: {ability: str, dc: $(attributes.superioritySave)}
    target: {inherit: trigger}
    failureOrSuccess: {type: damage, dice: {count: 1, sides: $(attributes.superiorityDie)}}
    failure:
      - {type: movement, movementType: forced, direction: push, distance: 15}
  ```
- Edge: the save DC is an Attribute (`superioritySave`) so all maneuvers
  share it.

### P60. Push a payload onto an existing Activity

- Phrasing: "Additionally, ..." or "Rage also ...": a later feature
  upgrades an earlier one.
- Decision: an Effect with `operation: push` on
  `activities[id=<X>].mechanic.payloads` (or the block key).
- Example [data/classes/barbarian.yml]:
  ```yaml
  - id: primalKnowledge
    type: Effect
    target: activities[id=rage].mechanic.payloads
    operation: push
    value:
      type: text
      text: "You can make ability checks using Acrobatics, Intimidation, ..."
    condition: $(meta.level >= 3)
  ```
  [data/classes/fighter.yml] Tactical Shift pushes a whole block onto
  `activities[id=secondWind].mechanic`.
- Anti-pattern: duplicating the whole Activity with a different
  `condition`; the engine drops duplicate ids and you get two cards.

### P61. Upgrade an aura or feature with a new immunity

- Phrasing: "Aura of Devotion: you and allies in your aura have Immunity to
  Charmed".
- Decision: push a `defense` payload onto the aura Activity.
- Example [data/classes/subclasses/paladin/oathOfDevotion.yml]:
  ```yaml
  - id: auraOfDevotion
    type: Effect
    target: activities[id=auraOfProtection].mechanic.payloads
    operation: push
    value: {type: defense, defense: immunity, conditions: [charmed]}
    condition: $(meta.level >= 7)
  ```

### P62. Use a feature to buff your weapon for a duration

- Phrasing: "Sacred Weapon: for 10 minutes add your Charisma modifier to
  attack rolls".
- Decision: Activity with `duration: 10 minutes`, `resource:
  channelDivinity`, a `trigger: {event: make_attack}` and a `text`
  payload that carries the formula. Numbers use `$(formatBonus(...))`.
- Example [data/classes/subclasses/paladin/oathOfDevotion.yml]:
  ```yaml
  payloads:
    type: text
    text: imbue one Melee weapon you are holding. Add $(formatBonus(Math.max(1, stats.cha.mod))) to attack rolls made with it, and it can deal Radiant damage
  ```
- Edge: nothing in the build applies the +bonus to attacks; the text is
  the only carrier (P82).

---

## Choices and options

### P63. A group of options picked by a Slot

- Phrasing: "Choose 2 Metamagic options", "choose three Maneuvers".
- Decision: invent a group tag, put it on every option, point a Slot at
  it. The option node type is whatever the option is: Effect (a stat
  change), Reference (give existing nodes), Folder (several nodes) or
  Activity.
- Example Slot [data/classes/subclasses/fighter/battleMaster.yml]:
  `target: classOption OR maneuver`.
- Option types:
  - Effect: `agonizingBlast.yml` (`tags: [eldritchInvocation]`,
    `type: Effect`);
  - Reference: Warden [data/classes/classOptions/druid/primalOrder/warden.yml]:
    ```yaml
    type: Reference
    tags: [primalOrder]
    target: [martialWeaponProficiency, mediumArmorTraining]
    ```
  - Folder with Slot and Effects: Magician [primalOrder/magician.yml];
  - Folder with an Activity child: Careful Spell (P64);
  - Activity: each maneuver [data/classes/classOptions/fighter/battleMaster/*.yml].

### P64. Option that has a resource cost and an activity

- Phrasing: "Quickened Spell (2 Sorcery Points)".
- Decision: Folder (so the option can hold the Activity under a stable
  id) tagged with the group, containing one Activity with `resource: N
  <pool>`.
- Example [data/classes/classOptions/sorcerer/metamagic/carefulSpell.yml]:
  ```yaml
  type: Folder
  tags: [metamagic]
  children:
    - id: carefulSpellActivity
      type: Activity
      time: free action
      resource: 1 sorceryPoints
      mechanic:
        pattern: automatic
        trigger: {event: cast_spell}
        target: {type: multiple, count: $(Math.max(1, stats.cha.mod))}
        payloads:
          - type: text
            text: automatically succeed on saving throw against your spell and take no damage
  ```

### P65. Prerequisites on an option

- Phrasing: "Prerequisite: level 5, Pact of the Blade".
- Decision: `prerequisite:` (human text) and `prerequisiteCondition:
  $(...)` on the option; the Slot disables it.
- Example [data/classes/classOptions/warlock/invocations/thirstingBlade.yml]:
  ```yaml
  condition: $(meta.level >= 5)
  prerequisite: Pact of the Blade
  prerequisiteCondition: $(attributes.pactOfTheBlade == true)
  ```
  The prerequisite is an Attribute flag set by the earlier option
  (P46); the invocation then conditionally Reference-s `extraAttack`.
- Edge: `condition` hides an option that is unavailable; use
  `prerequisiteCondition` when it should show greyed out.

### P66. Mutually exclusive "choose one" inside one Activity

- Phrasing: "choose one of the following effects when you use this".
- Decision: `mode: choice` with named blocks (or a `choice` payload).
- Example (options added by later features): Cunning Strike is an
  Activity with an empty choice wrapper, and each option is an Effect
  that pushes a named block into it [data/classes/rogue.yml]:
  ```yaml
  - id: cunningStrike
    type: Activity
    mechanic:
      mode: choice
      text: "When you deal Sneak Attack damage ... one of the following effects:"
      blocks: []
  - id: cunningStrikePoison
    type: Effect
    target: activities[id=cunningStrike].mechanic
    operation: push
    value:
      pattern: save
      name: "Poison (Cost: 1d6)"
      save: {ability: con, dc: $(attributes.cunningStrikeSave)}
      target: {inherit: trigger}
      failure: {type: condition, condition: poisoned, end: turn_repeat_save}
    condition: $(meta.level >= 5)
  ```
  This lets options carry their own level conditions (Improved Poison
  Strike at a later level) without editing the parent Activity.
- Renders (test case): `Choose one of the following` then
  `> **Option A**: You gain 5 temporary hit points.` and
  `> **Option B**: _Constitution Saving Throw:_ DC 13. _Failure:_ ...`.

### P67. Random table

- Phrasing: "Roll a d6: 1 ... 2 ..."
- Decision: `mode: choice`, `prompt: {rollTable: {dice: 1d6}}`, blocks
  named by the number.
- Renders `Roll 1d6 to determine the effect:` then one line per row
  (test case; no real file uses it yet).

### P68. Sub-choices with their own player input

- Phrasing: "Choose a damage type when you ...".
- Decision: a Slot whose options are Folders that write the chosen value
  into an Attribute the Activity reads, plus the matching resistance.
- Example [data/species/dragonborn/bronze.yml]:
  ```yaml
  id: draconicAncestryBronze
  tags: [draconicAncestry]
  type: Folder
  children:
    - type: Reference
      target: lightningResistance
    - type: Attribute
      id: dragonicAncestryDamage
      value: Lightning
  ```
  Breath Weapon then reads `damageType: $(attributes.dragonicAncestryDamage
  || 'fire')` [data/species/dragonborn.yml]. The attribute is spelled
  `dragonic...` consistently; harmless.

### P69. Free text from the player

- Phrasing: "Name your companion".
- Decision: an Input (register in `INPUT_STEPS`), read as
  `meta.<lowercased id>`; an Effect writes it into a name.
- Example [data/classes/subclasses/ranger/beastMaster.yml]:
  ```yaml
  - type: Effect
    target: statblocks[beastOfTheLand].name
    operation: set
    value: '$(meta.beastcompanionname ? meta.beastcompanionname: ''Beast of the Land'')'
  ```
  (The file's own id is `beastOfTheLand` while the file is
  `beastOfLand.yml`; open questions.)

### P70. Subclass-dependent branching in shared code

- Phrasing: "Wild Shape forms; Moon Druids use the stronger forms".
- Decision: `condition: $(meta.subId != 'circleOfTheMoon')` on the
  Reference to the template statblocks.
- Example [data/classes/druid.yml]:
  ```yaml
  - id: wildShapeForms
    type: Reference
    target:
      - wildShapeTemplate
    condition: $(meta.level >= 2 && meta.subId != 'circleOfTheMoon')
  ```

---

## Species, background, feats

### P71. Species skeleton

- Phrasing: species trait block.
- Decision: Folder tagged `species`: Effects for senses and speed,
  Slots for lineage and skill choices, Traits for prose.
- Example [data/species/elf.yml] (excerpt):
  ```yaml
  - id: elvenLineage
    name: Elven Lineage
    type: Slot
    target: elvenLineage
    quantity: 1
  - id: keenSenses
    name: Keen Senses
    type: Slot
    target: insightProficiency OR perceptionProficiency OR survivalProficiency
    quantity: 1
  - id: trance
    type: Trait
    name: Trance
    description: You don't need to sleep ...
  ```

### P72. Lineage / ancestry sub-option

- Phrasing: "Choose a lineage: Drow, High Elf, Wood Elf".
- Decision: lineage Folders tagged with the Slot's target tag, carrying
  senses and spells (P20) with level conditions.
- Example [data/species/elf/drow.yml]: `tags: [elvenLineage]`, a
  darkvision `set` of 120, spells at levels 1, 3, 5.

### P73. Species that picks a damage type

- Phrasing: "Draconic Ancestry".
- Decision: Slot over ancestry Folders; each sets an Attribute the
  Activity reads (P68). Breath Weapon is also a good model for "uses =
  proficiency bonus, damage scales at 5".
- Example [data/species/dragonborn.yml].

### P74. Background

- Phrasing: "Skill Proficiencies: Insight, Religion; Tool Proficiency:
  Calligrapher's Supplies; Feat: Magic Initiate (Cleric)".
- Decision: Folder tagged `background` with a Reference to the
  proficiencies and the origin feat, and the `originEligible` push (P45).
- Example [data/backgrounds/acolyte.yml]:
  ```yaml
  - type: Reference
    target:
      - insightProficiency
      - religionProficiency
      - calligraphersTools
      - magicInitiateCleric
  ```
  `calligraphersTools` is a known-issue unresolved reference.

### P75. Feat

- Phrasing: any feat.
- Decision: Folder tagged `feat` (add `originFeat` / `generalFeat` /
  `fightingStyle` as applicable). Children are Effects, Traits and
  Activities exactly like a class. Prerequisites use P65.
- Example [data/feats/origin/alert.yml] and [data/feats/origin/tough.yml].

### P76. Weapon or tool proficiency choice

- Phrasing: "one tool proficiency of your choice".
- Decision: Slot with `tool NOT <things to exclude> OR <other tag>`.
- Example [data/classes/subclasses/fighter/battleMaster.yml]:
  ```yaml
  - id: studentOfWarTool
    name: Student of War Tool Proficiency
    type: Slot
    target: tool NOT gamingSet NOT musicalInstrument NOT thievesTools NOT poisonersKit NOT navigatorsTools NOT herbalismKit NOT forgeryKit NOT disguiseKit OR artisansToolsProficiency
    quantity: 1
  ```

---

## Companions and statblocks

### P77. A companion creature

- Phrasing: "You gain a Steel Defender; it has the following stat
  block".
- Decision: a Statblock under `data/statblocks/companions/` with
  `category: companion` and expression-based stats; the class references
  it.
- Example [data/statblocks/companions/steelDefender.yml]:
  ```yaml
  type: Statblock
  id: steelDefender
  category: companion
  ac: "$(12 + stats.int.mod)"
  hp: "$(5 + 5 * meta.level)"
  ```
- Edge: give it a tag from the sheet's grouping list (see
  [schema-reference.md](schema-reference.md) 2.10) or the creature is
  shown as a summon.

### P78. Companion choices

- Phrasing: "choose Beast of the Land, Sea or Sky".
- Decision: Slot targeting `classOption OR primalCompanion`; each beast a
  Statblock tagged `primalCompanion`.
- Example [data/classes/subclasses/ranger/beastMaster.yml]: the Slot at
  the top.

### P79. Statblock attacks and actions

- Phrasing: stat block "Actions" lines.
- Decision: entries in `actions`, `bonusActions`, `reactions` with an
  `id`, `name`, and a normal `mechanic` (same schema as activities); use
  `limit: 3/Day`, `recharge`, `range` as needed.
- Example [data/statblocks/companions/steelDefender.yml]:
  ```yaml
  actions:
    - id: repair
      name: Repair
      limit: 3/Day
      mechanic:
        pattern: healing
        target: {text: "the defender, or one Construct or object it can see within 5 feet of it"}
        healing: {dice: {count: $(2 + stats.int.mod), sides: 8}, type: hitPoints}
  ```

### P80. Commanding a companion

- Phrasing: "As a Bonus Action, command the beast to take an action".
- Decision: an Activity with a `text` payload and `target.filter` naming
  the tag; later upgrades push additional text payloads (P60).
- Example [data/classes/subclasses/ranger/beastMaster.yml]
  `commandPrimalCompanion` and `exceptionalTraining` (pushes onto
  `.mechanic.payloads`). The Attack-action interaction is a push onto
  `traits[id=extraAttack].extra`.

### P81. Wild shape and transformations

- Phrasing: "Wild Shape: transform into a Beast form".
- Decision: a Resource, a Reference to the template Statblocks (tagged
  `wildShapeTemplate`), and an Activity that grants Temporary Hit Points
  and text.
- Example [data/classes/druid.yml]:
  ```yaml
  - id: wildShapeActivity
    name: Wild Shape
    time: bonus action
    duration: $(meta.level / 2) hours
    resource: wildShape
    mechanic:
      pattern: healing
      healing: {dice: {bonus: $(meta.level)}, type: tempHitPoints}
      target: {type: self}
      payloads:
        - text: "transform into a Beast form whose stat block replaces your physical stats"
  ```
  Template forms: [data/statblocks/wildShape/wildShape.yml], with
  `category: wildShape`.

---

## Limits of schematization

### P82. When a number is described but nothing applies it

- Phrasing: "add your Charisma modifier to attack rolls", "while you are
  raging, ...", "your attacks deal Radiant damage".
- Decision: write it as a `text` payload (P62) or a Trait. The engine
  can only apply values through Effects on known targets. Whenever an
  Effect target exists (an attribute the sheet reads), use the Effect;
  otherwise state it in text and say so in the port notes.

Example of a spell whose real effect lives in text
[data/spells/cantrips/shillelagh.yml]: the Activity uses `pattern:
automatic` with a `text` that spells out the new attack bonus and damage
(`$(formatBonus(attributes.spellcasting.attack))`), because no payload
can retarget a weapon's attack. Expect the same for "imbue", "transform
your weapon" and similar spells.

### P83. Prose-only features

- Phrasing: "Trance: you do not need to sleep", "Evasion".
- Decision: `type: Trait` with the rule text as `description`. Use
  `$(...)` for numbers the text states, so it stays correct (Improved
  Critical computes half the walking speed).
- Example [data/classes/rogue.yml] Evasion, [data/species/elf.yml]
  Trance.

### P84. Features the engine cannot apply

- Phrasing: "critical hit on 19 or 20", "advantage against being
  frightened while ...", "attacks against you have disadvantage if ...".
- Decision: Trait or `text` payload. Improved Critical is a Trait that
  also states a movement amount; nothing changes the crit range
  [data/classes/subclasses/fighter/champion.yml].
- Rule of thumb: model it in data only when the sheet or the card can
  show or compute something different as a result.

### P85. Rules text that is mostly flavor

- Phrasing: "Spellcasting Focus", "Languages: Common and one other".
- Decision: Trait or omit. Languages are not modeled at all (no node
  type), so list them in a Trait if the source makes them matter.

### P86. When to stop

Stop schematizing at the point where the next step needs a new engine
field. Concretely:

1. Is there an existing target, payload type or tag that expresses it?
   Use it.
2. If not, can an existing pattern express most of it with the remainder
   in `text`? Use that.
3. If the feature changes the game state in a way the sheet cannot show
   (a modified crit range, a conditional immunity), use a Trait and add
   an entry to your port notes. Do not invent a field: unknown keys are
   silently ignored.
4. Never leave a feature out. Every feature in the source must produce
   at least a Trait or a text payload so the player can read it.
