# Translation examples: rules text to our YAML

Note: Activities no longer carry `description` (rejected by `data:check`); excerpts below that show one predate the cleanup. Each entry pairs a short rules paraphrase (2024 wording, level <= 8) with the actual excerpt from `data/` and, where the node is an Activity, the English rendered text from `tests/golden/formatter/debug-all-activities.json.gz` (rendered with a level-8 debug character; `$( )` placeholders that appear in cards come from that debug context, not from the data). Entries run from static facts to scaling, resources, riders, reactions, auras, creatures and finally the cases the schema cannot express. Paths are relative to `data/`.

Reading guide:
- **Node types** used below: `Attribute` (a value), `Effect` (write/modify a value or another node), `Reference` (include an existing node by id), `Slot` (a player choice from a tag query), `Resource` (a counter), `Activity` (something you can do), `Trait` (display-only text), `Form` (a toggleable state), `Statblock` (a creature), `Folder` (grouping), `Input` (free text).
- Expressions: `$( ... )` JavaScript-like formulas reading `meta.level`, `attributes.*`, `stats.<abil>.mod`, `local.*`.
- "Why" lines say what the translation trick is, including the places where the rule had to be reduced.


## Index by problem kind

- `action-grant`: 1
- `area`: 3
- `attack-roll`: 3
- `attribute`: 1
- `aura`: 2
- `buff`: 1
- `bug`: 2
- `bug-candidate`: 2
- `choice-slot`: 19
- `companion`: 2
- `concentration`: 1
- `condition`: 1
- `core`: 5
- `duration`: 2
- `formula`: 2
- `free-action`: 1
- `free-cast`: 5
- `healing`: 2
- `homebrew`: 1
- `level-gate`: 3
- `multi-payload`: 3
- `multi-target`: 1
- `narrative-fallback`: 16
- `prerequisite`: 1
- `reaction-trigger`: 13
- `reference`: 6
- `repeat`: 1
- `resource-pool`: 16
- `restructure`: 2
- `rider`: 1
- `rider-on-activity`: 17
- `rider-on-hit`: 4
- `save-effect`: 9
- `scaling`: 7
- `simplified`: 5
- `stat-effect`: 8
- `state-toggle`: 3
- `succession`: 2
- `summon`: 5
- `teleport`: 1
- `transformation`: 3
- `upcast`: 3

### 1. Hit die

`attribute`

**Rules:** Hit Point Die: D10 per Fighter level.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: hitDie
  type: Attribute
  value: 10
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** A bare number is an `Attribute`. Anything the sheet or other nodes read later is an Attribute.

### 2. Saving throw proficiencies

`reference`

**Rules:** Saving Throw Proficiencies: Strength and Constitution.

**Ours** (`data/classes/fighter.yml`):

