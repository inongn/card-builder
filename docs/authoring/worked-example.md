# Worked example: Fighter and Battle Master

Part of the [authoring docs](README.md). This walks the Fighter class
(`data/classes/fighter.yml`) and the Battle Master subclass
(`data/classes/subclasses/fighter/battleMaster.yml` plus
`data/classes/classOptions/fighter/battleMaster/*.yml`) feature by feature
as if porting them from a PDF. For each feature: a paraphrase of the rule,
the reasoning, the YAML as it exists in the repo, and what the sheet
renders (real output from a level-8 Battle Master sample,
`sample_fighter_battleMaster`, proficiency bonus +3, Strength or Dexterity
modifier +3).

Pattern numbers refer to [patterns.md](patterns.md). Field details are in
[schema-reference.md](schema-reference.md) and
[mechanic-reference.md](mechanic-reference.md).

The level cap is 8, so features from level 9 on (Indomitable, the later
Battle Master features) are not ported and are not in the data.

## 0. The file set

```
data/classes/fighter.yml                                  one Folder, tag: class
data/classes/subclasses/fighter/battleMaster.yml          one Folder, tag: fighterSubclass
data/classes/classOptions/fighter/battleMaster/<id>.yml   one file per maneuver, tag: maneuver
public/class/fighter.webp                                 artwork (see checklist)
public/subclass/battlemaster.webp
```

Also touched outside `data/`: `SLOT_STEPS` entries for the Slot ids
(`src/features/builder/steps.ts`), the 14 x 6 sample characters
(`tools/generateSamples.mjs`) and `locales/es/data.json`. See
[checklist.md](checklist.md).

## 1. Class skeleton

Source (paraphrase): "Fighter. Hit Point Die D10. Saving throws Strength
and Constitution. Skills choose two from Acrobatics, Animal Handling,
Athletics, History, Insight, Intimidation, Persuasion, Perception,
Survival. Weapons Simple and Martial. Armor Light, Medium, Heavy and
Shield."

Reasoning: the class table is a list of independent facts. Each becomes a
node in `children`: Attribute (P2), Reference (P3, P4), Slot (P5). The
folder carries the tag `class` (P1).

```yaml
id: fighter
name: Fighter
description: Unmatched martial experts skilled with every weapon and armor to dominate the battlefield.
tags:
  - class
type: Folder
children:
  - id: hitDie
    type: Attribute
    value: 10
  - id: weaponMastery
    type: Attribute
    value: true
  - type: Reference
    value:
      - strSave
      - conSave
  - type: Reference
    value:
      - simpleWeaponProficiency
      - martialWeaponProficiency
      - lightArmorTraining
      - mediumArmorTraining
      - heavyArmorTraining
      - shieldTraining
  - id: fighterskillproficiencies
    type: Slot
    name: Fighter Skill Proficiencies
    quantity: 2
    target: acrobaticsProficiency OR animalHandlingProficiency OR ...
```

Rendering: these are not activities; they appear on the sheet as saving
throw and skill proficiency markers and in the proficiency lists.
`weaponMastery: true` is a marker Attribute: no code under `src/` reads
it (open questions); the `masteryProperties` Reference in 2.3 is what
has an effect.

Not copied: the `- id: CoreFighterTraits` child with no type. It is a leftover.

## 2. Level 1

### 2.1 Fighting Style

Source: "You gain a Fighting Style feat of your choice."

Reasoning: a choice from a tagged group (P8). Fighting styles are feats
tagged `fightingStyle` (`data/feats/fightingStyles/`). Fighter also allows
`arcaneWarrior`.

```yaml
- id: fightingStyle
  name: Fighting Style
  type: Slot
  target: fightingStyle OR arcaneWarrior
```

Each style is itself a node, for example Defense
(`data/feats/fightingStyles/defense.yml`, pattern P37), one Effect
`attributes.ac add 1`. Note that in the data the clause "while wearing
armor" is lost (see [open-questions.md](open-questions.md)).

### 2.2 Second Wind

Source: "You have a limited well of stamina. On your turn, you can use a
Bonus Action to regain Hit Points equal to 1d10 plus your Fighter level.
You can use this twice. You regain one expended use when you finish a
Short Rest, and all uses when you finish a Long Rest. The number of uses
increases to three at level 4 and ..."

Reasoning, in three pieces:

1. The usable thing is an Activity with `time: bonus action` (P50).
2. The limited uses are a Resource with the same id (P17, `sr: 1`
   because one use returns on a short rest). The uses column is a
   `progression` list (P11).
