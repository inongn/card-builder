# Mechanic reference (schema v2)

Part of the [authoring docs](README.md). The `mechanic` block of an
Activity (and of a statblock entry) is validated by
`data/schema/activityMechanic.schema.json` (with `primitives.schema.json`
and `statblockEntry.schema.json`) and turned into English by
`src/i18n/mechanic/` (`describe.ts` builds an intermediate form,
`render/en.ts` prints it). The compiler rule `mechanic-schema` reports
schema violations in `npm run data:check`.

All "Renders as" lines below are real output. They were produced by
running the resolver and describer (`resolveActivity` +
`formatActivityMechanic`) over the YAML shown, using a level-8 sample
character (proficiency bonus +3, spell save DC 15 / attack +9 where the
YAML references them). Numbers that depend on the character (DCs, bonuses)
will differ for other characters. Every case is prefixed in the sheet with
`**Activity Name.** `, omitted here after the first.

Background reading in the repo: `docs/v2/mechanic-schema-v2.md` (design) and
`.agents/AGENTS.md` (older authoring rules, partly stale, see
[open-questions.md](open-questions.md)).

## 1. Shape of a mechanic

A mechanic is either a single block or a multi-block wrapper.

Single block:

```yaml
mechanic:
  pattern: attack | save | healing | automatic | aura
  target: {...}
  ...pattern-specific fields...
  trigger: {...}        # optional
  upcast: {...}         # optional
```

Multi-block:

```yaml
mechanic:
  mode: succession | choice
  trigger: {...}        # optional, applies to the whole wrapper
  text: ...             # optional lead-in
  prompt: chooseOne | transformation | { rollTable: { dice: 1d6 } }
  blocks: [ {pattern: ...}, {pattern: ...} ]
```

- `succession`: the blocks happen in order (an effect, then a save when a
  creature enters, ...). A `target: {inherit: prev_step}` in a later block
  refers to the area or creature of the previous block.
- `choice`: the player picks one block (Cunning Strike options, a damage
  type menu). Use `name:` on each block; it becomes the option label.
- A bare YAML list or `blocks` without `mode` is treated as succession by
  the describer but the schema requires an object. Always write `mode`.
- `.agents/AGENTS.md` mentions `mode: sequence`; the enum has only
  `succession` and `choice`.

Fields allowed on every block: `name`, `trigger`, `target`, `scaling`,
`text`, `reliable`, `upcast`, `downcast`, `repeat`.

## 2. Patterns

### 2.1 `pattern: attack`

Fields: `attack{classification, type, bonus, abilityModifier}`, `hit`,
`miss`, `crit`, `hitOrMiss`. `classification` is `melee`, `ranged` or
`finesse`; `type` is `weapon`, `spell` or `unarmed`. `bonus` is a number
or `$(...)`. Each of `hit`/`miss`/`crit`/`hitOrMiss` is one payload or a
list.

```yaml
- id: t_attack
  mechanic:
    pattern: attack
    attack: { classification: melee, type: weapon, bonus: 6 }
    target: { type: single, range: 5 feet }
    hit: { type: damage, dice: { count: 1, sides: 8, bonus: 3 }, damageType: slashing }
    miss: { type: text, text: take 3 damage }
    crit: { type: damage, dice: { count: 1, sides: 6 }, damageType: fire, extra: true }
```

Renders as: `_Melee Attack Roll:_ +6, reach 5 feet. _Hit:_ 1d8+3 Slashing
damage. _Miss:_ Take 3 damage. _Critical Hit:_ An extra 1d6 Fire damage.`

Real use: weapons (`data/equipment/weapons/dagger.yml`), spell attacks
(`data/spells/cantrips/fireBolt.yml`), statblock attacks
(`data/statblocks/companions/steelDefender.yml`).

Variants (all verified):

- Spell attack with several targets: `target: {type: multiple, count: 2,
  range: $(range)}` renders `_Ranged Attack Roll:_ +9, range 120 feet, up to
  2 targets within 120 feet. _Hit:_ 1d10 Force damage.`