```yaml
- type: Reference
  value:
    - strSave
    - conSave
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `Reference` pulls in an existing node by id (here `data/core/saves/saveProficiencies/*`). Never re-describe something that already has an id.

### 3. Pick N skills from a list

`choice-slot`

**Rules:** Skill Proficiencies: choose 2 from Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Persuasion, Perception, Survival.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: fighterskillproficiencies
  type: Slot
  name: Fighter Skill Proficiencies
  quantity: 2
  target: acrobaticsProficiency OR animalHandlingProficiency OR athleticsProficiency OR historyProficiency OR insightProficiency OR intimidationProficiency OR persuasionProficiency OR perceptionProficiency OR survivalProficiency
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `Slot` = a choice the player makes. `target` is a tag query (`A OR B`, `AND`, `NOT`); `quantity` is how many.

### 4. Darkvision

`stat-effect`

**Rules:** Darkvision with a range of 120 feet.

**Ours** (`data/species/dwarf.yml`):

```yaml
- id: dwarfDarkvision
  type: Effect
  target: attributes.senses.darkvision
  operation: set
  value: 120
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `Effect` = write a value into character data. `operation: set` (not add) because darkvision does not stack.

### 5. Damage resistance

`reference`

**Rules:** You have Resistance to Poison damage.

**Ours** (`data/species/dwarf.yml`):

```yaml
- type: Reference
  target: poisonResistance
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Resistances and immunities are one file each under `data/core/resistances` and `immunities`; species only reference them.

### 6. Advantage on saves against a condition

`reference`

**Rules:** Advantage on saving throws to avoid or end the Poisoned condition.

**Ours** (`data/species/dwarf.yml`):

```yaml
- type: Reference
  target: poisonedAdvantage
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `poisonedAdvantage` is an Effect that pushes "Poisoned" onto `attributes.advantages`. Conditions are enum values, not nodes.

### 7. Fixed numeric stat

`stat-effect`

**Rules:** Speed: 35 feet.

**Ours** (`data/species/goliath.yml`):

```yaml
- id: goliathSpeed
  type: Effect
  target: attributes.movement.walk
  operation: set
  value: 35
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Base Speed is not an Attribute on the species; each species sets `attributes.movement.walk` itself.

### 8. Conditional bonus (armor-free)

`formula`

**Rules:** While you are not wearing any armor, your base AC equals 10 + Dex + Con.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: unarmoredDefense
  type: Effect
  target: attributes.ac
  operation: set
  value: $(10 + stats.dex.mod + stats.con.mod)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Formulas live in `$( )`; they can read `stats.<ability>.mod`, `attributes.*`, `meta.level`. The "not wearing armor" condition is not written in the node (whether the engine compares AC sources was not checked).

### 9. Class feature that is a flat bonus

`stat-effect`

**Rules:** Your Speed increases by 10 feet.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: fastMovement
  type: Effect
  target: attributes.movement.walk
  operation: add
  condition: $(meta.level >= 5)
  value: 10
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Simplified: RAW says "while not wearing Heavy armor".

### 10. Subclass AC and HP from a formula

`formula, level-gate`

**Rules:** Your HP maximum increases by 3, and by 1 for each level; with no armor your AC is 13 + Dex.

**Ours** (`data/classes/subclasses/sorcerer/draconic.yml`):

```yaml
- id: draconicResilienceHP
  type: Effect
  target: attributes.hp
  operation: add
  value: $(meta.level)
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Two Effects; `condition: $(meta.level >= 3)` is how a feature appears at its level.

### 11. Level gate

`level-gate, choice-slot`

**Rules:** Ability Score Improvement at 4, 6 and 8 (feat of your choice).

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: level4feat
  name: Level 4 Feat
  type: Slot
  quantity: 1
  target: feat
  condition: $(meta.level >= 4)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** There is no ASI node: each ASI level is a `Slot` over the `feat` tag (ASI itself is a feat).

### 12. Table column that scales

`scaling`

**Rules:** Second Wind: 2 uses at level 1, 3 at level 4.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: secondWind
  name: Second Wind
  type: Resource
  quantity: $(progression(2, 2, 2, 3, 3, 3, 3, 3))
  sr: 1
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `progression(a,b,c,...)` lists one value per level 1..8 (the level-8 cap is visible: always 8 numbers). `sr: 1` = regains one use on a short rest.

### 13. Table column with a ternary

`scaling`

**Rules:** Bardic die: d6, becoming d8 at level 5.

**Ours** (`data/classes/bard.yml`):

```yaml
- id: bardicDie
  type: Attribute
  value: '$(meta.level >= 5 ? 8 : 6)'
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** A two-step change is a ternary on `meta.level`; more than two steps would use `progression`.

### 14. Cantrip damage scaling

`scaling, attack-roll`

**Rules:** Fire Bolt: ranged spell attack, 1d10 Fire; 2d10 at level 5.

**Ours** (`data/spells/cantrips/fireBolt.yml`):

```yaml
mechanic:
  pattern: attack
  attack:
    classification: ranged
    type: spell
    bonus: $(attributes.spellcasting.attack)
  target:
    type: single
    range: $(range)
  hit:
    type: damage
    dice:
      count: '$(meta.level >= 5 ? 2 : 1)'
      sides: 10
    damageType: fire
```

**Rendered:** **Fire Bolt.** _Ranged Attack Roll:_ +9, range 120 feet. _Hit:_ 2d10 Fire damage.

**Why:** Cantrips scale on character level via `meta.level` inside `count`. `description` is the 2024 text with the same expression, so the rendered text and mechanics cannot disagree.

### 15. Cantrip beams scale target count

`scaling, multi-target`

**Rules:** Eldritch Blast: one beam, two at level 5.

**Ours** (`data/spells/cantrips/eldritchBlast.yml`):

```yaml
mechanic:
  pattern: attack
  attack:
    classification: ranged
    type: spell
    bonus: $(attributes.spellcasting.attack)
  target:
    type: multiple
    count: '$(meta.level >= 5 ? 2 : 1)'
    range: $(range)
  hit:
    type: damage
    dice:
      count: 1
      sides: 10
    damageType: force
```

**Rendered:** **Eldritch Blast.** _Ranged Attack Roll:_ +9, range 120 feet, up to 2 targets within 120 feet. _Hit:_ 1d10 Force damage.

**Why:** Beams are modelled as `target.type: multiple` + `count`, not as repeated attacks.

### 16. Resource pool that refreshes on a short rest

`resource-pool`

**Rules:** Action Surge: one use, regained on a Short or Long Rest.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: actionSurge
  type: Resource
  condition: $(meta.level >= 2)
  name: Action Surge
  quantity: $(progression(0, 1, 1, 1, 1, 1, 1, 1))
  sr: all
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Resource and Activity share the id; the Activity points at it with `resource: actionSurge`. `sr: all` = everything on a short rest, `sr: 1` = one use, `sr: 0` = long rest only.

### 17. Extra action

`free-action`

**Rules:** On your turn, take one additional action, except the Magic action.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: actionSurge
  name: Action Surge
  type: Activity
  range: self
  time: free action
  duration: Instantaneous
  resource: actionSurge
  condition: $(meta.level >= 2)
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      type: action
      actionType: general
      count: 1
```

**Rendered:** **Action Surge.** You take one additional action, except the Magic action.

**Why:** `time: free action` is how "no action required" is written. The payload `type: action` grants an action of a type.

### 18. Heal with dice + level

`healing, resource-pool`

**Rules:** As a Bonus Action regain 1d10 + your Fighter level HP.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: secondWind
  name: Second Wind
  type: Activity
  resource: secondWind
  time: bonus action
  duration: Instantaneous
  range: self
  mechanic:
    pattern: healing
    healing:
      dice:
        count: 1
        sides: 10
        bonus: $(meta.level)
      type: hitPoints
    target:
      type: self
```

**Rendered:** **Second Wind.** You regain 1d10+8 Hit Points.

**Why:** `pattern: healing`; the bonus is a formula. Rendered text is shortened ("You regain 1d10+8 Hit Points" with a level-8 character).

### 19. Pool of points spent per use

`resource-pool`

**Rules:** Lay On Hands: pool = 5 x level HP; spend any number of points.

**Ours** (`data/classes/paladin.yml`):

```yaml
- id: layOnHands
  type: Activity
  name: Lay On Hands
  time: bonus action
  range: touch
  duration: Instantaneous
  resource: layOnHands
  description: 'You touch a creature (which could be yourself) and restore 5 Hit Points to it per charge expended. '
  mechanic:
    pattern: healing
    healing:
      dice:
        count: 0
        sides: 0
        bonus: 5
      type: hitPoints
    target:
      type: touch
    text: 'per charge expended'
```

**Rendered:** **Lay On Hands.** One creature you touch regains 5 Hit Points. Per charge expended.

**Why:** Restructured: the pool is `level` charges and each charge heals a flat 5. Same total, simpler UI. Cost: the "remove Poisoned for 5 points" option is gone.

### 20. Spend a class resource: `N resource`

`resource-pool`

**Rules:** Flurry of Blows: spend 1 Focus Point, make two Unarmed Strikes as a Bonus Action.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: flurryOfBlows
  type: Activity
  name: Flurry of Blows
  time: bonus action
  range: self
  duration: Instantaneous
  resource: 1 focusPoints
  description: 'You make two Unarmed Strikes.'
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      type: action
      action: unarmedStrike
      count: '$(2)'
  condition: $(meta.level >= 2)
```

**Rendered:** **Flurry of Blows.** You make two Unarmed Strikes.

**Why:** `resource: 1 focusPoints` is a mini language: `id`, `N id`, a slot id (`level1SpellSlot`) or the word `limited`.

### 21. Two actions in one

`multi-payload`

**Rules:** Patient Defense: spend 1 FP to take Disengage and Dodge.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: patientDefense
  type: Activity
  name: Patient Defense
  time: bonus action
  range: self
  resource: 1 focusPoints
  duration: Instantaneous
  description: 'You take both the Disengage and Dodge actions.'
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: action
        all:
          - disengage
          - dodge
  condition: $(meta.level >= 2)
```

**Rendered:** **Patient Defense.** You take both the Disengage and Dodge actions.

**Why:** `all:` list = all of them; `options:` = pick one (see Cunning Action).

### 22. Action + stat change for the turn

`multi-payload, duration`

**Rules:** Step of the Wind: Disengage and Dash; your jump distance is doubled for the turn.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: stepOfTheWind
  type: Activity
  name: Step of the Wind
  time: bonus action
  range: self
  resource: 1 focusPoints
  duration: Instantaneous
  description: 'You take both the Disengage and Dash actions, and your jump distance is doubled for the turn.'
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: action
        all:
          - disengage
          - dash
      - type: statModifier
        stat: jump
        operation: multiply
        value: 2
        duration:
          for:
            amount: 1
            unit: turn
  condition: $(meta.level >= 2)
```

**Rendered:** **Step of the Wind.** You take both the Disengage and Dash actions, and your jump distance is doubled for the turn.

**Why:** Second payload is a `statModifier` with a structured `duration`.

### 23. Bonus action: choose one of several actions

`choice-slot`

**Rules:** Cunning Action: Dash, Disengage or Hide as a Bonus Action.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: cunningAction
  type: Activity
  name: Cunning Action
  time: bonus action
  range: self
  duration: Instantaneous
  condition: $(meta.level >= 2)
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      type: action
      options:
        - dash
        - disengage
        - hide
```

**Rendered:** **Cunning Action.** You take the Dash, Disengage, or Hide action.

### 24. Advantage with a drawback

`rider, narrative-fallback`

**Rules:** Steady Aim: Advantage on your next attack roll this turn; Speed 0 until end of turn.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: steadyAim
  type: Activity
  name: Steady Aim
  time: bonus action
  range: self
  duration: Instantaneous
  condition: $(meta.level >= 3)
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: rollModifier
        modifierType: advantage
        targetRolls: attack
        text: gain Advantage on your next attack roll on the current turn (only if you haven't moved this turn; your Speed becomes 0 until the end of the current turn)
```

**Rendered:** **Steady Aim.** You gain Advantage on your next attack roll on the current turn (only if you haven't moved this turn; your Speed becomes 0 until the end of the current turn).

**Why:** The Speed-0 clause and the "if you have not moved" prerequisite live inside a text string. The schema has no "prerequisite" field for activities.

### 25. Extra Unarmed Strike

`action-grant`

**Rules:** Martial Arts: as a Bonus Action make one Unarmed Strike.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: bonusUnarmedStrike
  type: Activity
  name: Bonus Unarmed Strike
  time: bonus action
  range: self
  duration: Instantaneous
  description: You make one Unarmed Strike.
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      type: action
      action: unarmedStrike
      count: 1
```

**Rendered:** **Bonus Unarmed Strike.** You make one Unarmed Strike.

### 26. Two-sided advantage

`multi-payload, duration`

**Rules:** Reckless Attack: Advantage on Strength attacks until your next turn; attacks against you have Advantage.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: recklessAttack
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Reckless Attack
  condition: $(meta.level >= 2)
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: rollModifier
        mode: advantage
        rolls:
          - kind: attack
            ability: str
        scope: all
        duration: start_of_your_next_turn
      - type: rollModifier
        mode: advantage
        rolls:
          - kind: attack
        who: attackersAgainst
        duration: start_of_your_next_turn
```

**Rendered:** **Reckless Attack.** You have Advantage on Strength-based attack rolls until the start of your next turn, and attack rolls against you have Advantage until the start of your next turn.

**Why:** `who: attackersAgainst` flips the target of the roll modifier. Durations are named (`start_of_your_next_turn`).

### 27. Toggle state with a Form

`state-toggle`

**Rules:** Rage: Bonus Action; resistance, damage bonus, Strength advantage while active.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: rage
  type: Activity
  name: Rage
  time: bonus action
  range: self
  duration: 10 minutes
  resource: rage
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: defense
        defense: resistance
        damageTypes: [bludgeoning, piercing, slashing]
      - type: rollModifier
        mode: bonus
        dice: $(formatBonus(attributes.rageDamage))
        rolls:
          - kind: damage
            ability: str
        scope: all
      - type: rollModifier
        mode: advantage
        rolls:
          - kind: check
            ability: str
          - kind: save
            ability: str
        scope: all
```

**Rendered:** **Rage.** You gain Resistance to Bludgeoning, Piercing, and Slashing damage, add $(formatBonus(attributes.rageDamage)) to Strength-based damage rolls, and have Advantage on Strength checks and Strength saving throws. _Duration:_ 10 minutes.

**Why:** Three nodes share id `rage`: Activity (what you do), `Form` (the on/off state), Resource (uses). Other nodes opt into the state with `form: rage`.

### 28. Things that only apply in a form

`state-toggle`

**Rules:** While raging you have Resistance to Bludgeoning, Piercing, Slashing and Advantage on Strength checks and saves.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- type: Reference
  target:
    - bludgeoningResistance
    - piercingResistance
    - slashingResistance
  form: rage
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `form: rage` on a Reference/Effect makes it conditional on the Form being on; the Rage damage bonus is an Effect with `form: rage` as well.

### 29. Rider that edits an existing activity

`rider-on-activity`

**Rules:** Instinctive Pounce: as part of the Bonus Action to Rage, move up to half your Speed.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: instinctivePounce
  type: Effect
  target: activities[id=rage].mechanic.payloads
  operation: push
  value:
    type: movement
    movementType: allow
    distance: $(Math.floor(attributes.movement.walk / 2 / 5) * 5)
  condition: $(meta.level >= 7)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Do not make a new Activity: push a payload into the existing one. `target: activities[id=rage].mechanic.payloads` is a path query; `operation: push` appends.

### 30. Rider that edits another class's activity

`rider-on-activity`

**Rules:** Tactical Shift: when you use Second Wind, move up to half your Speed without Opportunity Attacks.

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: tacticalShift
  type: Effect
  target: activities[id=secondWind].mechanic
  operation: push
  value:
    pattern: automatic
    target:
      type: self
    payloads:
      type: movement
      movementType: allow
      distance: $(Math.floor(attributes.movement.walk / 2 / 5) * 5)
      provokesOpportunityAttacks: false
  condition: $(meta.level >= 5)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 31. Rider on a saving-throw outcome

`rider-on-activity`

**Rules:** Sear Undead: creatures that fail Turn Undead take Radiant damage (WIS mod d8).

**Ours** (`data/classes/cleric.yml`):

```yaml
- id: searUndead
  type: Effect
  name: Sear Undead
  target: activities[id=turnUndead].mechanic.failure
  operation: push
  value:
    type: damage
    dice:
      count: '$(Math.max(1, stats.wis.mod))'
      sides: 8
    damageType: radiant
  condition: $(meta.level >= 5)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Pushes onto `mechanic.failure`, so the damage appears on the failure branch of Turn Undead.

### 32. Bonus that depends on a skill

`stat-effect, narrative-fallback`

**Rules:** Primal Knowledge: while Raging, make some skill checks as Strength checks.

**Ours** (`data/classes/barbarian.yml`):

```yaml
- id: primalKnowledge
  type: Effect
  name: Primal Knowledge
  target: activities[id=rage].mechanic.payloads
  operation: push
  value:
    type: text
    text: "You can make ability checks using Acrobatics, Intimidation, Perception, Stealth, or Survival with Strength"
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Only Acrobatics is a real Effect (`primalKnowledgeAcr`); the rest is a text payload on Rage. Partial expression.

### 33. Reroll / extra die on a trigger

`reaction-trigger`

**Rules:** Tactical Mind: when you fail an ability check you can add 1d10 (use is not spent if it still fails).

**Ours** (`data/classes/fighter.yml`):

```yaml
- id: tacticalMind
  type: Activity
  range: self
  duration: Instantaneous
  resource: secondWind
  time: free action
  name: Tactical Mind
  condition: $(meta.level >= 2)
  mechanic:
    pattern: automatic
    trigger:
      event:
        - make_check
    target:
      type: self
    payloads:
      type: rollModifier
      modifierType: add
      dice:
        count: 1
        sides: 10
    reliable: true
```

**Rendered:** **Tactical Mind.** When you make an ability check, you add 1d10 to the roll (does not expend resource on failure).

**Why:** `trigger.event: make_check` + `rollModifier add` + `reliable: true` (apparently the "not spent on failure" flag; the engine was not read).

### 34. Reaction reducing damage

`reaction-trigger`

**Rules:** Uncanny Dodge: when an attacker you can see hits you, halve the damage.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: uncannyDodge
  type: Activity
  name: Uncanny Dodge
  time: reaction
  range: self
  duration: Instantaneous
  condition: $(meta.level >= 5)
  mechanic:
    trigger:
      event: be_hit
    pattern: automatic
    target:
      type: self
    payloads:
      type: damageReduction
      amount: half
      rounding: down
```

**Rendered:** **Uncanny Dodge.** _Trigger:_ When you are hit by an attack. _Response:_ You halve the attack's damage (round down).

### 35. Reaction with dice + stat

`reaction-trigger`

**Rules:** Parry: reduce melee damage by die + Str/Dex mod.

**Ours** (`data/classes/classOptions/fighter/battleMaster/parry.yml`):

```yaml
id: parry
summary: Use your reaction to reduce incoming melee damage.
name: Parry
type: Activity
duration: instantaneous
range: self
time: reaction
resource: superiorityDice
description: When another creature damages you with a melee attack roll, you reduce the damage by 1d$(attributes.superiorityDie)$(formatBonus(Math.max(1, stats.str.mod, stats.dex.mod))).
mechanic:
  pattern: automatic
  trigger:
    event: be_hit
  target:
    type: self
  payloads:
    - type: damageReduction
      dice:
        count: 1
        sides: $(attributes.superiorityDie)
        bonus: $(Math.max(1, stats.str.mod, stats.dex.mod))
```

**Rendered:** **Parry.** _Trigger:_ When you are hit by an attack. _Response:_ You reduce damage taken by 1d$(attributes.superiorityDie)+1.

**Why:** Maneuvers are one file each, tagged `maneuver`, and use the die size stored in the subclass Attribute `superiorityDie`. Rendering loses "melee only" because `be_hit` has no melee filter.

### 36. Reaction on a miss

`reaction-trigger, bug-candidate`

**Rules:** Precision Attack: when you miss with an attack roll, add the die to potentially hit.

**Ours** (`data/classes/classOptions/fighter/battleMaster/precisionAttack.yml`):

```yaml
id: precisionAttack
summary: Add a maneuver die to an attack roll to ensure a hit.
name: Precision Attack
type: Activity
time: free action
duration: instantaneous
range: self
resource: superiorityDice
description: When you miss with an attack roll, you add 1d$(attributes.superiorityDie) to the attack roll, potentially causing the attack to hit.
mechanic:
  pattern: automatic
  trigger:
    event: miss_with_attack
  target:
    type: self
  payloads:
    - type: rollModifier
      modifierType: add
      dice:
        count: 1
        sides: $(attributes.superiorityDie)
      targetRolls: attack
      text: add 1d$(attributes.superiorityDie) to the attack roll, potentially causing the attack to hit
```

**Rendered:** **Precision Attack.** When you miss with an attack, you add 1d$(attributes.superiorityDie) to the attack roll, potentially causing the attack to hit.

### 37. Reaction triggered by someone else's miss

`reaction-trigger, bug-candidate`

**Rules:** Riposte: when a creature misses you with a melee attack, make a melee attack against it.

**Ours** (`data/classes/classOptions/fighter/battleMaster/riposte.yml`):

```yaml
id: riposte
summary: Use your reaction to strike back when an enemy misses you.
name: Riposte
type: Activity
duration: instantaneous
range: self
time: reaction
resource: superiorityDice
description: When a creature misses you with a melee attack roll, you make a melee attack roll with a weapon or an Unarmed Strike against the creature. If you hit, add 1d ...
mechanic:
  pattern: automatic
  trigger:
    event: miss_with_attack
    attackFilter:
      classification: melee
  target:
    type: self
  payloads:
    - type: text
      text: make a melee attack roll with a weapon or Unarmed Strike against the creature; if you hit, add 1d$(attributes.superiorityDie) to damage
```

**Rendered:** **Riposte.** _Trigger:_ When you miss with an attack. _Response:_ You make a melee attack roll with a weapon or Unarmed Strike against the creature; if you hit, add 1d$(attributes.superiorityDie) to damage.

**Why:** The event `miss_with_attack` does not say whose miss; the rendered text used to read "When you miss with an attack". Fixed: `trigger.subject: creature` reads "When a creature misses you with a melee attack".

### 38. Reaction with two steps

`reaction-trigger, succession`

**Rules:** Deflect Attacks: reduce damage; if reduced to 0, spend 1 FP to redirect.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: deflectAttacks
  type: Activity
  name: Deflect Attacks
  time: reaction
  range: self
  duration: Instantaneous
  description: |
    When an attack hits you and deals Bludgeoning, Piercing, or Slashing damage, you reduce the total damage by 1d10+$(stats.dex.mod + meta.level). 
  mechanic:
    mode: succession
    blocks:
      - pattern: automatic
        trigger:
          event: be_hit
        target:
          type: self
        payloads:
          type: damageReduction
          amount: 1d10+$(stats.dex.mod + meta.level)
          source: triggering
  condition: $(meta.level >= 3)
```

**Rendered:** **Deflect Attacks.** _Trigger:_ When you are hit by an attack. _Response:_ You reduce the damage by 1d10+8.

**Why:** `mode: succession` chains blocks. Here the follow-up (Redirect Attacks) became a separate Activity with its own cost.

### 39. Follow-up that returns damage

`save-effect`

**Rules:** Redirect Attacks: target within 5 ft makes a Dex save or takes two Martial Arts dice + Dex.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: redirectAttacks
  type: Activity
  range: self
  name: Redirect Attacks
  resource: 1 focusPoints
  duration: Instantaneous
  description: |
        If you reduce the damage to 0, you redirect the force. Choose creature within 5 feet. The target must succeed on a DC $(attributes.monkSaveD ...
  mechanic:
    mode: succession
    blocks:
      - pattern: save
        name: Redirect Attack
        trigger:
          text: If you reduce the damage to 0 with Deflect Attacks
        save:
          ability: dex
          dc: $(attributes.monkSaveDC)
        target:
          type: single
          range: '5 feet'
        failure:
          type: damage
          dice:
            count: 2
            sides: $(attributes.martialArtsDie)
            bonus: $(stats.dex.mod)
          damageType: same type
        success:
          halfDamage: true
  condition: $(meta.level >= 3)
```

**Rendered:** **Redirect Attacks.** _Condition:_ If you reduce the damage to 0 with Deflect Attacks. _Dexterity Saving Throw:_ DC $(attributes.monkSaveDC), one creature within 5 feet. _Failure:_ 2d$(attributes.martialArtsDie) Same type damage. _Success:_ Half damage.

**Why:** `damageType: same type` is a free-text placeholder: the schema cannot say "same type as the triggering damage".

### 40. Reaction that reduces fall damage

`reaction-trigger`

**Rules:** Slow Fall: reduce fall damage by 5 x Monk level.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: slowFall
  type: Activity
  name: Slow Fall
  time: reaction
  range: self
  duration: Instantaneous
  description: When you fall, you reduce any fall damage you take by $(meta.level * 5).
  mechanic:
    pattern: automatic
    trigger:
      event: fall
    target:
      type: self
    payloads:
      type: damageReduction
      amount: $(meta.level * 5)
      source: fall
  condition: $(meta.level >= 4)
```

**Rendered:** **Slow Fall.** _Trigger:_ When you fall. _Response:_ You reduce any fall damage you take by 40.

### 41. Rider with a save

`save-effect, rider-on-hit`

**Rules:** Stunning Strike: once per turn on a hit spend 1 FP; Con save or Stunned.

**Ours** (`data/classes/monk.yml`):

```yaml
- id: stunningStrike
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Stunning Strike
  resource: 1 focusPoints
  description: Once per turn when you hit with an attack, the target must make a DC $(attributes.monkSaveDC) Constitution saving throw. On a failed save, the target has ...
  mechanic:
    pattern: save
    trigger:
      event: hit_with_attack
    save:
      ability: con
      dc: $(attributes.monkSaveDC)
    target:
      inherit: trigger
    failure:
      type: condition
      condition: stunned
      end: end_of_your_next_turn
    success:
      - type: statModifier
        stat: speed
        operation: multiply
        value: 0.5
        duration: start_of_your_next_turn
      - type: rollModifier
        modifierType: attacksAgainstAdvantage
        targetRolls: attack
  condition: $(meta.level >= 5)
```

**Rendered:** **Stunning Strike.** _Condition:_ When you hit a creature with an attack. _Constitution Saving Throw:_ DC $(attributes.monkSaveDC), the target. _Failure:_ The target has the Stunned condition until the end of your next turn. _Success:_ The target has its Speed halved until the start of your next turn, and attack rolls against the target have Advantage.

**Why:** `pattern: save` with both `failure` and `success` branches; `trigger.event: hit_with_attack` makes it a rider.

### 42. Damage rider with a text trigger

`rider-on-hit, narrative-fallback`

**Rules:** Sneak Attack: once per turn, extra Nd6 if you have Advantage (or an ally is adjacent).

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: sneakAttack
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Sneak Attack
  mechanic:
    trigger:
      text: when you hit with an attack with Advantage
    pattern: automatic
    target:
      inherit: trigger
    payloads:
      - type: damage
        dice:
          count: $(attributes.sneakAttackDice)
          sides: 6
        text: extra damage
```

**Rendered:** **Sneak Attack.** When you hit with an attack with Advantage, the target takes $(attributes.sneakAttackDice)d6 extra damage.

**Why:** `trigger.text` is the escape hatch when no event fits. Weapon type, ally adjacency and once-per-turn are not encoded.

### 43. Choice menu filled by later Effects

`choice-slot, rider-on-activity`

**Rules:** Cunning Strike: spend Sneak Attack dice for Poison, Trip or Withdraw.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: cunningStrike
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Cunning Strike
  condition: $(meta.level >= 5)
  mechanic:
    mode: choice
    text: "When you deal Sneak Attack damage to a creature, you can choose to spend dice from the Sneak Attack to create one of the following effects:"
    blocks: []
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `mode: choice` with `blocks: []` is an empty menu: each option is an Effect that pushes a block into `mechanic`, so subclasses and feats can add options.

### 44. Menu option as an Effect

`choice-slot, save-effect`

**Rules:** Trip (Cost: 1d6): Dex save or Prone.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: cunningStrikeTrip
  type: Effect
  target: activities[id=cunningStrike].mechanic
  operation: push
  value:
    pattern: save
    name: "Trip (Cost: 1d6)"
    save:
      ability: dex
      dc: $(attributes.cunningStrikeSave)
    target:
      inherit: trigger
      filter: Large or smaller creature
    failure:
      type: condition
      condition: prone
  condition: $(meta.level >= 5)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 45. Aura

`aura`

**Rules:** Aura of Protection: 10-ft Emanation; you and allies add Cha mod (min 1) to saves.

**Ours** (`data/classes/paladin.yml`):

```yaml
- id: auraOfProtection
  type: Activity
  time: free action
  duration: instantaneous
  name: Aura of Protection
  range: '10 feet'
  description: You radiate a protective, unseeable aura. The aura is inactive while you have the Incapacitated condition. You and your allies in the aura gain a $(forma ...
  mechanic:
    mode: succession
    blocks:
      - pattern: aura
        target:
          type: area
          aoe:
            shape: emanation
            size: '$(10)'
          range: $(range)
        text: protective aura
      - pattern: automatic
        target:
          inherit: prev_step
        payloads:
          - type: statModifier
            stat: saves
            value: $(Math.max(1, stats.cha.mod))
            operation: add
  condition: $(meta.level >= 6)
```

**Rendered:** **Aura of Protection.** A 10-foot-radius Emanation of protective aura appears centered on you. The target gains a +1 bonus to Saves.

**Why:** Aura = two blocks: `pattern: aura` defines the area, a second block applies a `statModifier` to `inherit: prev_step`. The rendered text says "+1" (the minimum), presumably because the debug character has a low Cha.

### 46. Detection

`narrative-fallback`

**Rules:** Divine Sense: know the location of Celestials, Fiends and Undead within 60 ft.

**Ours** (`data/classes/paladin.yml`):

```yaml
- id: divineSense
  type: Activity
  name: Divine Sense
  time: bonus action
  range: 60 feet
  duration: 10 minutes
  resource: channelDivinity
  description: You open your awareness to detect Celestials, Fiends, and Undead. For the duration or until you have the Incapacitated condition, you know the location o ...
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      type: text
      text: detect the location of any Celestial, Fiend, or Undead and any consecrated or desecrated object within 60 feet
  condition: $(meta.level >= 3)
```

**Rendered:** **Divine Sense.** You detect the location of any Celestial, Fiend, or Undead and any consecrated or desecrated object within 60 feet. _Duration:_ 10 minutes.

**Why:** No "detect" payload exists; the effect is a text payload so it still shows in the rendered text.

### 47. Pick one of two effects

`choice-slot`

**Rules:** Divine Spark: heal 1d8+Wis or Con save for Necrotic/Radiant damage.

**Ours** (`data/classes/cleric.yml`):

```yaml
- id: divineSpark
  type: Activity
  name: Divine Spark
  time: action
  range: 30 feet
  duration: Instantaneous
  resource: channelDivinity
  description: 'You point your Holy Symbol at another creature you can see. Roll $(meta.level >= 7 ? ''2d8'' : ''1d8'')$(formatBonus(stats.wis.mod)). You either restore ...
  mechanic:
    mode: choice
    blocks:
      - pattern: healing
        name: Heal
        target:
          type: single
          range: $(range)
        healing:
          dice:
            count: '$(meta.level >= 7 ? 2 : 1)'
            sides: 8
            bonus: $(stats.wis.mod)
          type: hitPoints
      - pattern: save
        name: Damage
        save:
          ability: con
          dc: $(attributes.spellcasting.save)
        target:
          type: single
          range: $(range)
        failure:
          type: damage
          dice:
            count: '$(meta.level >= 7 ? 2 : 1)'
            sides: 8
            bonus: $(stats.wis.mod)
          damageType:
            - necrotic
            - radiant
        success:
          halfDamage: true
  condition: $(meta.level >= 2)
```

**Rendered:** **Divine Spark.** Choose one of the following:  > **Heal**: One creature within 30 feet regains 2d8 Hit Points.  > **Damage**: _Constitution Saving Throw:_ DC 17, one creature within 30 feet. _Failure:_ 2d8 Necrotic or Radiant damage. _Success:_ Half damage.

**Why:** `mode: choice` + two `blocks`. Dice scale with `meta.level >= 7 ? 2 : 1`.

### 48. Area save with a filter

`save-effect, area`

**Rules:** Turn Undead: each Undead in 30 ft makes a Wis save or is Frightened and Incapacitated.

**Ours** (`data/classes/cleric.yml`):

```yaml
- id: turnUndead
  type: Activity
  name: Turn Undead
  time: action
  range: 30 feet
  duration: 1 minute
  resource: channelDivinity
  description: You present your Holy Symbol and censure Undead creatures. Each Undead of your choice within range must make a DC $(attributes.spellcasting.save) Wisdom  ...
  mechanic:
    pattern: save
    save:
      ability: wis
      dc: $(attributes.spellcasting.save)
    target:
      type: area
      aoe:
        shape: emanation
        size: 30
      range: $(range)
      filter: undead
    failure:
      - type: condition
        condition: frightened
        end: take_damage
      - type: condition
        condition: incapacitated
        end: take_damage
  condition: $(meta.level >= 2)
```

**Rendered:** **Turn Undead.** _Wisdom Saving Throw:_ DC 17, each undead in a 30-foot-radius Emanation centered on you. _Failure:_ Each target has the Frightened condition (ends if the target takes damage) and has the Incapacitated condition (ends if the target takes damage). _Duration:_ 1 minute.

**Why:** `filter: undead` limits targets; condition `end: take_damage` mirrors the text.

### 49. Class option chosen at level 1

`choice-slot`

**Rules:** Divine Order: Protector or Thaumaturge.

**Ours** (`data/classes/classOptions/cleric/thaumaturge.yml`):

```yaml
id: thaumaturge
summary: "Gain extra holy cantrips and bonus Religion skill checks."
name: Thaumaturge
type: Folder
children:
  - id: thaumaturgeCantrip
    type: Slot
    name: Thaumaturge Cantrip
    quantity: 1
    target: cantrip AND cleric
  - id: thaumaturgeArcana
    type: Effect
    target: skills.arcana.bonus
    operation: add
    value: $(Math.max(1, stats.wis.mod))
  - id: thaumaturgeReligion
    type: Effect
    target: skills.religion.bonus
    operation: add
    value: $(Math.max(1, stats.wis.mod))
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The class has one `Slot target: divineOrder`; each option file carries tag `divineOrder`. Options contain Effects/Slots like any folder.

### 50. Global damage rider on a spell family

`rider-on-activity`

**Rules:** Potent Spellcasting: add Wis mod to the damage of any Cleric cantrip.

**Ours** (`data/classes/classOptions/cleric/potentSpellcasting.yml`):

```yaml
id: potentSpellcastingCleric
summary: Add Wisdom modifier to the damage dealt by your cleric cantrips.
name: Potent Spellcasting
type: Folder
children:
  - type: Effect
    target: activities[tags=cantrip AND tags=damageSpell].mechanic.hit.dice.bonus
    operation: add
    value: $(stats.wis.mod)
  - type: Effect
    target: activities[tags=cantrip AND tags=damageSpell].mechanic.failure.dice.bonus
    operation: add
    value: $(stats.wis.mod)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Tag queries (`tags=cantrip AND tags=damageSpell`) address a whole family of activities.

### 51. Timed buff, mostly text

`narrative-fallback`

**Rules:** Innate Sorcery: Bonus Action, 1 minute; spell save DC +1; Advantage on spell attacks.

**Ours** (`data/classes/sorcerer.yml`):

```yaml
- id: innateSorcery
  type: Activity
  range: self
  name: Innate Sorcery
  time: bonus action
  duration: 1 minute
  description: |
    You unleash simmering magic within yourself. For the duration, you gain the following benefits:
  resource: innateSorcery
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: text
        text: "Gain a plus 1 bonus to your spell save DC, you have Advantage on the attack rolls of Sorcerer spells you cast$(meta.level >= 7 ? ', and you can use up to two Metamagic options on each spell you cast' : '')"
  condition: $(meta.level >= 1)
```

**Rendered:** **Innate Sorcery.** You gain a plus 1 bonus to your spell save DC, you have Advantage on the attack rolls of Sorcerer spells you cast, and you can use up to two Metamagic options on each spell you cast. _Duration:_ 1 minute.

**Why:** Text payload only. The DC bonus does not change `attributes.spellcasting.save` (a candidate for a `statModifier` with `form`).

### 52. Point pool, metamagic menu

`resource-pool, choice-slot`

**Rules:** Sorcery Points = level; choose 2 Metamagic options.

**Ours** (`data/classes/sorcerer.yml`):

```yaml
- id: sorceryPoints
  type: Resource
  name: Sorcery Points
  quantity: $(meta.level)
  condition: $(meta.level >= 2)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The Metamagic Slot (`target: metamagic OR classOption`, quantity `$(2)`) shows the second mini-language: a constant is still written as `$(n)`.

### 53. Metamagic that spends a point

`reaction-trigger, resource-pool`

**Rules:** Twinned Spell (1 SP): raise the effective level by 1 for the extra target.

**Ours** (`data/classes/classOptions/sorcerer/metamagic/twinnedSpell.yml`):

```yaml
id: twinnedSpell
summary: Target a second creature with a spell that normally targets only one.
name: Twinned Spell
type: Folder
children:
  - id: twinnedSpellActivity
    type: Activity
    time: free action
    duration: instantaneous
    range: self
    name: Twinned Spell
    resource: 1 sorceryPoints
    description: When you cast a spell, such as Charm Person, that can be cast with a higher-level spell slot to target an additional creature, you increase the spell's effective level by 1.
    mechanic:
      pattern: automatic
      trigger:
        event: cast_spell
      target:
        type: self
      payloads:
        - type: text
          text: increase the spell's effective level by 1 to affect an additional creature
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Every option is a free-action Activity triggered by `cast_spell`; it only describes, it does not rewrite the spell.

### 54. Metamagic with a scaling number

`scaling`

**Rules:** Careful Spell (1 SP): up to Cha mod creatures auto-succeed on the save.

**Ours** (`data/classes/classOptions/sorcerer/metamagic/carefulSpell.yml`):

```yaml
id: carefulSpell
summary: Protect chosen allies from taking full damage from area spells.
name: Careful Spell
type: Folder
children:
  - id: carefulSpellActivity
    type: Activity
    time: free action
    duration: instantaneous
    range: self
    name: Careful Spell
    resource: 1 sorceryPoints
    description: When you cast a spell that forces other creatures to make a saving throw, you protect some of those creatures from the spell's full force. Choose a numbe ...
    mechanic:
      pattern: automatic
      trigger:
        event: cast_spell
      target:
        type: multiple
        count: $(Math.max(1, stats.cha.mod))
      payloads:
        - type: text
          text: automatically succeed on saving throw against your spell and take no damage
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 55. Metamagic with a condition on prior play

`narrative-fallback`

**Rules:** Quickened Spell (2 SP): change an Action spell to a Bonus Action (not if you cast a level 1+ spell this turn).

**Ours** (`data/classes/classOptions/sorcerer/metamagic/quickenedSpell.yml`):

```yaml
id: quickenedSpell
summary: Change a spell with a casting time of 1 action to 1 Bonus Action.
name: Quickened Spell
type: Folder
children:
  - id: quickenedSpellActivity
    type: Activity
    time: free action
    duration: instantaneous
    range: self
    name: Quickened Spell
    resource: 2 sorceryPoints
    description: When you cast a spell that has a casting time of an action, you change the casting time to a Bonus Action for this casting. You can't modify a spell in t ...
    mechanic:
      pattern: automatic
      trigger:
        event: cast_spell
      target:
        type: self
      payloads:
        - type: text
          text: change the casting time of an action spell to a Bonus Action
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The "already cast a level 1+ spell" lock is only in the description.

### 56. Pact Magic is a resource, not slots

`resource-pool, restructure`

**Rules:** Warlock slots: 1 at level 1, 2 from level 2; always your highest slot level; regain on Short Rest.

**Ours** (`data/classes/warlock.yml`):

```yaml
- type: Resource
  id: pactMagicSpellSlot
  name: Pact Magic Spell Slot
  quantity: '$(meta.level >= 2 ? 2 : 1)'
  sr: all
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Warlock does not Reference a `*Caster` slot table. `pactMagicSpellSlot` is a Resource with `sr: all`, and the max level is an Attribute `ceil(level/2)`.

### 57. Invocation that edits a cantrip

`rider-on-activity`

**Rules:** Agonizing Blast: add Cha mod to Eldritch Blast damage.

**Ours** (`data/classes/classOptions/warlock/invocations/agonizingBlast.yml`):

```yaml
id: agonizingBlast
summary: "Add your Charisma modifier to the damage of your Eldritch Blast."
name: Agonizing Blast
type: Effect
target: activities[id=eldritchBlast].mechanic.hit.dice.bonus
operation: add
condition: $(meta.level >= 2)
value: $(stats.cha.mod)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 58. Invocation with a prerequisite

`prerequisite`

**Rules:** Thirsting Blade: needs Pact of the Blade; Attack action attacks twice with the pact weapon.

**Ours** (`data/classes/classOptions/warlock/invocations/thirstingBlade.yml`):

```yaml
id: thirstingBlade
summary: Attack twice with your pact weapon whenever you take the Attack action.
name: Thirsting Blade
condition: $(meta.level >= 5)
prerequisite: Pact of the Blade
prerequisiteCondition: $(attributes.pactOfTheBlade == true)
type: Folder
children:
  - type: Reference
    target:
      - extraAttack
    condition: $(attributes.pactOfTheBlade == true)
  - id: thirstingBlade
    type: Attribute
    value: true
    condition: $(attributes.pactOfTheBlade == true)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `prerequisite` is display text; `prerequisiteCondition` is the expression. The Attribute `pactOfTheBlade` is the flag that links the nodes.

### 59. Pact of the Blade

`rider-on-activity, simplified`

**Rules:** Pact of the Blade: a pact weapon uses your spellcasting ability for attack and damage.

**Ours** (`data/classes/classOptions/warlock/invocations/pactOfTheBlade.yml`):

```yaml
id: pactOfTheBladeFolder
summary: "Summon or bind a magical pact weapon in your hand."
name: Pact of the Blade
type: Folder
children:
  - id: pactOfTheBlade
    type: Attribute
    value: true
  - id: pactOfTheBladeSpellcastingRoll
    type: Effect
    target: activities[tags=weaponAttack NOT unarmed].mechanic.attack.bonus
    operation: set
    value:  $(attributes.spellcasting.attack)
  - id: pactOfTheBladeSpellcastingDamage
    type: Effect
    target: activities[tags=weaponAttack NOT unarmed].mechanic.hit.dice.bonus
    operation: set
    value:  $(attributes.spellcasting.bonus)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Simplified: the Effects retarget every non-unarmed weapon activity, not just the pact weapon.

### 60. Invocation that spends a spell slot

`resource-pool`

**Rules:** Eldritch Smite: once per turn when you hit with the pact weapon, spend a Pact Magic slot for 1d8 + 1d8 per slot level; knock Huge or smaller Prone.

**Ours** (`data/classes/classOptions/warlock/invocations/eldritchSmite.yml`):

```yaml
id: eldritchSmite
summary: Expend a spell slot to deal extra force damage and knock a target prone.
name: Eldritch Smite
condition: $(meta.level >= 5)
prerequisite: Pact of the Blade
prerequisiteCondition: $(attributes.pactOfTheBlade == true)
type: Folder
children:
  - id: eldritchSmiteActivity
    type: Activity
    range: self
    name: Eldritch Smite
    time: free action
    duration: instantaneous
    resource:
      - level1SpellSlot
    description: Once per turn when you hit a creature with your pact weapon, the target takes an extra 1d8 Force damage, plus another 1d8 per level of the spell slot. Yo ...
    mechanic:
      pattern: automatic
      trigger:
        event: hit_with_attack
      target:
        inherit: trigger
      payloads:
        - type: damage
          dice:
            count: $(1 + local.maxLevel)
            sides: 8
          damageType: force
        - type: condition
          condition: prone
          text: if it is Huge or smaller
    condition: $(attributes.pactOfTheBlade == true)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `count: $(1 + local.maxLevel)` assumes the slot level equals max level (true for Pact Magic).

### 61. At-will spell

`free-cast`

**Rules:** Fiendish Vigor: cast False Life at will without a slot.

**Ours** (`data/classes/classOptions/warlock/invocations/fiendishVigor.yml`):

```yaml
id: fiendishVigor
summary: "Cast False Life on yourself at will to gain temporary hit points."
name: Fiendish Vigor
type: Folder
children:
  - type: Reference
    target: falseLife
    overwrite:
      resource: null
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** A free cast is a `Reference` to the spell with `overwrite: resource: null`. `limited` appears to mean a once-per-long-rest free use (the engine was not read); `null` removes the cost entirely.

### 62. Sense upgrade

`stat-effect, simplified`

**Rules:** Devil's Sight: see normally in darkness, magical or not, to 120 ft.

**Ours** (`data/classes/classOptions/warlock/invocations/devilSight.yml`):

```yaml
id: devilSight
name: Devil's Sight
summary: "See normally in darkness, both magical and nonmagical, to a distance of 120 feet."
condition: $(meta.level >= 2)
type: Effect
target: attributes.senses.darkvision
operation: set
value: 120
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Reduced to darkvision 120; "magical darkness" is lost.

### 63. Resource whose die size depends on subclass level

`resource-pool, scaling`

**Rules:** Battle Master: Superiority Dice (4, 5 at level 7); die d8.

**Ours** (`data/classes/subclasses/fighter/battleMaster.yml`):

```yaml
- id: superiorityDie
  type: Attribute
  value: '$(8)'
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Die size is an Attribute so each maneuver can print `1d$(attributes.superiorityDie)`; the dice count is a Resource.

### 64. Subclass picks N options of a family

`choice-slot`

**Rules:** Maneuvers: learn 3 (5 at level 7).

**Ours** (`data/classes/subclasses/fighter/battleMaster.yml`):

```yaml
- id: maneuvers
  type: Slot
  name: Maneuvers
  target: classOption OR maneuver
  quantity: $(progression(0, 0, 3, 3, 3, 3, 5, 5))
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 65. Utility at a cost

`resource-pool`

**Rules:** Know Your Enemy: learn Immunities, Resistances and Vulnerabilities of a creature within 30 ft.

**Ours** (`data/classes/subclasses/fighter/battleMaster.yml`):

```yaml
- id: knowYourEnemy
  name: Know Your Enemy
  type: Activity
  duration: instantaneous
  time: bonus action
  range: 30 feet
  resource: superiorityDice
  description: You discern certain strengths and weaknesses of a creature you can see within range. You know whether that creature has any Immunities, Resistances, or V ...
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: text
        text: discern certain strengths and weaknesses of a creature. You know whether the creature has Immunities, Resistances, or Vulnerabilities and what they are
  condition: $(meta.level >= 7)
```

**Rendered:** **Know Your Enemy.** You discern certain strengths and weaknesses of a creature. You know whether the creature has Immunities, Resistances, or Vulnerabilities and what they are. _Range:_ 30 feet.

**Why:** Simplified: costs a Superiority Die per use instead of once per long rest with optional die restore.

### 66. Passive modifier as trait

`narrative-fallback, simplified`

**Rules:** Improved Critical: crit on 19-20.

**Ours** (`data/classes/subclasses/fighter/champion.yml`):

```yaml
- id: improvedCritical
  name: Improved Critical
  type: Trait
  description: You score a Critical Hit on a roll of 19 or 20. Then, you can move $(Math.floor(attributes.movement.walk / 2)) feet.
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** A Trait is display-only. Nothing sets a crit range anywhere.

### 67. Cantrip granted alongside Extra Attack

`rider-on-activity`

**Rules:** War Magic: when you take the Attack action you can replace one attack with a cantrip.

**Ours** (`data/core/coreExtras/extraAttackCantrip.yml`):

```yaml
type: Effect
id: extraAttackCantrip
name: Cantrip
description: a cantrip
target: traits[id=extraAttack].extra
operation: push
value:
  id: extraAttackCantrip
  name: Cantrip
  description: a cantrip
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `traits[id=extraAttack].extra` is a list that features push to; the Extra Attack trait prints the list.

### 68. Hunter's Mark as a class feature

`free-cast, resource-pool`

**Rules:** Favored Enemy: always have Hunter's Mark prepared; cast it twice without a slot, more at higher levels.

**Ours** (`data/classes/ranger.yml`):

```yaml
- type: Effect
  target: activities[id=huntersMark].resource
  operation: set
  value: favoredEnemy
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The Hunter's Mark Reference (`target: huntersMark`) plus this Effect that rewrites the spell Activity's `resource` to the class Resource (`favoredEnemy`). The class feature owns the counter; the spell stays untouched.

### 69. Wild Shape

`transformation, homebrew`

**Rules:** Wild Shape: Bonus Action; shape-shift into a known Beast form for half your Druid level in hours.

**Ours** (`data/classes/druid.yml`):

```yaml
- id: wildShapeActivity
  type: Activity
  name: Wild Shape
  time: bonus action
  range: self
  duration: $(meta.level / 2) hours
  resource: wildShape
  condition: $(meta.level >= 2)
  mechanic:
    pattern: healing
    healing:
      dice:
        bonus: $(meta.level)
      type: tempHitPoints
    target:
      type: self
    payloads:
      - text: "transform into a Beast form whose stat block replaces your physical stats"
      - text: "retain your personality, memories, and ability to speak, but you can't cast spells"
```

**Rendered:** **Wild Shape.** You gain 8 Temporary Hit Points, and transform into a Beast form whose stat block replaces your physical stats, and retain your personality, memories, and ability to speak, but you can't cast spells. _Duration:_ 4 hours.

**Why:** Homebrew: forms are statblock templates (next example), `healing.type: tempHitPoints` gives THP = level, and the resource is called Channel Nature. RAW has no THP for base Wild Shape.

### 70. Form as a character-scaled statblock

`summon, transformation`

**Rules:** Beast stat block (Land): speed 40, climb 40, Keen Senses.

**Ours** (`data/statblocks/wildShape/wildShape.yml`):

```yaml
- type: Statblock
  name: Beast of Land
  tags: [wildShapeTemplate]
  id: wildShapeBeastOfLand
  size: Medium
  category: wildShape
  classification: Beast
  ac: $(10 + stats.wis.mod)
  movement:
    walk: 40
    climb: 40
  stats:
    str: $(stats.wis.score)
    dex: $(stats.wis.score)
    con: $(stats.con.score)
    int: $(stats.int.score)
    wis: $(stats.wis.score)
    cha: $(stats.cha.score)
  senses:
    darkvision: 60
  traits:
    - name: Keen Senses
      description: "The beast has advantage on Wisdom (Perception) checks."
  actions:
    - id: bestialStrike
      name: Bestial Strike
      mechanic:
        pattern: attack
        attack:
          classification: melee
          type: weapon
          bonus: "$(attributes.spellcasting.attack)"
        target:
          type: single
          range: reach 5 feet
        hit:
          - type: damage
            dice:
              count: 1
              sides: 8
# ...
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Stats are formulas on the character (`$(stats.wis.score)`, AC `10 + Wis mod`); the Bestial Strike attack uses `attributes.spellcasting.attack`. One template instead of dozens of beasts.

### 71. Subclass that overrides a class value

`rider-on-activity`

**Rules:** Circle of the Moon: in Circle Form you gain Temporary HP equal to 3 x Druid level.

**Ours** (`data/classes/subclasses/druid/circleOfTheMoon.yml`):

```yaml
- id: moonCircleFormsTHP
  type: Effect
  target: activities[id=wildShapeActivity].mechanic.healing.dice.bonus
  operation: set
  value: $(meta.level * 3)
  condition: $(meta.level >= 3)
# Structured beast forms: only Bludgeoning/Piercing/Slashing hit payloads change to Radiant
# (e.g. the Crawler's Poison payload is untouched).
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The subclass sets `...healing.dice.bonus` on the base Wild Shape Activity.

### 72. Bulk damage-type swap by path

`rider-on-activity`

**Rules:** Improved Circle Forms: your Bestial Strike deals Radiant damage.

**Ours** (`data/classes/subclasses/druid/circleOfTheMoon.yml`):

```yaml
- id: lunarRadianceStrike
  type: Effect
  target: statblocks[tags=lunarWildShape OR tags=wildShapeTemplate].actions[id=bestialStrike].mechanic.hit[damageType=bludgeoning OR damageType=piercing OR damageType=slashing].damageType
  operation: set
  value: radiant
  condition: $(meta.level >= 6)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Query with `[damageType=...]` filters inside nested lists.

### 73. Lunar form pick

`choice-slot`

**Rules:** Circle Forms: you know 4 forms (6 at 4, 8 at 8).

**Ours** (`data/classes/subclasses/druid/circleOfTheMoon.yml`):

```yaml
- id: lunarWildShape
  type: Slot
  name: Lunar Wild Shape
  quantity: '$(meta.level >= 8 ? 8 : meta.level >= 4 ? 6 : 4)'
  target: classOption OR lunarWildShape
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 74. Multiattack pushed to all templates

`rider-on-activity`

**Rules:** Primal Strike / Multiattack for Wild Shape forms at level 5.

**Ours** (`data/classes/druid.yml`):

```yaml
- id: primalStrikeWildShape
  type: Effect
  target: statblocks[tags=wildShapeTemplate].actions
  operation: push
  condition: $(meta.level >= 5)
  value:
    id: multiattack
    name: Multiattack
    mechanic:
      pattern: automatic
      target:
        type: self
      payloads:
        - type: action
          action: attack
          attackName: Bestial Strike
          count: 2
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 75. Subclass picks a terrain

`choice-slot`

**Rules:** Circle of the Land: choose Arid, Polar, Temperate or Tropical land; get its spells.

**Ours** (`data/classes/subclasses/druid/circleOfTheLand.yml`):

```yaml
- id: circleOfTheLandType
  type: Slot
  name: Land Type
  quantity: 1
  target: circleLand OR classOption
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 76. Spell attack + upcast

`attack-roll, upcast`

**Rules:** Magic Missile: three darts of 1d4+1 Force; +1 dart per slot above 1.

**Ours** (`data/spells/level1Spells/magicMissile.yml`):

```yaml
mechanic:
  pattern: automatic
  target:
    type: multiple
    count: 3
    range: $(range)
  payloads:
    type: damage
    dice:
      count: 1
      sides: 4
      bonus: 1
    damageType: force
  upcast:
    resourceStep: 1
    modifications:
      - path: target.count
        add: 1
```

**Rendered:** **Magic Missile.** Up to 3 creatures within 120 feet take 1d4+1 Force damage. _Upcast:_ +1 target.

**Why:** Upcasting is `upcast.modifications` = list of {path, add}. The description keeps the 2024 prose; `extra:` holds the "Using a Higher-Level Spell Slot" paragraph.

### 77. Buff on many targets

`buff, concentration`

**Rules:** Bless: up to 3 creatures add 1d4 to attacks and saves for 1 minute.

**Ours** (`data/spells/level1Spells/bless.yml`):

```yaml
mechanic:
  pattern: automatic
  target:
    type: multiple
    count: 3
    range: $(range)
  text: add 1d4 to all attack rolls and saving throws
  upcast:
    resourceStep: 1
    modifications:
      - path: target.count
        add: 1
```

**Rendered:** **Bless.** Up to 3 creatures within 30 feet add 1d4 to all attack rolls and saving throws. _Concentration:_ Up to 1 minute. _Upcast:_ +1 target.

**Why:** Effect is a text string; `duration: concentration, up to 1 minute` is parsed for the concentration badge.

### 78. Curse with a rider

`rider-on-hit, narrative-fallback`

**Rules:** Hex: bonus action; extra 1d6 Necrotic on hits; disadvantage on checks with a chosen ability.

**Ours** (`data/spells/level1Spells/hex.yml`):

```yaml
mechanic:
  pattern: automatic
  target:
    type: single
    range: $(range)
  text: your attacks deal an extra 1d6 Necrotic damage to the target
  upcast:
    resourceStep: 1
    display:
      label: "longer Concentration (level 2: up to 4 hours, level 3–4: up to 8 hours, level 5+: 24 hours)"
```

**Rendered:** **Hex.** Your attacks deal an extra 1d6 Necrotic damage to the target. _Range:_ 90 feet. _Concentration:_ Up to 1 hour. _Upcast:_ longer Concentration (level 2: up to 4 hours, level 3–4: up to 8 hours, level 5+: 24 hours).

**Why:** The chosen-ability disadvantage clause is dropped from `mechanic` (still in `description`).

### 79. Reaction spell

`reaction-trigger`

**Rules:** Shield: +5 AC until the start of your next turn, including against the triggering attack.

**Ours** (`data/spells/level1Spells/shield.yml`):

```yaml
mechanic:
  mode: succession
  blocks:
    - pattern: automatic
      trigger:
        event: be_hit
      target:
        type: self
        range: $(range)
      text: gain a +5 bonus to your AC until the start of your next turn, including against the triggering attack, and take no damage from Magic Missile
```

**Rendered:** **Shield.** _Trigger:_ When you are hit by an attack. _Response:_ You gain a +5 bonus to your AC until the start of your next turn, including against the triggering attack, and take no damage from Magic Missile. _Duration:_ 1 round.

### 80. Heal with upcast

`healing, upcast`

**Rules:** Cure Wounds: touch; regain 2d8 + spellcasting modifier; +2d8 per slot above 1.

**Ours** (`data/spells/level1Spells/cureWounds.yml`):

```yaml
mechanic:
  pattern: healing
  healing:
    dice:
      count: 2
      sides: 8
      bonus: $(attributes.spellcasting.bonus)
    type: hitPoints
  target:
    type: touch
  upcast:
    resourceStep: 1
    modifications:
      - path: healing.dice.count
        add: 2
```

**Rendered:** **Cure Wounds.** One creature you touch regains 2d8+6 Hit Points. _Upcast:_ +2d8 healing.

### 81. Save-or-condition with repeat

`save-effect, condition`

**Rules:** Hold Person: Wis save or Paralyzed; repeat the save at the end of each turn.

**Ours** (`data/spells/level2Spells/holdPerson.yml`):

```yaml
mechanic:
  pattern: save
  save:
    ability: wis
    dc: $(attributes.spellcasting.save)
  target:
    type: single
    filter: humanoid
    range: $(range)
  failure:
    type: condition
    condition: paralyzed
    end: turn_repeat_save
  upcast:
    resourceStep: 1
    modifications:
      - path: target.count
        add: 1
```

**Rendered:** **Hold Person.** _Wisdom Saving Throw:_ DC 17, one humanoid within 60 feet. _Failure:_ The target has the Paralyzed condition (repeats save at end of each turn). _Concentration:_ Up to 1 minute. _Upcast:_ +1 Humanoid target.

**Why:** `end: turn_repeat_save` is one of a fixed list of condition end triggers.

### 82. Area damage with half on success

`save-effect, area`

**Rules:** Fireball: 20-ft radius sphere, Dex save, 8d6 Fire, half on a success; +1d6 per slot above 3.

**Ours** (`data/spells/level3Spells/fireball.yml`):

```yaml
mechanic:
  pattern: save
  save:
    ability: dex
    dc: $(attributes.spellcasting.save)
  target:
    type: area
    aoe:
      shape: sphere
      size: 20
    range: $(range)
  failure:
    type: damage
    dice:
      count: 8
      sides: 6
    damageType: fire
  success:
    halfDamage: true
  upcast:
    resourceStep: 1
    modifications:
      - path: failure.dice.count
        add: 1
```

**Rendered:** **Fireball.** _Dexterity Saving Throw:_ DC 17, each creature in a 20-foot-radius Sphere centered on a point within 150 feet. _Failure:_ 8d6 Fire damage. _Success:_ Half damage. _Upcast:_ +1d6 Fire damage.

### 83. Spell that interrupts another spell

`reaction-trigger, save-effect`

**Rules:** Counterspell: reaction; Con save or the spell dissipates.

**Ours** (`data/spells/level3Spells/counterspell.yml`):

```yaml
mechanic:
  pattern: save
  trigger:
    event: cast_spell
  save:
    ability: con
    dc: $(attributes.spellcasting.save)
  target:
    inherit: trigger
  failure:
    type: text
    text: the target's spell dissipates with no effect, wasting the action/reaction used (spell slot is not expended)
```

**Rendered:** **Counterspell.** _Trigger:_ When you cast a spell. _Response:_ _Constitution Saving Throw:_ DC 17, the target. _Failure:_ The target's spell dissipates with no effect, wasting the action/reaction used (spell slot is not expended).

**Why:** Result is a text payload because the schema has no "negate an action" outcome.

### 84. Summoned attacker that you command

`summon, repeat`

**Rules:** Spiritual Weapon: bonus action; melee spell attack 1d8 + mod; repeat as a Bonus Action.

**Ours** (`data/spells/level2Spells/spiritualWeapon.yml`):

```yaml
mechanic:
  pattern: attack
  attack:
    classification: melee
    type: spell
    bonus: $(attributes.spellcasting.attack)
  target:
    type: single
    range: $(range)
  hit:
    type: damage
    dice:
      count: 1
      sides: 8
      bonus: $(attributes.spellcasting.bonus)
    damageType: force
  repeat:
    action: bonus_action
  upcast:
    resourceStep: 2
    modifications:
      - path: hit.dice.count
        add: 1
```

**Rendered:** **Spiritual Weapon.** _Melee Attack Roll:_ +9, range 60 feet. _Hit:_ 1d8+6 Force damage. _Repeat:_ On subsequent turns, you can take a Bonus Action to repeat the attack. _Concentration:_ Up to 1 minute. _Upcast:_ +1d8 Force damage.

**Why:** `repeat: action: bonus_action` encodes "you can repeat the attack on later turns". The spirit itself is not a creature.

### 85. Persistent aura with a trigger list

`aura, save-effect`

**Rules:** Spirit Guardians: 15-ft Emanation, difficult terrain; Wis save when it appears, when a creature enters, or starts its turn there.

**Ours** (`data/spells/level3Spells/spiritGuardians.yml`):

```yaml
mechanic:
  mode: succession
  blocks:
    - pattern: aura
      target:
        type: area
        aoe:
          shape: emanation
          size: 15
      difficultTerrain: true
      text: protective spirits
    - pattern: save
      trigger:
        event:
          - on_cast
          - enter_area
          - start_turn
      save:
        ability: wis
        dc: $(attributes.spellcasting.save)
      target:
        inherit: prev_step
      failure:
        type: damage
        dice:
          count: 3
          sides: 8
        damageType:
          - radiant
          - necrotic
      success:
        halfDamage: true
  upcast:
    resourceStep: 1
    modifications:
      - path: blocks[1].failure.dice.count
        add: 1
```

**Rendered:** **Spirit Guardians.** A 15-foot-radius Emanation of protective spirits appears centered on you and creates Difficult Terrain. _Condition:_ When the area is created, a creature enters the area, or a creature starts its turn there. _Wisdom Saving Throw:_ DC 17. _Failure:_ 3d8 Radiant or Necrotic damage. _Success:_ Half damage. _Concentration:_ Up to 10 minutes. _Upcast:_ +1d8 Radiant or Necrotic damage.

**Why:** Aura block + save block with `trigger.event` list (`on_cast`, `enter_area`, `start_turn`) and `inherit: prev_step`.

### 86. Two-part spell

`succession`

**Rules:** Flame Blade: conjure the blade; as a Magic action make a melee spell attack 3d6 + mod.

**Ours** (`data/spells/level2Spells/flameBlade.yml`):

```yaml
mechanic:
  mode: succession
  blocks:
    - pattern: automatic
      target:
        type: self
        range: $(range)
      text: you evoke a fiery blade in your free hand that lasts for the duration. You can take the following Action while the blade persists
    - pattern: attack
      name: Flame Blade Strike
      attack:
        classification: melee
        type: spell
        bonus: $(attributes.spellcasting.attack)
      target:
        type: single
        range: 5 feet
      hit:
        type: damage
        dice:
          count: 3
          sides: 6
          bonus: $(attributes.spellcasting.bonus)
        damageType: fire
  upcast:
    resourceStep: 1
    modifications:
      - path: blocks[1].hit.dice.count
        add: 1
```

**Rendered:** **Flame Blade.** You evoke a fiery blade in your free hand that lasts for the duration. You can take the following Action while the blade persists. **Flame Blade Strike.** _Melee Attack Roll:_ +9, reach 5 feet. _Hit:_ 3d6+6 Fire damage. _Concentration:_ Up to 10 minutes. _Upcast:_ +1d6 Fire damage.

**Why:** `mode: succession` runs blocks in order. Upcast edits `blocks[1].hit.dice.count`. The data has the wrong casting time (action; RAW Bonus Action).

### 87. Summon spell

`summon`

**Rules:** Summon Beast: choose Land, Water or Air; a Bestial Spirit appears with the stat block.

**Ours** (`data/spells/level2Spells/summonBeast.yml`):

```yaml
children:
  - type: Reference
    target:
      - bestialSpiritLand
      - bestialSpiritWater
      - bestialSpiritAir
mechanic:
  pattern: automatic
  payloads:
    - type: narrative
      source: summary
```

**Rendered:** **Summon Beast.** You call forth a bestial spirit to fight alongside you. _Range:_ 90 feet. _Concentration:_ Up to 1 hour.

**Why:** The spell is a narrative stub; the creatures are separate Statblocks (`data/statblocks/summons/bestialSpirit*.yml`) referenced as children, so the spell level is passed by the slot.

### 88. Damage spell family re-tagged

`rider-on-activity`

**Rules:** Divine Smite: after hitting with a Melee weapon, spend a slot: 2d8 Radiant (+1d8 per level; +1d8 vs Fiend/Undead).

**Ours** (`data/spells/level1Spells/divineSmite.yml`):

```yaml
mechanic:
  pattern: automatic
  trigger:
    event: hit_with_attack
  target:
    inherit: trigger
  payloads:
    - type: damage
      dice:
        count: 2
        sides: 8
      damageType: radiant
  upcast:
    resourceStep: 1
    modifications:
      - path: payloads[0].dice.count
        add: 1
```

**Rendered:** **Divine Smite.** When you hit a creature with an attack, the target takes 2d8 Radiant damage. _Upcast:_ +1d8 Radiant damage.

**Why:** Simplified: the text loses the Fiend/Undead bonus (Divine Smite now says "melee weapon or Unarmed Strike" via `attackFilter`).

### 89. Spell cast from a feature (concentration extension)

`upcast, narrative-fallback`

**Rules:** Hunter's Mark: upcast lengthens concentration instead of adding damage.

**Ours** (`data/spells/level1Spells/huntersMark.yml`):

```yaml
mechanic:
  mode: succession
  blocks:
    - pattern: automatic
      target:
        type: single
        range: $(range)
      text: you mark a target as your quarry
    - pattern: automatic
      target:
        type: self
      payloads:
        - type: damage
          dice: 1d6
          damageType: force
          extra: true
          timing:
            at: onHit
            of: you
  upcast:
    resourceStep: 1
    display:
      label: "longer Concentration (level 3–4: up to 8 hours, level 5+: 24 hours)"
```

**Rendered:** **Hunter's Mark.** You mark a target as your quarry. _Range:_ 90 feet. Your attacks deal an extra 1d6 Force damage to the target. _Concentration:_ Up to 1 hour. _Upcast:_ longer Concentration (level 3–4: up to 8 hours, level 5+: 24 hours).

**Why:** `upcast.display.label` prints a string when the upcast is not a number.

### 90. Breath weapon

`save-effect, area, scaling`

**Rules:** Breath Weapon: 15-ft Cone (or 30-ft Line); Dex save; 1d10 damage, 2d10 at level 5; Prof uses per long rest.

**Ours** (`data/species/dragonborn.yml`):

```yaml
- id: breathWeapon
  type: Activity
  name: Breath Weapon
  time: action
  range: self
  duration: Instantaneous
  resource: breathWeapon
  description: |
    You exhale magical energy in a 15-foot Cone or a 30-foot Line (5 feet wide). Each creature in that area must make a DC $(8 + stats.con.mod + att ...
  mechanic:
    pattern: save
    save:
      ability: dex
      dc: $(8 + stats.con.mod + attributes.prof)
    target:
      type: area
      aoe:
        shape: cone
        size: 15
      range: $(range)
    failure:
      type: damage
      dice:
        count: "$(meta.level >= 5 ? 2 : 1)"
        sides: 10
      damageType: $(attributes.dragonicAncestryDamage || 'fire')
    success:
      halfDamage: true
```

**Rendered:** **Breath Weapon.** _Dexterity Saving Throw:_ DC 13, each creature in a 15-foot-radius Cone centered on you. _Failure:_ 2d10 Fire damage. _Success:_ Half damage.

**Why:** `damageType: $(attributes.dragonicAncestryDamage || ...)` reads the ancestry chosen in the Slot `draconicAncestry`.

### 91. Species with a lineage slot

`choice-slot`

**Rules:** Elven Lineage: choose Drow, High Elf or Wood Elf.

**Ours** (`data/species/elf.yml`):

```yaml
- id: elvenLineage
  name: Elven Lineage
  type: Slot
  target: elvenLineage
  quantity: 1
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Each lineage is a folder tagged `elvenLineage` that grants cantrips/spells at levels 3 and 5 (`condition` per Reference).

### 92. Lineage spells that are limited-use

`free-cast`

**Rules:** High Elf: at level 3 you always have Detect Magic prepared; cast it once per long rest without a slot.

**Ours** (`data/species/elf/highElf.yml`):

```yaml
id: elvenLineageHighElf
name: High Elf
tags: [elvenLineage]
type: Folder
children:
  - type: Slot
    id: highElfCantrip
    target: wizard AND cantrip
    name: High Elf Cantrip
  - type: Reference
    target: detectMagic
    condition: $(meta.level >= 3)
    overwrite:
      resource: limited
  - type: Reference
    target: mistyStep
    condition: $(meta.level >= 5)
    overwrite:
      resource: limited
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `overwrite: resource: limited` = "once per long rest, no slot".

### 93. Choice with a transformation

`choice-slot, transformation`

**Rules:** Celestial Revelation: choose Heavenly Wings, Inner Radiance or Necrotic Shroud for 1 minute.

**Ours** (`data/species/aasimar.yml`):

```yaml
- id: celestialRevelation
  type: Activity
  range: self
  name: Celestial Revelation
  time: bonus action
  duration: 1 minute
  resource: limited
  description: |
    You transform. The transformation lasts for the duration or until you end it (no action required). Once on each of your turns before it ends, yo ...
  mechanic:
    mode: choice
    prompt: transformation
    blocks:
      - name: Heavenly Wings
        pattern: automatic
        target:
          type: self
        payloads:
          - type: statModifier
            stat: flySpeed
            operation: set
            value: $(attributes.movement.walk)
          - type: text
            text: once per turn when dealing damage with an attack or spell, deal $(attributes.prof) extra Radiant damage
      - name: Inner Radiance
        pattern: automatic
        target:
          type: self
        payloads:
          - type: light
            bright: 10
            dim: 10
          - type: text
            text: at the end of each turn, each creature within 10 feet takes $(attributes.prof) Radiant damage, and once per turn deal $(attributes.prof) extra Radiant damage
      - name: Necrotic Shroud
        pattern: save
        save:
          ability: cha
          dc: $(attributes.prof + 8 + stats.cha.mod)
        target:
          type: area
          aoe:
            shape: emanation
            size: 10
          range: $(range)
        failure:
          type: condition
          condition: frightened
          end: end_of_your_next_turn
        text: 'Once per turn when dealing damage with an attack or spell, deal $(attributes.prof) extra Necrotic damage'
  condition: $(meta.level >= 3)
```

**Rendered:** **Celestial Revelation.** Choose one of the following transformations: _Duration:_ 1 minute.  > **Heavenly Wings**: You gain a Fly Speed of 30 feet, and once per turn when dealing damage with an attack or spell, deal 3 extra Radiant damage.  > **Inner Radiance**: You shed Bright Light in a 10-foot radius and Dim Light for an additional 10 feet, and at the end of each turn, each creature within 10 feet takes 3 Radiant damage, and once per turn deal 3 extra Radiant damage.  > **Necrotic Shroud**: _Charisma Saving Thr

**Why:** `mode: choice` with a named block per option; shared rider (extra damage once per turn) is repeated in each block.

### 94. Proficiency-bonus uses

`resource-pool`

**Rules:** Stonecunning: Bonus Action, Tremorsense 60 ft for 10 minutes, Prof uses per long rest.

**Ours** (`data/species/dwarf.yml`):

```yaml
- id: stonecunning
  type: Activity
  name: Stonecunning
  time: bonus action
  range: self
  duration: 10 minutes
  resource: stonecunning
  description: |
    You gain Tremorsense with a range of 60 feet for 10 minutes. You must be on a stone surface or touching a stone surface to use this Tremorsense. ...
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: statModifier
        stat: tremorsense
        value: 60
        text: while on or touching a stone surface
```

**Rendered:** **Stonecunning.** You gain Tremorsense with a range of 60 feet while on or touching a stone surface. _Duration:_ 10 minutes.

**Why:** Resource quantity `$(attributes.prof)` with `sr: 0` (long rest). Pattern for any "PB times per long rest".

### 95. Narrative species traits

`narrative-fallback`

**Rules:** Halfling Luck: reroll 1s on a d20 roll; Naturally Stealthy.

**Ours** (`data/species/halfling.yml`):

```yaml
- id: luck
  type: Trait
  name: Luck
  description: You can reroll any 1 on a D20.
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `Trait` = text-only. Used when no payload type fits.

### 96. Free choices at creation

`choice-slot`

**Rules:** Human: Skillful (one skill), Versatile (an Origin feat).

**Ours** (`data/species/human.yml`):

```yaml
- id: skillful
  name: Skillful Skill Proficiency
  type: Slot
  target: skillProficiency
  quantity: 1
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 97. Background

`reference, choice-slot`

**Rules:** Acolyte: Insight and Religion, Calligrapher's Supplies, Magic Initiate (Cleric); +2/+1 among Int, Wis, Cha.

**Ours** (`data/backgrounds/acolyte.yml`):

```yaml
id: acolyte
name: Acolyte
description: You devoted your youth to temple service, learning sacred rites and channeling divine favor.
type: Folder
children:
  - type: Reference
    target:
      - insightProficiency
      - religionProficiency
      - calligraphersTools
      - magicInitiateCleric
  - type: Effect
    target: attributes.originEligible
    operation: push
    value:
      - int
      - wis
      - cha
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Skills, tools and the origin feat are plain References; the ability trio is pushed to `attributes.originEligible`.

### 98. Background with a free choice

`choice-slot`

**Rules:** Artisan: one type of Artisan's Tools.

**Ours** (`data/backgrounds/artisan.yml`):

```yaml
- type: Slot
  target: tool NOT gamingSet NOT musicalInstrument NOT thievesTools NOT poisonersKit NOT navigatorsTools NOT herbalismKit NOT forgeryKit NOT disguiseKit OR artisansToolsProficiency
  id: artisansTools
  name: Artisan's Tools Proficiency
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The wiki gives Crafter as the feat; data has Skilled (drift).

### 99. Feat that gives a resource

`resource-pool`

**Rules:** Lucky: Luck Points = Proficiency Bonus; spend one for Advantage on a d20 test or Disadvantage on an attack against you.

**Ours** (`data/feats/origin/lucky.yml`):

```yaml
id: lucky
summary: Expend luck points to gain advantage on rolls or impose disadvantage on foes.
name: Lucky
type: Folder
children:
  - id: luckPoints
    type: Resource
    name: Luck Points
    quantity: $(attributes.prof)
    sr: 0
  - id: luckyAdvantage
    type: Activity
    time: free action
    duration: instantaneous
    range: self
    name: Luck
    description: When you roll a d20 for a D20 Test, or a creature rolls a d20 for an attack roll against you, give yourself Advantage on the roll, or impose Disadvantage ...
    mechanic:
      pattern: automatic
      target:
        type: self
      payloads:
        - type: text
          text: give yourself Advantage on a d20 test or impose Disadvantage on an attack roll against you
    resource: luckPoints
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 100. Feat as Effects on core activities

`rider-on-activity`

**Rules:** Sentinel: creatures hit by your Opportunity Attack have Speed 0; you can attack when others are hit near you.

**Ours** (`data/feats/general/sentinel.yml`):

```yaml
id: sentinel
summary: Halt moving foes in their tracks and punish enemies that attack allies.
name: Sentinel
type: Folder
children:
  - name: Ability Score Increase
    type: Effect
    target: attributes.asiPoolLimit
    operation: add
    value: 1
  - id: sentinelHalt
    name: Halt
    type: Effect
    target: activities[id=opportunityAttack].mechanic
    operation: push
    value:
      pattern: automatic
      target:
        inherit: trigger
      payloads:
        - type: statModifier
          stat: speed
          operation: set
          value: 0
  - id: sentinelGuardian
    name: Guardian
    type: Effect
    target: activities[id=opportunityAttack].mechanic.trigger
    operation: set
    value:
      text: When a creature leaves your reach, takes the Disengage action or hits a target other than you with an attack
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** `target: activities[id=opportunityAttack]...` edits a core activity. The `trigger` is replaced with a text trigger.

### 101. Feat with an ASI

`stat-effect`

**Rules:** Great Weapon Master: +1 Str; weapon damage + Proficiency Bonus with Heavy weapons; Hew on crits.

**Ours** (`data/feats/general/greatWeaponMaster.yml`):

```yaml
id: greatWeaponMaster
summary: Unleash heavy power attacks and gain bonus strikes on critical hits.
name: Great Weapon Master
type: Folder
children:
  - name: Ability Score Increase
    type: Effect
    target: attributes.asiPoolLimit
    operation: add
    value: 1
  - name: Heavy Weapon Mastery
    type: Effect
    target: activities[tags=weaponAttack and tags=heavy].mechanic.hit.dice.bonus
    operation: add
    value: $(attributes.prof)
  - id: hew
    name: Hew
    type: Activity
    time: bonus action
    range: self
    description: Immediately after you score a Critical Hit with a Melee weapon or reduce a creature to 0 Hit Points with one, you can make one attack with the same weapon.
    duration: instantaneous
    mechanic:
      pattern: automatic
      target:
        type: self
      trigger:
        event:
          - land_crit
          - drop_enemy_zero
        attackFilter:
          classification: melee
          type: weapon
      payloads:
# ...
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The ASI is `attributes.asiPoolLimit += 1`.

### 102. Feat rewriting a core activity

`rider-on-activity`

**Rules:** Tavern Brawler: Unarmed Strikes reroll 1s on damage and can push 5 ft.

**Ours** (`data/feats/origin/tavernBrawler.yml`):

```yaml
id: tavernBrawler
summary: Excel in brawling, improvised weapons, and swift grappling.
name: Tavern Brawler
type: Folder
children:
  - id: unarmedReference
    type: Reference
    target: unarmed
  - id: damageRerolls
    type: Effect
    target: activities[id=unarmed].mechanic.hit
    operation: push
    value: 
      type: text
      text: you can reroll the damage die if it rolls a 1, and you must use the new roll.
  - id: tavernBrawlerPush
    name: Push
    type: Effect
    target: activities[id=unarmed].mechanic.hit
    operation: push
    value:
      type: movement
      movementType: forced
      direction: push
      distance: 5
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 103. Feat as narrative trait

`narrative-fallback`

**Rules:** Savage Attacker: once per turn roll damage twice and use either roll.

**Ours** (`data/feats/origin/savageAttacker.yml`):

```yaml
id: savageAttacker
summary: "Reroll weapon damage dice once per turn and take the higher total."
name: Savage Attacker
- feat
- originFeat
type: Trait
description: You can reroll damage once per turn.
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** "Use the higher roll" is lost: the Trait just says "reroll damage".

### 104. Fighting style as a bare Effect

`stat-effect`

**Rules:** Archery: +2 to attack rolls with Ranged weapons.

**Ours** (`data/feats/fightingStyles/archery.yml`):

```yaml
- fightingStyle
type: Effect
target: attributes.ranged.roll
operation: add
value: 2
id: archery
summary: "Gain a +2 bonus to attack rolls made with ranged weapons."
name: Archer
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Renamed "Archer" (see homebrew doc).

### 105. Core action

`core`

**Rules:** Dodge: until your next turn attacks against you have Disadvantage; Dex saves with Advantage.

**Ours** (`data/core/coreActivities/dodge.yml`):

```yaml
id: dodge
name: Dodge
type: Activity
time: action
range: self
duration: 1 round
description: |
  Any attack roll made against you has Disadvantage if you can see the attacker, and you make Dexterity saving throws with Advantage.
```

**Rendered:** **Dodge.** Any attack roll made against you has Disadvantage if you can see the attacker, and you make Dexterity saving throws with Advantage. _Duration:_ 1 round.

**Why:** Text-only Activity; no mechanic block. Actions that exist so other things can reference them.

### 106. Core reaction others edit

`core, reaction-trigger`

**Rules:** Opportunity Attack.

**Ours** (`data/core/coreActivities/opportunityAttack.yml`):

```yaml
id: opportunityAttack
name: Opportunity Attack
type: Activity
duration: instantaneous
time: reaction
range: self
description: |
  When a creature leaves your reach, you make one melee attack with a weapon or an Unarmed Strike against the target. The attack occurs right before t ...
mechanic:
  trigger:
    event: leave_area
  pattern: automatic
  payloads:
    - type: action
      actionType: attack
```

**Rendered:** **Opportunity Attack.** _Trigger:_ When a creature leaves the area. _Response:_ You take an additional weapon attack.

### 107. Weapon as an Activity

`core, attack-roll`

**Rules:** Battleaxe: melee weapon, 1d8 Slashing (versatile 1d10).

**Ours** (`data/equipment/weapons/battleaxe.yml`):

```yaml
mechanic:
  pattern: attack
  attack:
    classification: melee
    type: weapon
    bonus: $(attributes.melee.attack)
  target:
    type: single
    range: 5 feet
  hit:
    type: damage
    dice:
      count: 1
      sides: '$(attributes.shieldEquipped == true ? 8 : 10)'
      bonus: $(attributes.melee.bonus)
    damageType: slashing
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Every weapon is an attack Activity tagged with its mastery (`topple`) and category; the character's bonuses are `attributes.melee.attack` / `.bonus`.

### 108. Weapon mastery as tag-matched Effects

`core, rider-on-activity`

**Rules:** Graze: on a miss deal damage equal to your ability modifier. Topple: Con save or Prone.

**Ours** (`data/core/coreExtras/masteryProperties.yml`):

```yaml
- type: Effect
  target: activities[tags=weaponAttack AND tags=graze ].mechanic.miss
  operation: push
  value:
    type: damage
    dice: $(attributes.prof)
  id: graze
  name: Graze
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** One Effect per property, matched on weapon tags. There is no concept of "weapons you chose".

### 109. Rule exceptions the schema cannot say

`core`

**Rules:** Extra Attack: attack twice when you take the Attack action.

**Ours** (`data/core/coreExtras/extraAttack.yml`):

```yaml
id: extraAttack
type: Trait
name: Extra Attack
description: You can attack twice per turn.
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** A Trait with text; the number of attacks is not an engine value.

### 110. Class-scaled companion

`summon, companion`

**Rules:** Steel Defender: AC 12 + Int, HP 5 + 5 x level, Force-Empowered Rend, Repair, Deflect Attack.

**Ours** (`data/statblocks/companions/steelDefender.yml`):

```yaml
type: Statblock
name: Steel Defender
id: steelDefender
category: companion
classification: Construct
tags: [steelDefender]
size: Medium
ac: "$(12 + stats.int.mod)"
hp: "$(5 + 5 * meta.level)"
movement:
  walk: 40
stats:
  str: 14
  dex: 12
  con: 14
  int: 4
  wis: 10
  cha: 6
immunities: [Poison, Charmed, Exhaustion, Poisoned]
senses:
  darkvision: 60
challenge: 0
cr: 0
traits:
  - name: Steel Bond
    description: "Add $(attributes.prof) to any ability check or saving throw the Steel Defender makes."
actions:
  - id: forceEmpoweredRend
    name: Force-Empowered Rend
    tags: [strike]
    mechanic:
      pattern: attack
      attack:
        classification: melee
        bonus: $(attributes.spellcasting.attack)
      target:
        type: single
        range: reach 5 feet
      hit:
        type: damage
        dice:
          count: 1
          sides: 8
          bonus: $(2 + stats.int.mod)
        damageType: force
  - id: repair
    name: Repair
    limit: 3/Day
    mechanic:
      pattern: healing
      target:
        text: the defender, or one Construct or object it can see within 5 feet of it
      healing:
        dice:
          count: $(2 + stats.int.mod)
# ...
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Statblocks are first-class nodes with formula fields, action lists and reactions. Features give the player a "Command" Activity that points at them.

### 111. Command a companion

`companion, narrative-fallback`

**Rules:** Primal Companion: Bonus Action command; Exceptional Training at 7.

**Ours** (`data/classes/subclasses/ranger/beastMaster.yml`):

```yaml
- id: commandPrimalCompanion
  type: Activity
  duration: instantaneous
  time: bonus action
  range: 60 feet
  name: Command Companion
  description: You command your Primal Companion beast to take an action. The beast acts during your turn and can move and use its Reaction on its own, but only takes t ...
  mechanic:
    pattern: automatic
    target:
      type: single
      range: $(range)
      filter: primalCompanion
    payloads:
      type: text
      text: command your Primal Companion beast to take any action (it otherwise only Dodges)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** The Level-7 upgrade is an Effect that pushes another text payload into the Activity. Companion name is an `Input` node.

### 112. Fixed stat block

`summon`

**Rules:** Zombie (Animate Dead): AC 8, HP 22, Undead Fortitude.

**Ours** (`data/statblocks/summons/zombie.yml`):

```yaml
type: Statblock
name: Zombie
id: zombie
size: Medium
category: summon
classification: Undead
ac: 8
hp: 22
movement:
  walk: 20
stats:
  str: 13
  dex: 6
  con: 16
  int: 3
  wis: 6
  cha: 5
immunities:
  - Poison
  - Exhaustion
  - Poisoned
senses:
  darkvision: 60
languages: understands the languages it knew in life but can't speak
traits:
  - name: Undead Fortitude
    description: If damage reduces the zombie to 0 Hit Points, it must make a Constitution saving throw with a DC of 5 + the damage taken, unless the damage is Radiant or ...
actions:
  - id: slam
    name: Slam
# ...
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 113. Frenzy as a rider text

`rider-on-activity, simplified`

**Rules:** Berserker Frenzy: while Raging with Reckless Attack, first hit each turn deals extra d6s equal to Rage damage.

**Ours** (`data/classes/subclasses/barbarian/berserker.yml`):

```yaml
- id: frenzy
  type: Effect
  target: activities[id=recklessAttack].mechanic.payloads
  operation: push
  value:
    type: text
    text: deal extra $(attributes.rageDamage)d6 damage to the first creature hit on your turn while Rage is active
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 114. Healing pool with a bug

`resource-pool, bug`

**Rules:** Healing Light: pool of 1 + level d6; spend up to Cha mod dice (min 1) as a Bonus Action.

**Ours** (`data/classes/subclasses/warlock/celestialPatron.yml`):

```yaml
- id: healingLight
  type: Activity
  duration: instantaneous
  name: Healing Light
  time: bonus action
  range: 60 feet
  resource: healingLight
  description: Heal yourself or a creature you can see. The target regains 1d6 Hit Points per charge expeded, up to a maximum of $(Math.min(1, stats.cha.mod))d6 Hit Points.
  mechanic:
    pattern: healing
    target:
      type: single
      range: 60 feet
    healing:
      dice:
        count: $(Math.min(1, stats.cha.mod))
        sides: 6
      type: hitPoints
    text: per charge expended
  condition: $(meta.level >= 3)
```

**Rendered:** **Healing Light.** One creature within 60 feet regains -1d6 Hit Points. Per charge expended.

**Why:** `Math.min(1, stats.cha.mod)` should be `Math.max(1, ...)`; rendered text reads "regains -1d6".

### 115. Telepathy

`narrative-fallback`

**Rules:** Awakened Mind: telepathic bond within Cha mod miles for Warlock-level minutes.

**Ours** (`data/classes/subclasses/warlock/greatOldOnePatron.yml`):

```yaml
- id: awakenedMind
  type: Activity
  name: Awakened Mind
  time: bonus action
  range: 30 feet
  duration: $(meta.level) minutes
  description: |
    You form a telepathic connection between your mind and the mind of another. Choose one creature you can see within 30 feet of yourself. You and  ...
  mechanic:
    pattern: automatic
    text: You form a telepathic connection between your mind and the mind of another to communicate telepathically while within $(Math.max(1, stats.cha.mod)) miles
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 116. Absorb pool

`resource-pool, narrative-fallback`

**Rules:** Arcane Ward: a ward with 2 x level + Int HP; regains HP when you cast Abjuration spells.

**Ours** (`data/classes/subclasses/wizard/abjurer.yml`):

```yaml
- id: arcaneWard
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Arcane Ward
  resource: limited
  description: |
    When you cast an Abjuration spell with a spell slot, you weave magic around yourself for protection. You simultaneously use a strand of the spel ...
  mechanic:
    pattern: automatic
    trigger:
      event: cast_spell
      spellFilter:
        school: abjuration
    target:
      type: self
    payloads:
      - type: text
        text: create a ward with $(2 * meta.level + stats.int.mod) Hit Points that absorbs damage taken; regains HP equal to twice the level of Abjuration spells cast or spell slots expended as a Bonus Action
  condition: $(meta.level >= 3)
```

**Rendered:** **Arcane Ward.** When you cast a spell, you create a ward with 22 Hit Points that absorbs damage taken; regains HP equal to twice the level of Abjuration spells cast or spell slots expended as a Bonus Action.

**Why:** The ward's HP is not tracked as a resource; it is a text payload with a formula.

### 117. Dice rolled in advance

`narrative-fallback`

**Rules:** Portent: after a long rest roll two d20s; replace a D20 Test with one.

**Ours** (`data/classes/subclasses/wizard/diviner.yml`):

```yaml
- id: portent
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Portent
  description: "Whenever you finish a Long Rest, glimpses on the future press on your awareness. Roll 2d20s and record the numbers rolled. You can replace any D20 Test  ...
  mechanic:
    pattern: automatic
    trigger:
      event: long_rest
    target:
      type: self
    payloads:
      - type: text
        text: "roll 2d20s and record the numbers; replace any D20 Test made by you or a creature you see with one of these foretelling rolls"
  condition: $(meta.level >= 3)
```

**Rendered:** **Portent.** When you long rest, you roll 2d20s and record the numbers; replace any D20 Test made by you or a creature you see with one of these foretelling rolls.

### 118. Subclass rider on a core spell

`rider-on-activity`

**Rules:** Evoker Potent Cantrip: when a cantrip misses or its save succeeds, the target still takes half damage.

**Ours** (`data/classes/subclasses/wizard/evoker.yml`):

```yaml
- id: potentCantripEffect
  type: Effect
  target: activities[tags=cantrip].mechanic.miss.halfDamage
  operation: set
  value: true
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 119. Feature split in two nodes

`restructure`

**Rules:** Hand of Harm: Unarmed hit, 1 FP, extra Necrotic die + Wis; at level 6 also Poisoned.

**Ours** (`data/classes/subclasses/monk/mercy.yml`):

```yaml
- id: handOfHarm
  type: Activity
  time: free action
  duration: instantaneous
  range: self
  name: Hand of Harm
  resource: 1 focusPoints
  description: 'Once per turn when you hit a creature with an Unarmed Strike and deal damage, you deal 1d$(attributes.martialArtsDie)+$(stats.wis.mod) extra Necrotic da ...
  mechanic:
    pattern: automatic
    trigger:
      event: hit_with_attack
      attackFilter:
        type: unarmed
    target:
      inherit: trigger
    payloads:
      - type: damage
        dice:
          count: 1
          sides: $(attributes.martialArtsDie)
          bonus: $(stats.wis.mod)
        damageType: necrotic
      - type: condition
        condition: poisoned
        end: end_of_your_next_turn
```

**Rendered:** **Hand of Harm.** When you hit a creature with an attack, the target takes 1d$(attributes.martialArtsDie) Necrotic damage, and the target has the Poisoned condition until the end of your next turn.

**Why:** Physician's Touch (L6) is merged into the description via `$(meta.level >= 6 ? ... )`.

### 120. Choose-one rider on the monk's Flurry

`choice-slot, rider-on-hit`

**Rules:** Open Hand Technique: on a Flurry hit, Addle, Push or Topple.

**Ours** (`data/classes/subclasses/monk/openHand.yml`):

```yaml
- id: openHandTechnique
  type: Activity
  name: Open Hand Technique
  time: free action
  range: self
  duration: Instantaneous
  description: |
    Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target.
  mechanic:
    mode: choice
    text: "Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target:"
    blocks:
      - pattern: automatic
        name: Addle
        target:
          inherit: trigger
        payloads:
          type: restriction
          blocks:
            - opportunityAttacks
          duration: start_of_its_next_turn
      - pattern: save
        name: Push
        save:
          ability: str
          dc: $(attributes.monkSaveDC)
        target:
          inherit: trigger
        failure:
          type: movement
          movementType: forced
          direction: push
          distance: 15
      - pattern: save
        name: Topple
        save:
          ability: dex
          dc: $(attributes.monkSaveDC)
        target:
          inherit: trigger
# ...
```

**Rendered:** **Open Hand Technique.** Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target:  > **Addle**: The target can't make Opportunity Attacks until the start of its next turn.  > **Push**: _Strength Saving Throw:_ DC $(attributes.monkSaveDC), the target. _Failure:_ The target is pushed up to 15 feet away.  > **Topple**: _Dexterity Saving Throw:_ DC $(attributes.monkSaveDC), the target. _Failure:_ The target is Prone.

### 121. Spell-like activity from a subclass

`teleport`

**Rules:** Shadow Step: Bonus Action, teleport 60 ft to Dim Light/Darkness, Advantage on next melee attack.

**Ours** (`data/classes/subclasses/monk/shadows.yml`):

```yaml
- id: shadowStep
  type: Activity
  name: Shadow Step
  time: bonus action
  range: 60 feet
  duration: Instantaneous
  description: While entirely within Dim Light or Darkness, you teleport up to 60 feet to an unoccupied space you can see that is also in Dim Light or Darkness. You the ...
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: teleport
        distance: 60
        text: to an unoccupied space in Dim Light or Darkness
      - type: rollModifier
        modifierType: advantage
        targetRolls: attack
        text: gain Advantage on your next melee attack before the end of the current turn
  condition: $(meta.level >= 6)
```

**Rendered:** **Shadow Step.** You teleport up to 60 feet to an unoccupied space in Dim Light or Darkness and gain Advantage on your next melee attack before the end of the current turn. _Range:_ 60 feet.

### 122. Duplicate-name states

`state-toggle`

**Rules:** Bladesong: Bonus Action 1 minute; AC + Int, speed + 10, advantage on Acrobatics.

**Ours** (`data/classes/subclasses/wizard/bladesinger.yml`):

```yaml
- id: bladesong
  type: Activity
  range: self
  name: Bladesong
  time: bonus action
  resource: bladesong
  duration: 1 minute
  description: |
    You invoke an elven magic called the Bladesong, provided you aren't wearing armor or using a Shield. While the Bladesong is active, you gain the ...
  mechanic:
    pattern: automatic
    target:
      type: self
    payloads:
      - type: statModifier
        stat: ac
        value: $(Math.min(1, stats.int.mod))
        operation: add
      - type: rollModifier
        modifierType: add
        dice:
          count: 0
          sides: 0
          bonus: $(Math.min(1, stats.int.mod))
        targetRolls: save
        saveFilter:
          ability: con
        text: add a $(Math.max(1, stats.int.mod)) bonus to Concentration saving throws
      - type: text
        text: your speed increases by 10 feet, you gain Advantage on Acrobatics checks, and whenever you attack with a weapon with which you have proficiency, you can do so with a $(formatBonus(attributes.spellcasting.attack)) attack roll and a $(formatBonus(attributes.spellcasting.bonus)) damage bonus.
  condition: $(meta.level >= 3)
```

**Rendered:** **Bladesong.** You gain a +1 bonus to AC and add a 6 bonus to Concentration saving throws, and your speed increases by 10 feet, you gain Advantage on Acrobatics checks, and whenever you attack with a weapon with which you have proficiency, you can do so with a +9 attack roll and a +6 damage bonus. _Duration:_ 1 minute.

**Why:** Bug: `Math.min(1, stats.int.mod)` (see suspected bugs).

### 123. Death-triggered rider

`reaction-trigger`

**Rules:** Dark One's Blessing: when you reduce an enemy to 0 HP gain THP = Cha mod + level.

**Ours** (`data/classes/subclasses/warlock/fiendPatron.yml`):

```yaml
- id: darkOnesBlessing
  type: Activity
  range: self
  name: Dark One's Blessing
  time: free action
  duration: instantaneous
  description: When you reduce an enemy to 0 Hit Points, you gain $(meta.level + stats.cha.mod) Temporary Hit Points. You also gain this benefit if someone else reduces ...
  mechanic:
    pattern: healing
    trigger:
      event: drop_enemy_zero
    target:
      type: self
    healing:
      type: tempHitPoints
      dice:
        count: 0
        sides: 0
        bonus: $(meta.level + stats.cha.mod)
  condition: $(meta.level >= 3)
```

**Rendered:** **Dark One's Blessing.** When you reduce an enemy to 0 Hit Points, you gain 7 Temporary Hit Points.

### 124. Roll modifier on someone else's roll

`reaction-trigger`

**Rules:** Bend Luck: reaction; add or subtract 1d4 on another creature's d20 Test.

**Ours** (`data/classes/subclasses/sorcerer/wildMagic.yml`):

```yaml
- id: bendLuck
  type: Activity
  duration: instantaneous
  name: Bend Luck
  time: reaction
  range: 60 feet
  resource: 1 sorceryPoints
  description: You twist fate using your wild magic. Immediately after another creature you can see rolls the d20 for a D20 Test, roll 1d4 and apply the number rolled a ...
  mechanic:
    pattern: automatic
    trigger:
      text: Immediately after another creature you can see rolls the d20 for a D20 Test
    target:
      inherit: trigger
    payloads:
      - type: rollModifier
        modifierType: add
        dice:
          count: 1
          sides: 4
        targetRolls:
          - attack
          - check
          - save
        text: apply 1d4 as a bonus or penalty (your choice) to the d20 roll
  condition: $(meta.level >= 6)
```

**Rendered:** **Bend Luck.** _Trigger:_ Immediately after another creature you can see rolls the d20 for a D20 Test. _Response:_ The target apply 1d4 as a bonus or penalty (your choice) to the d20 roll. _Range:_ 60 feet.

### 125. Subclass spell table

`reference, level-gate`

**Rules:** Life Domain spells: always prepared at 3, 5 and 7.

**Ours** (`data/classes/subclasses/cleric/life.yml`):

```yaml
- type: Reference
  target:
    - aid
    - bless
    - cureWounds
    - lesserRestoration
  condition: $(meta.level >= 3)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** One `Reference` per row of the wiki table with `condition: $(meta.level >= N)`. Missing spells are silently skipped (see data-review D1).

### 126. Always-prepared + free once a day (not modelled)

`free-cast, simplified`

**Rules:** Paladin's Smite: Divine Smite always prepared; cast once per long rest without a slot.

**Ours** (`data/classes/paladin.yml`):

```yaml
- type: Reference
  target: divineSmite
  condition: $(meta.level >= 2)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Only the Reference exists; the free cast is dropped.

### 127. Non-spell activity from a feature

`free-cast`

**Rules:** Wild Companion: use Wild Shape or a slot to cast Find Familiar.

**Ours** (`data/classes/druid.yml`):

```yaml
- id: wildCompanion
  type: Reference
  target: findFamiliar
  condition: $(meta.level >= 2)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Reference only; the cost and the "Fey, vanishes at long rest" flavor are lost.

### 128. Cleric Channel Divinity pool

`resource-pool`

**Rules:** Channel Divinity: two uses (three at 6); one regained on Short Rest.

**Ours** (`data/classes/cleric.yml`):

```yaml
- id: channelDivinity
  type: Resource
  name: Channel Divinity
  quantity: '$(meta.level >= 6 ? 3 : 2)'
  sr: 1
  condition: $(meta.level >= 2)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 129. Elemental affinity picked at 6

`choice-slot`

**Rules:** Draconic Elemental Affinity: choose damage type.

**Ours** (`data/classes/subclasses/sorcerer/draconic.yml`):

```yaml
- id: elementalAffinity
  type: Slot
  name: Elemental Affinity
  condition: $(meta.level >= 6)
  target: classOptions OR elementalAffinity
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 130. Aberrant with typo

`bug`

**Rules:** Psychic Defenses: Resistance to Psychic, Advantage vs Charmed and Frightened.

**Ours** (`data/classes/subclasses/sorcerer/aberrant.yml`):

```yaml
- id: pyschicDefenses
  type: Reference
  condition: $(meta.level >= 6)
  target:
    - psychicResistance
    - charmedAdvantage
    - frightenedAdvantage
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** Id spelled `pyschicDefenses` (harmless but confusing).

### 131. Skill expertise slot

`choice-slot`

**Rules:** Expertise: choose two skills.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: rogueExpertise1
  type: Slot
  name: Expertise
  quantity: 2
  target: skillExpertise
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 132. Bard half proficiency

`reference`

**Rules:** Jack of All Trades.

**Ours** (`data/classes/bard.yml`):

```yaml
- id: jackOfAllTrades
  type: Reference
  condition: $(meta.level >= 2)
  target:
    - acrobaticsHalfProficiency
    - animalHandlingHalfProficiency
    - arcanaHalfProficiency
    - athleticsHalfProficiency
# ...
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** 18 references in the file; `*HalfProficiency` nodes are Effects per skill.

### 133. Reliable Talent as a floor on rolls

`stat-effect`

**Rules:** Reliable Talent: d20 roll of 9 or lower counts as 10 for proficient skills.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: reliableTalent
  type: Effect
  target: skills[proficiency>=1].min
  operation: set
  value: 10
  condition: $(meta.level >= 7)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

### 134. Evasion as a Trait

`narrative-fallback`

**Rules:** Evasion: Dex save for half damage becomes none on success, half on failure.

**Ours** (`data/classes/rogue.yml`):

```yaml
- id: evasion
  type: Trait
  name: Evasion
  description: When you're subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed a ...
  condition: $(meta.level >= 7)
```

**Rendered:** (not an Activity; applied to character data or shown as a trait line)

**Why:** No payload type models "save outcome replacement", so it is a display Trait.