3. The Activity points to the Resource with `resource: secondWind`.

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
- id: secondWind
  name: Second Wind
  type: Resource
  quantity: $(progression(2, 2, 2, 3, 3, 3, 3, 3))
  sr: 1
```

Rendering: `**Second Wind.** You regain 1d10+8 Hit Points.` at level 8 (the
second sentence is the Tactical Shift upgrade, 3.2).

Decision notes: the Activity has no `description`. Pending changes move
prose out of Activities with mechanics anyway; the mechanic already says
everything.

### 2.3 Weapon Mastery

Source: "Your training with weapons allows you to use the mastery
properties of three kinds of Simple or Martial weapons of your choice."

Reasoning: the `masteryProperties` Reference (P47) brings the shared
Effects that push the mastery payloads onto every weapon Activity tagged
with a property. There is no per-weapon "chosen mastery" choice in the
data: all of the character's tagged weapons get the property. The
`weaponMastery: true` Attribute is carried by martial classes but is not
read by any code (open questions).

```yaml
- id: masteryProperties
  type: Reference
  target: masteryProperties
```

Rendering: a weapon's card gains the property's payload, e.g. Slow adds a
`statModifier speed -10` to its `hit`.

## 3. Level 2 to 5

### 3.1 Action Surge (level 2)

Source: "On your turn, you can take one additional action, except the Magic
action. Once you do so, you must finish a Short or Long Rest before you can
do so again."

Reasoning: an Activity that grants an action (P52), a free action, a
Resource with `sr: all` (P16). Starts at level 2: both Activity and
Resource carry `condition: $(meta.level >= 2)`, and the Resource
`progression` starts with 0 (P12). The "except the Magic action" text is
part of the renderer string for `actionType: general`.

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
    target: {type: self}
    payloads:
      type: action
      actionType: general
      count: 1
- id: actionSurge
  type: Resource
  condition: $(meta.level >= 2)
  name: Action Surge
  quantity: $(progression(0, 1, 1, 1, 1, 1, 1, 1))
  sr: all
```

Rendering: `**Action Surge.** You take one additional action, except the
Magic action.`

Level 17 gives a second use. It is beyond the cap; if the cap were raised,
only the `progression` list would change.

### 3.2 Tactical Mind (level 2)

Source: "When you fail an ability check, you can expend a use of Second
Wind. Rather than regaining Hit Points, you roll 1d10 and add the number
rolled to the ability check, potentially turning it into a success. If the
check still fails, this use of Second Wind isn't expended."

Reasoning: a reaction-like Activity on `make_check`, spending the *other*
feature's Resource (P19). The "not expended on failure" clause is the
`reliable: true` flag. The d10 is a `rollModifier` (legacy `modifierType:
add`).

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
    target: {type: self}
    payloads:
      type: rollModifier
      modifierType: add
      dice: {count: 1, sides: 10}
    reliable: true
```

Rendering: `**Tactical Mind.** When you make an ability check, you add 1d10
to the roll (does not expend resource on failure).`

The "fail" in the source is not captured: the trigger is `make_check`
although `fail_check` exists in the event enum (used by Artificer and
Soulknife data). Prefer `fail_check` when the rule says "when you fail";
see [open-questions.md](open-questions.md).

### 3.3 Fighter Subclass (level 3)

Source: "You gain a Fighter subclass of your choice."

```yaml
- id: fighterSubclass
  name: Fighter Subclass
  condition: $(meta.level >= 3)
  type: Slot
  target: fighterSubclass
```

(P6). The Slot id is registered as a subclass step in `steps.ts`. Every
subclass folder tagged `fighterSubclass` appears as an option. The
subclass's art goes in `public/subclass/`.

### 3.4 Ability Score Improvement / feat (levels 4, 6, 8)

Source: "You gain the Ability Score Improvement feat or another feat of
your choice." Fighters also get them at 6 and 8.

```yaml
- id: level4feat
  name: Level 4 Feat
  type: Slot
  quantity: 1
  target: feat
  condition: $(meta.level >= 4)
```

(P7), repeated for `level6feat` and `level8feat`. Level 4 is the same
shape. The Ability Score Improvement feat is a Folder with an `add` to
`attributes.asiPoolLimit` (P44).

### 3.5 Extra Attack (level 5)

Source: "You can attack twice, instead of once, whenever you take the Attack
action on your turn."

```yaml
- type: Reference
  target:
    - extraAttack
  condition: $(meta.level >= 5)