- Finesse/unarmed with `hitOrMiss: {type: action, actionType:
  offHandAttack}` renders `_Hit or Miss:_ Take an Off-Hand Attack.`
- `min: 8` on a damage payload renders `1d8+4 (min: 8) Slashing damage`
  (treat a die roll as at least 8).
- `miss: {type: damage, dice: 3}` renders `_Miss:_ 3 damage.` (no damage
  type; Graze mastery uses this form). Do not add a `miss` to a spell that
  has none in the rules: 2024 Chill Touch, Fire Bolt and the other attack
  cantrips have no miss effect (only Acid Arrow's half damage is modelled).
- A **melee weapon with the Thrown property** keeps `range: 5 feet` (reach) and
  adds `attack.thrown: {normal: 20, long: 60}`: `_Melee Attack Roll:_ +3, reach
  5 feet (thrown, range 20/60 feet).` (ES `alcance de 5 pies (arrojadiza,
  alcance 20/60 pies)`). Dagger, Handaxe, Javelin (30/120), Light Hammer, Spear
  and Trident use it. Never put the thrown range in `range`/`target.range`.
  A ranged weapon keeps its normal range there and adds `attack.longRange: 320`
  (`range 80/320 feet`).
- A `touch` range prints `_Melee Attack Roll:_ +9, Touch.` (ES `Toque`), not
  "reach Touch".
- `repeat: bonus_action` renders `_Repeat:_ On subsequent turns, you can
  take a Bonus Action to repeat the attack.` (Hex-style re-targeting).

### 2.2 `pattern: save`

Fields: `save{ability, dc}`, `failure`, `failureOrSuccess`, `success`,
plus `target`. `success` is either a payload (list) or an object
`{halfDamage, endOnSuccess, payloads, text}`.

```yaml
- id: t_save
  range: 60 feet
  mechanic:
    pattern: save
    save: { ability: dex, dc: 15 }
    target: { type: area, aoe: { shape: sphere, size: 20 }, range: 60 }
    failure: { type: damage, dice: { count: 8, sides: 6 }, damageType: fire }
    success: { halfDamage: true }
```

Renders as: `_Dexterity Saving Throw:_ DC 15, each creature in a 20-foot-radius
Sphere centered on a point within 60 feet. _Failure:_ 8d6 Fire damage.
_Success:_ Half damage.`

(A bare number `range: 60` is a distance in feet and renders "within 60
feet"; `60 feet` and `$(range)` work too.)

Variants:

- Condition on failure with a repeat save:
  `failure: {type: condition, condition: [charmed, frightened], end:
  turn_repeat_save}` plus `success: {endOnSuccess: true}`. Renders `_Failure:_
  The target has the Charmed and Frightened condition (repeats save at end
  of each turn).`
- `failureOrSuccess` is damage that happens either way (Pushing Attack's
  extra die): `_Failure or Success:_ 2d6 Thunder damage. _Failure:_ Each
  target is Prone.`
- A free `text:` on the block is appended: `... _Failure:_ The target has
  the Frightened condition for 1 minute. Choose a creature you can see.`
- Recurring damage: a damage payload with `timing: {at: startOfTurn, of:
  target, recurring: true}` renders `The target takes 1d6 Poison damage at
  the start of each of its turns`; `{at: endOfTurn, of: target, next: true}`
  renders `... at the end of its next turn`.
- Pushing the target: `failure: {type: movement, movementType: forced,
  direction: push, distance: 10}` renders `_Failure:_ The target is pushed up
  to 10 feet away.`

### 2.3 `pattern: healing`

Fields: `healing{dice, type, pool, text}` where `type` is `hitPoints` or
`tempHitPoints`, `dice` is a `{count,sides,bonus}` object or a number,
`pool` is a fixed total shared among targets.

```yaml
mechanic:
  pattern: healing
  healing: { dice: { count: 2, sides: 8, bonus: 4 }, type: hitPoints }
  target: { type: touch }
```

Renders as: `You regain 2d8+4 Hit Points.` (for `tempHitPoints`: `You gain
1d10+5 Temporary Hit Points.`). Targets other than self render the same
sentence in the sheet because the target is implied by the activity range.
`healing: {pool: 20, type: hitPoints}` with a `filter` renders `You regain
Hit Points, divided among the targets.`

Use `pattern: healing` even for temporary hit points granted on a trigger.
A `healing` payload inside an `automatic` block (or any payload list)
renders its verb: `You gain 1d6+2 Temporary Hit Points`, `You regain 1d6+2
Hit Points` (`The target regains ...` for another creature).

Real use: `data/classes/fighter.yml` Second Wind:
`You regain 1d10+8 Hit Points.` (a `movement` block pushed by
Tactical Shift adds `You move up to 15 feet without provoking
Opportunity Attacks.`).

### 2.4 `pattern: automatic`

The catch-all: no roll, just payloads. Fields: `target`, `payloads` (one or
a list), `trigger`, `text`, `reliable`. Almost every non-damage class
feature uses this.

```yaml
mechanic:
  pattern: automatic
  target: { type: self }
  payloads: { type: text, text: you shed bright light in a 10-foot radius }
```

Renders as: `You shed bright light in a 10-foot radius.` The `text`
payload string is written in lowercase second person without a trailing
period; the renderer capitalizes and punctuates it.

`pattern: utility` is not valid; use `automatic` (the older docs say so
too).

### 2.5 `pattern: aura`

A placed or persistent area. Fields: `move{action, distance}`, `obscured`,
`difficultTerrain`, `target.aoe` (required), `text`, `payloads`.

```yaml
- id: t_aura
  duration: concentration, up to 1 minute
  mechanic:
    mode: succession
    blocks:
      - { pattern: aura, target: { type: area, aoe: { shape: sphere, size: 20 }, range: 60 }, text: silvery pale light, move: { action: action, distance: 30 } }
      - { pattern: save, trigger: { event: [start_turn, enter_area] }, save: { ability: con, dc: 14 }, target: { inherit: prev_step }, failure: { type: damage, dice: { count: 2, sides: 8 }, damageType: radiant } }
```

Renders as: `A 20-foot-radius Sphere of silvery pale light appears centered on a
point within 60. You can take an action to move the area up to 30 feet.
_Condition:_ When a creature starts its turn there or creature enters the
area. _Constitution Saving Throw:_ DC 14. _Failure:_ 2d8 Radiant damage.
_Concentration:_ Up to 1 minute.`

Persistent area damage is always an `aura` block followed by `save` blocks
that carry the trigger (`.agents/AGENTS.md` rule, matches data).

## 3. Targets

`target` fields: `type`, `inherit`, `count`, `aoe{shape,size,height}`,
`range`, `filter`, `text`.

| `type` | Renders (examples) |
| --- | --- |
| `self` | implicit |
| `touch` | `touch` |
| `single` | `one creature within 30 feet`; with `filter: humanoid` `one humanoid within 30` |
| `multiple` | `up to 3 targets within 60 feet` (with `count`) |
| `area` | needs `aoe` |

`aoe.shape`: `sphere`, `cube`, `cone`, `line`, `cylinder`, `emanation`.
Verified renderings:

| YAML | Renders |
| --- | --- |
| `{shape: sphere, size: 20}`, range 60 | `each creature in a 20-foot-radius Sphere centered on a point within 60 feet` |
| `{shape: cone, size: 15}` | `each creature in a 15-foot Cone centered on you` |
| `{shape: line, size: 30, height: 5}` | `each creature in a 30-foot Line originating from you` |
| `{shape: cube, size: 10}` | `... 10-foot Cube centered on you` (a cube or cone size is a side/length, not a radius) |
| `{shape: cylinder, size: 10, height: 40}` | `... 10-foot-radius Cylinder centered on you` |
| `{shape: emanation, size: 10}` | `... 10-foot-radius Emanation centered on you` |

(Cube, cylinder and emanation sizes are printed as a radius, which is not
right for cubes; see open questions.)

- `inherit: trigger` makes the target the creature that triggered the
  activity (the creature you hit, the creature that was hit). Use it for
  riders such as Sneak Attack.
- `inherit: prev_step` is for the second block of a succession.
- `range: $(range)` reuses the Activity's `range`. A numeric `range: 60`
  renders without a unit; always write a string.
- `filter` is free text or a list (`ally`, `willing creature`, `humanoid`,
  `target of attack`). A list renders joined with `or`
  (`One ally or willing creature within 30 feet`).
- `target.text` replaces the generated description entirely
  (`the defender, or one Construct or object it can see within 5 feet of
  it`).

## 4. Triggers

`trigger` is either an object or a plain string.

String form (use when no event fits):

```yaml
trigger: when an ally within 30 feet is reduced to 0 Hit Points
payloads: { type: text, text: you can move up to your Speed }
```

Renders as: `When an ally within 30 feet is reduced to 0 Hit Points, you can
move up to your Speed.` (Alternatively `trigger: {text: ...}`, used by
Sneak Attack and Interceptor, which renders under `_Trigger:_`.)

Object form: `event`, optionally a list, plus filters.

`event` values (`TriggerEventEnum`): make_attack, hit_with_attack,
miss_with_attack, be_hit, take_damage, make_save, fail_save, make_check,
fail_check, roll_initiative, roll_damage, land_crit, drop_enemy_zero,
cast_spell, on_cast, enter_area, start_turn, end_turn, leave_area,
leave_reach, enter_reach, move_within_range, area_moves_into_space,
move_into_space, long_rest,
short_rest, fall, activate_rage, drop_to_zero, take_action,
restore_hit_points, finish_long_rest, custom.

Other trigger fields: `attackFilter`, `actionFilter`, `subject`, `while`,
`frequency` (`oncePerTurn`), `range`, `saveFilter`, `spellFilter`,
`weaponFilter`, `checkFilter`, `damageFilter`, `text`.

`subject` says who performs the event: `you` (the default, which is each
event's own default subject), `creature`, `ally` or `enemy`. For attack
events another creature acts against you, so `event: miss_with_attack,
subject: creature` reads `When a creature misses you with an attack`
(Riposte), `event: hit_with_attack, subject: enemy` reads `When an enemy hits
you with an attack`. Filters are printed: `attackFilter: {classification:
melee}` gives `When you are hit by a melee attack`, `{classification: melee,
type: weaponOrUnarmed}` gives `hit a creature with a melee weapon or Unarmed
Strike`, `spellFilter: {name: divineSmite}` gives `cast Divine Smite`,
`spellFilter: {school: [evocation, conjuration]}` gives `cast an Evocation or
Conjuration spell`, `saveFilter: {ability: dex}` gives `fail a Dexterity
saving throw`.

The remaining filters are printed too (EN / ES):

| Filter | Renders |
| --- | --- |
| `saveFilter: {ability: wis, text: against poison}` | `fail a Wisdom saving throw against poison` (the `text` is translated by key, as in Countercharm) |
| `spellFilter: {level: 3}` | `cast a level 3 spell` / `lanzas un conjuro de nivel 3`; with `school`: `cast an Evocation spell of level 1` |
| `weaponFilter: {weaponType: martial, classification: melee}` | `hit a creature with a melee martial weapon attack` / `con un ataque de arma cuerpo a cuerpo marcial`; with `attackFilter.type: weaponOrUnarmed`: `with a simple weapon or Unarmed Strike` |
| `checkFilter: {ability: dex, skill: stealth}` | `make a Dexterity (Stealth) check` / `haces una prueba de Destreza (Sigilo)`; ability list: `a Strength or Dexterity check` |
| `damageFilter: {damageType: [fire, cold]}` / `{classification: melee}` | `take Fire or Cold damage` / `take damage from a melee attack` (`roll Radiant damage` for `roll_damage`) |

`saveFilter.dc` is accepted but not printed. `leave_reach` and `enter_reach`
read `a creature you can see leaves / enters your reach`; use them for
Opportunity Attack and Polearm Master, and keep `leave_area` /
`move_within_range` for spell areas. Two reach events are joined as `a
creature you can see leaves your reach or enters your reach`.

Examples (verified):

| YAML | Renders |
| --- | --- |
| `event: be_hit` on an `automatic` block, `time: reaction` | `_Trigger:_ When you are hit by an attack. _Response:_ You gain a +5 bonus to AC until the end of the current turn.` |
| `event: take_damage` | `When you take damage.` |
| `event: [hit_with_attack, miss_with_attack], attackFilter: {type: weaponOrUnarmed}, while: raging`, `target: {inherit: trigger}` | `While Raging, when you hit a creature with a weapon or Unarmed Strike or miss with an attack, the target takes 1d6 Fire damage.` |
| `event: hit_with_attack, frequency: oncePerTurn`, `target: {inherit: trigger}`, `payloads: {type: damage, ..., extra: true}` | `Once per turn when you hit a creature with an attack, the target takes an extra 2d6 Radiant damage.` |
| `event: cast_spell, spellFilter: {school: [necromancy, transmutation]}` | `When you cast a Necromancy or Transmutation spell, ...` |
| `event: miss_with_attack, subject: creature, attackFilter: {classification: melee}` | `_Trigger:_ When a creature misses you with a melee attack.` |
| `event: make_check` | `When you make an ability check, ...` |
| `event: enter_area` | `_Condition:_ When a creature enters the area.` |
| `event: [start_turn, enter_area]` | `When a creature starts its turn there or creature enters the area.` |
| `event: cast_spell`, payload `text` (Careful Spell) | `When you cast a spell, ...` |

A trigger placed on the top level of a multi-block wrapper (`blocks`) is
printed in front of the blocks (`_Trigger: ..._ _Response:_` for a reaction,
otherwise `_Condition:_`).

## 5. Payloads

`payloads` (or `hit`, `miss`, `crit`, `hitOrMiss`, `failure`,
`failureOrSuccess`, `success.payloads`) take one payload object or a list.
A bare string is accepted and rendered as text. A legacy untyped object
with `dice`/`damageType` is treated as damage. The schema does not enforce
required fields on payloads (the legacy branch matches anything), so a
payload missing a field passes `data:check`; test by rendering.

When several payload types occur in one block the renderer orders them:
damage, damageReduction, healing, movement, teleport, condition,
conditionCleanse, defense, statModifier, light, rollModifier, restriction,
text/narrative/cast/sense, action. Payloads of the same kind merge
("gain Resistance to Fire and Cold damage for 1 minute").

### 5.1 damage

Fields: `dice` (object, number or string such as `2d6`; may contain
`$(...)`, `1d$(attributes.superiorityDie)`), `damageType`, `min`,
`timing{at,of,recurring,next,oncePerTurn}`, `extra`, `text`.

Renders as `2d6 Fire damage`. `extra: true` renders "an extra ...". A
`text: extra damage` payload (Sneak Attack) renders after the dice. Use
`damageType` values in lowercase (`slashing`, `force`, `radiant`, ...).
`damageType: same type` renders "Same type damage"; prefer text
(open questions).

### 5.2 healing (payload form)

Same fields as the healing block; used inside a block as a payload (it
prints `gain`/`regain` ...).

### 5.3 condition

Fields: `condition` (string or list), `end`, `duration`, `location`,
`text`.

| YAML | Renders |
| --- | --- |
| `condition: prone` | `One creature within 30 is Prone` (when part of a list) |
| `condition: blinded, duration: end_of_its_next_turn` | `has the Blinded condition until the end of its next turn` |
| `condition: frightened, duration: {for: {amount: 1, unit: minute}}` | `The target has the Frightened condition for 1 minute.` |
| `condition: [charmed, frightened], end: turn_repeat_save` | `has the Charmed and Frightened condition (repeats save at end of each turn)` |

`DurationSpec` is an end-code string, `{for: {amount, unit}}`, or
`{while: raging | concentrating | active | spellDuration}`. End codes seen
in data and AGENTS.md include `end_of_current_turn`, `end_of_its_next_turn`,
`start_of_your_next_turn`, `end_of_next_turn`, `take_damage`,
`repeat_save_on_damage`, `action_check`, `turn_repeat_save`,
`break_line_of_sight`, `1_minute`. Prefer the object form for a clock
duration (`{for: {amount: 10, unit: minute}}`).

### 5.4 rollModifier

Spec form: `mode` one of `advantage`, `disadvantage`, `bonus`, `penalty`,
`reroll`, `floor`; `value`, `dice`; `rolls: [{kind, ability, skill}]` where
`kind` is `attack`, `check`, `save`, `damage`, `d20Test`, `initiative`;
`who` (`attackersAgainst`), `scope` (`all`, `next`), `attackTarget`,
`saveFilter`, `recipient`, `against`, `end`/`duration`.

Legacy form: `modifierType` (`add`, `advantage`, `disadvantage`, `reroll`,
`attacksAgainstAdvantage`), `targetRolls`, `dice`. Still common in older
data (Guiding Bolt, Tactical Mind, Precision Attack).

| YAML | Renders |
| --- | --- |
| `mode: advantage, rolls: [{kind: attack, ability: str}, {kind: check, ability: str}], scope: all` | `You have Advantage on Strength-based attack rolls and Strength checks` |
| `mode: bonus, dice: 1d6, rolls: [{kind: save}], scope: next` | `add 1d6 to your next saving throw` |
| `mode: disadvantage, rolls: [{kind: attack}], who: attackersAgainst` | `attack rolls against you have Disadvantage` |
| `mode: bonus, dice: 1d4, rolls: [{kind: d20Test}], scope: next` | `adds 1d4 to its next D20 Test` |
| `modifierType: add, dice: {count: 1, sides: 10}` on `make_check` with `reliable: true` | `When you make an ability check, you add 1d10 to the roll (does not expend resource on failure).` |

`mode: floor` with `value: 10` and `rolls: [{kind: check, ability: cha}]`
renders `You treat a d20 roll of 9 or lower as a 10 on Charisma checks`;
`mode: reroll` renders `You reroll the d20 on saving throws, using the new
roll` (with `value: 1`: `... when it shows 1 or lower`). `mode: penalty,
who: attackersAgainst` renders `attack rolls against you are reduced by 1d4`
(Blade Ward). The legacy `modifierType: reroll` renders "rerolls the roll".
For floors on a skill (Reliable Talent) the data still uses an Effect on
`skills[...].min`, not a mechanic.

### 5.5 statModifier

Fields: `stat`, `value`, `operation` (`add`, `set`, `multiply`),
`duration`.

| YAML | Renders |
| --- | --- |
| `stat: ac, value: 2, operation: add, duration: {while: concentrating}` | `You gain a +2 bonus to AC while concentrating` |
| `stat: speed, value: 10, operation: add` | `your Speed increases by 10 feet` |
| `stat: reach, value: 5, operation: add` | `your reach increases by 5 feet` |
| `stat: flySpeed, value: 60, operation: set` | `gain a Fly Speed of 60 feet` |
| `stat: speed, value: 0.5, operation: multiply, duration: start_of_your_next_turn` | `your Speed is halved until the start of your next turn` |
| `stat: jump, value: 2, operation: multiply, duration: end_of_current_turn` | `your jump distance is doubled until the end of the current turn` |
| `stat: saves, value: 2, operation: add` | `You gain a +2 bonus to Saves` |
| `stat: str, value: 19, operation: set` | `base Str becomes 19` |
| `stat: ac, value: 13, operation: set, abilityModifier: dex` | `base AC becomes 13 plus its Dexterity modifier` (ES `una CA base de 13 más su modificador de Destreza`) |

`value` should be a number or `$(...)`. With `operation: set`,
`abilityModifier: <ability id>` adds that ability's modifier to the printed
value (Mage Armor); the text never shows the evaluated number, because the
value depends on the creature that receives the effect.

### 5.6 movement

Fields: `movementType` (`forced`, `allow`, ...), `direction`, `distance`,
`provokesOpportunityAttacks`.

`forced` + `direction: push` renders `is pushed up to 10 feet away`.
`movementType: allow, distance: 15, provokesOpportunityAttacks: false`
renders `You move up to 15 feet without provoking Opportunity Attacks.`

### 5.7 teleport

`{type: teleport, distance: 30}` renders `You teleport up to 30 feet to an
unoccupied space you can see.`

### 5.8 summon and transform

`{type: summon, statblock: steelDefender}` renders `You summon Steel
Defender.` and `{type: transform, statblock: [wildShapeBeast]}` renders `You
transform into a Wild Shape Beast.`: the statblock name is looked up by id
(ES from `locales/es/data.json`; the humanized id when there is no name). For companion Activities the data usually prefers
a `text` payload plus the Statblock being attached through a Reference or
Slot (patterns P77, P78). A statblock can be one id or a list.

### 5.9 choice

Inside a block: `{type: choice, prompt: chooseOne, options: [{name,
payloads | text}]}` renders `You choose one of the following:` and one
quoted line per option (`> **Fire**: You gain Resistance to Fire damage`,
`> **Cold**: gain resistance to cold.`). Prefer `mode: choice` at the
top level when each option is a full block (see section 1).

`prompt: {rollTable: {dice: 1d6}}` with blocks named `"1"`, `"2"` renders
`Roll 1d6 to determine the effect:` and one line per row.

### 5.10 defense

`defense: resistance | immunity`, `damageTypes` (list or `all`), `except`,
`conditions`, `duration`.

`damageTypes: [fire, cold], duration: {for: ...}` renders `gain
Resistance to Fire and Cold damage for 1 minute`; `defense: immunity,
conditions: [frightened, charmed]` renders `gain Immunity to the
Frightened and Charmed conditions`; `damageTypes: all, except: [force,
psychic]` renders `gain Resistance to every damage type except Force and
Psychic`.

### 5.11 damageReduction

Fields: `dice` or `amount` or `flat`, `source`, `damageTypes`, `rounding`,
`then{setHp}`.

| YAML | Renders |
| --- | --- |
| trigger `be_hit`, `dice: {count: 1, sides: 10, bonus: 5}` (Parry-like) | `When you are hit by an attack, you reduce the damage by 1d10+5.` |
| `amount: 1d10+5, source: triggering` | `you reduce the damage by 1d10+5` |
| `amount: half, rounding: down, source: incomingAttack` | `halve the attack's damage (round down)` |
| `flat: 3, damageTypes: [bludgeoning, piercing, slashing]` | `reduce the Bludgeoning, Piercing, or Slashing damage taken by 3` |
| `amount: 10, source: fall` | `reduce any fall damage you take by 10` |
| `then: {setHp: 1}` on `take_damage` | `When you take damage, you drop to 1 Hit Point instead.` |

### 5.12 conditionCleanse

`{type: conditionCleanse, conditions: [poisoned, blinded]}` renders `You
end one condition on the target: Poisoned or Blinded.`

### 5.13 cast

`{type: cast, spell: mistyStep, noSlot: true, castingTime: bonus_action}`
renders `You cast Misty Step as a Bonus Action without expending a spell
slot.`

### 5.14 restriction

`{type: restriction, blocks: [reactions, opportunityAttacks], duration:
end_of_its_next_turn}` renders `One creature within 30 can't take
Reactions or make Opportunity Attacks until the end of its next turn.`

### 5.15 light, sense

`{type: light, bright: 20, dim: 20}` renders `You shed Bright Light in a
20-foot radius and Dim Light for an additional 20 feet.`
`{type: sense, kind: telepathy, range: 30, count: 1}` renders `You gain
telepathy to simultaneously contact up to 1 creature within 30 feet.`

### 5.16 action

Fields: `action`, `options`, `all`, `actor`, `free`, `attackName`, `count`,
`actionType`, `attackFilter`, `spellFilter`.

| YAML | Renders |
| --- | --- |
| `action: dash, free: true` | `You take the Dash action at no action cost` |
| `options: [dash, disengage, hide]` | `take the Dash, Disengage, or Hide action` |
| `all: [disengage, dodge]` | `take both the Disengage and Dodge actions` |
| `action: attack, count: 2, actor: steelDefender` | `command your Steel Defender to take the Attack action` |
| `actionType: general, count: 1` (Action Surge) | extra action |
| `actionType: offHandAttack` | `Take an Off-Hand Attack` |
| `action: unarmedStrike, count: 2` (Flurry of Blows) | `make two Unarmed Strikes` |

### 5.17 text, narrative

`text`: the free-form fallback. Write it as a clause that follows "you"
(lowercase, no final period). `narrative`: `{type: narrative, source:
summary}` prints the Activity's (localized) `summary` as the body, used where
the rule is pure flavour (`Test Narrative.` renders `You quiet your mind and
gain insight.`). `source: summary` is the only value: `description` is not
used on Activities. With no `mechanic` at all the sheet prints the first
line of `summary`.

## 6. Upcast and downcast

```yaml
resource: level2SpellSlot
mechanic:
  ...
  upcast:
    resourceStep: 1
    modifications:
      - { path: failure.dice.count, add: 1 }
```

Renders as `_Upcast:_ +1d6 Fire damage.` Paths use dots and brackets
(`hit[0].dice.count` for the second Guiding Bolt payload,
`data/spells/level1Spells/guidingBolt.yml`). The label appears only when
the character has a slot above the Activity's base slot (and for a Warlock
only via the Pact slot level). Text-only upcast: `upcast: {resourceStep: 1,
display: {label: "longer Concentration ..."}}` (Hex).

## 7. Scaling, repeat, reliable, text

- `scaling`: allowed by the schema on every block; no file in `data/` uses it.
  Level scaling is written with `$(...)` in `dice.count` instead (`count: "$(meta.level >= 5 ? 2 : 1)"`,
  Dragonborn Breath Weapon).
- `reliable: true`: "does not expend resource on failure" (Tactical Mind).
- `repeat: bonus_action | action | ...`: see 2.1.
- `text` on a block appends a sentence (also on healing: Lay On Hands uses
  `text: per charge expended`).

## 8. Duration, concentration, ritual at the Activity level

Not part of the mechanic: `duration` is Activity-level text. `concentration,
up to 10 minutes` renders `_Concentration:_ Up to 10 minutes.` and the tag
`ritual` adds `_Ritual_.` An Activity `duration` such as `10 minutes` with
a `{while: raging}` payload duration are independent; neither enforces the
other (tracked as open questions).

## 9. Pushing onto an existing mechanic

An Effect targeting `activities[id=X].mechanic.<key>` with `operation: push`
adds a payload or block. Examples: Tactical Shift pushes a whole
`automatic` block onto Second Wind (`data/classes/fighter.yml`); Aura of
Devotion pushes a `defense` payload onto `auraOfProtection`
(`data/classes/subclasses/paladin/oathOfDevotion.yml`); Graze, Slow, Nick,
Cleave, Push mastery effects push onto weapon `miss`, `hit` or `hitOrMiss`
(`data/core/coreExtras/masteryProperties.yml`). Agonizing Blast adds to a
number instead (`...mechanic.hit.dice.bonus`, `operation: add`).