```

(P49). `extraAttack` is a shared Trait in
`data/core/coreExtras/extraAttack.yml`; other classes and Beast Master
extend it with `traits[id=extraAttack].extra`.

### 3.6 Tactical Shift (level 5)

Source: "Whenever you activate your Second Wind with a Bonus Action, you
can also move up to half your Speed without provoking Opportunity
Attacks."

Reasoning: an upgrade of an earlier Activity, so it is an Effect that
pushes a block (P60). The distance is half the walking speed rounded to a
multiple of 5, written as an expression.

```yaml
- id: tacticalShift
  type: Effect
  target: activities[id=secondWind].mechanic
  operation: push
  value:
    pattern: automatic
    target: {type: self}
    payloads:
      type: movement
      movementType: allow
      distance: $(Math.floor(attributes.movement.walk / 2 / 5) * 5)
      provokesOpportunityAttacks: false
  condition: $(meta.level >= 5)
```

Rendering (appended to Second Wind): `You move up to 15 feet without
provoking Opportunity Attacks.`

The block pushed onto a single-block mechanic turns Second Wind's
mechanic into a succession. That works because the describer treats
multiple blocks as a succession.

## 4. Battle Master (levels 3 to 8)

The subclass file is a Folder tagged `fighterSubclass`. Features that
start at level 3 need no `condition` (P9).

### 4.1 Combat Superiority: dice, DC, maneuvers

Source: "You learn three maneuvers of your choice from the maneuver list.
You have four Superiority Dice, d8s (a d10 at level 10 ...). A superiority
die is expended when you use it. You regain all of your expended
Superiority Dice when you finish a Short or Long Rest. You gain another
Superiority Die at level 7. Maneuver saving throw DC = 8 + Proficiency
Bonus + your Strength or Dexterity modifier. You learn two more maneuvers
at level 7."

Reasoning: four independent facts, four nodes:

```yaml
- id: superiorityDie
  type: Attribute
  value: '$(8)'
- id: superioritySave
  type: Attribute
  value: $(8 + attributes.prof + Math.max(stats.str.mod, stats.dex.mod))
- id: maneuvers
  name: Maneuvers
  type: Slot
  target: classOption OR maneuver
  quantity: $(progression(0, 0, 3, 3, 3, 3, 5, 5))
- id: superiorityDice
  name: Combat Superiority
  type: Resource
  quantity: '$(meta.level >= 7 ? 5 : 4)'
  sr: all
```

- the die size is an Attribute so every maneuver can write
  `1d$(attributes.superiorityDie)` and a later level 10 change touches one
  place (P11, P13);
- the DC is an Attribute so every save maneuver shares it (P59);
- the maneuver choices are a Slot over the group tag (P63) with the count
  as a progression (3 at level 3, 5 at level 7, so the list starts with two
  0s);
- the pool is a Resource (P18) with a ternary for the level 7 increase.

### 4.2 Student of War (level 3)

Source: "You gain proficiency with one type of Artisan's Tools of your
choice and one skill of your choice from the Fighter's skill list."

Reasoning: two Slots (P5, P76). The tool query excludes the tool types
that are not Artisan's Tools.

```yaml
- id: studentOfWarSkill
  name: Student of War Skill Proficiency
  type: Slot
  target: acrobaticsProficiency OR ... OR survivalProficiency
  quantity: 1
- id: studentOfWarTool
  name: Student of War Tool Proficiency
  type: Slot
  target: tool NOT gamingSet NOT musicalInstrument NOT thievesTools NOT poisonersKit NOT navigatorsTools NOT herbalismKit NOT forgeryKit NOT disguiseKit OR artisansToolsProficiency
  quantity: 1
```

### 4.3 Maneuvers

Each maneuver is one file, an Activity tagged `maneuver`, `resource:
superiorityDice`, and a mechanic. They show the main trigger shapes.

Ambush (rolls): a bonus die on a Stealth check or initiative (P58).

```yaml
id: ambush
tags: [maneuver]
type: Activity
time: free action
duration: instantaneous
range: self
resource: superiorityDice
mechanic:
  pattern: automatic
  target: {type: self}
  payloads:
    - type: rollModifier
      mode: bonus
      dice: 1d$(attributes.superiorityDie)
      rolls:
        - {kind: check, ability: dex, skill: stealth}
        - {kind: initiative}
```

Precision Attack (event trigger, legacy roll modifier):

```yaml
mechanic:
  pattern: automatic
  trigger: {event: miss_with_attack}
  target: {type: self}
  payloads:
    - type: rollModifier
      modifierType: add
      dice: {count: 1, sides: $(attributes.superiorityDie)}
      targetRolls: attack
      text: add 1d$(attributes.superiorityDie) to the attack roll, potentially causing the attack to hit
```

Rendering: `**Precision Attack.** When you miss with an attack, you add 1d8 to
the attack roll, potentially causing the attack to hit.`

Parry (reaction, damage reduction, P57):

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

Rendering: `**Parry.** _Trigger:_ When you are hit by an attack. _Response:_ You
reduce damage taken by 1d8+3.`

Pushing Attack (rider save, P59):

```yaml
mechanic:
  pattern: save
  trigger: {event: hit_with_attack}
  save: {ability: str, dc: $(attributes.superioritySave)}
  target: {inherit: trigger}
  failureOrSuccess:
    type: damage
    dice: {count: 1, sides: $(attributes.superiorityDie)}
  failure:
    - {type: movement, movementType: forced, direction: push, distance: 15}
```

Rendering: `**Pushing Attack.** _Condition:_ When you hit a creature with an
attack. _Strength Saving Throw:_ DC 14, the target. _Failure or Success:_
1d8 damage. _Failure:_ The target is pushed up to 15 feet away.`

Riposte (reaction with a text payload because the rule is a whole attack):

```yaml
time: reaction
mechanic:
  pattern: automatic
  trigger:
    event: miss_with_attack
    attackFilter: {classification: melee}
  target: {type: self}
  payloads:
    - type: text
      text: make a melee attack roll with a weapon or Unarmed Strike against the creature; if you hit, add 1d$(attributes.superiorityDie) to damage
```

Rendering: `**Riposte.** _Trigger:_ When you miss with an attack. _Response:_
You make a melee attack roll ...` The trigger text is wrong: the rule is
when a *creature misses you* and the event has no way to express whose
miss it is (open questions). The `text` payload carries the real meaning.

The Superiority Die cost is the `resource: superiorityDice` on every
maneuver. There is no per-maneuver cost variation in the rules, so no
`N` prefix.

Each maneuver also has a `summary`, a one-line description used in the
builder list and the Spanish translations. The currently written
`description` prose on maneuvers will be dropped in favour of the
mechanic (pending change); do not rely on it.

### 4.4 Know Your Enemy (level 7)

Source: "As a Bonus Action, you can discern certain strengths and
weaknesses of a creature you can see within 30 feet. You know whether it
has Immunities, Resistances or Vulnerabilities and what they are. Costs a
Superiority Die."

Reasoning: pure information, no numbers: an Activity with a `text`
payload (P82), the level condition, the shared resource.

```yaml
- id: knowYourEnemy
  name: Know Your Enemy
  type: Activity
  duration: instantaneous
  time: bonus action
  range: 30 feet
  resource: superiorityDice
  mechanic:
    pattern: automatic
    target: {type: self}
    payloads:
      - type: text
        text: discern certain strengths and weaknesses of a creature. You know whether the creature has Immunities, Resistances, or Vulnerabilities and what they are
  condition: $(meta.level >= 7)
```

Rendering: `**Know Your Enemy.** You discern certain strengths and weaknesses
of a creature. You know whether the creature has Immunities, Resistances,
or Vulnerabilities and what they are. _Range:_ 30 feet.`

### 4.5 Improved Combat Superiority and Relentless (levels 10 and 15)

Not ported (above the level cap).

## 5. What the port had to leave out or fudge

- Defense Fighting Style: "while wearing armor" is not enforced.
- Tactical Mind: uses `make_check` rather than "fail".
- Riposte, Precision Attack: the trigger text reads "when you miss"
  because the event lacks a subject.
- Know Your Enemy does not model the information; it is a reminder card.

These are recorded in [open-questions.md](open-questions.md); a reviewer
should expect the same shapes in new ports and accept them when the rule
has no mechanical hook.

## 6. Checklist for this port

1. Files created under `data/` as in section 0.
2. `npm run data:check` clean (the 23 baseline warnings are the known
   issues; any new `unknown-reference` fails).
3. Slot ids registered in `SLOT_STEPS`.
4. Artwork files added.
5. Sample characters regenerated for the new class (14 x 6 samples):
   `tools/generateSamples.mjs`, then `npm run samples:check`.
6. `npm run golden:check`; if the added content legitimately changes the
   golden output, record the reason in `tests/golden/allowed-diffs.json`.
7. Spanish entries added for each new id in `locales/es/data.json`.

Full commands are in [checklist.md](checklist.md).
