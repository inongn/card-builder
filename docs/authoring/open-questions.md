# Open questions, inconsistencies and gaps

Part of the [authoring docs](README.md). Everything here was found while
checking the other docs against the code and the data. Where the code and
the data disagree, nothing was "fixed" in the docs: the disagreement is
recorded and, where it helps a porter, a recommended convention is given.
Items marked (verified) were reproduced by running the engine or renderer.

## A. Probable bugs in existing data

The first review's items 1-3, 5-12 were fixed in the data bug-fix pass: Unarmored
Defense is gated on an `attributes.armorWorn` flag set by each armor Folder
(Defense uses the same flag), Archery targets `ranged.attack`, Graze uses the
ability modifier, `zid`, the dangling `CoreFighterTraits`, `pactOfTheChainFolder`
(now a Folder), `beastOfTheLand.yml`, the two `type`-less statblock Folders, the
broken language/`simpleWeaponProficiency`/`calligraphersSupplies`/`weaponProperties`
References (`KNOWN_ISSUES` is empty), `giantInsect` and Mage Armor's value.
What remains:

4. Champion's Improved Critical (`data/classes/subclasses/fighter/champion.yml`)
   is a Trait; nothing in the engine models the critical range.
10. Character languages are not modeled at all (only statblock `languages`).
    Thieves' Cant, Primordial and Telepathic are Trait text.
13. `data/species/dragonborn/*.yml` spells the attribute `dragonicAncestryDamage`
    ("dragonic") while the node is "draconic". Consistent, so it works.
14. Lay On Hands is modeled with `dice: {count: 0, sides: 0, bonus: 5}` and
    `text: per charge expended` to mean "5 HP per point" (hack).
    `data/classes/paladin.yml`.
15. `Trait.target` (Grappler) appears inert.
16. No payload restores a Resource, so features that regain uses by spending
    something else are an Activity with a `text` payload.

## B. Renderer gaps (EN and ES)

Status after the renderer pass (`tests/unit/i18n/mechanic/rendererGaps.test.ts`
covers every fixed item in both languages):

1. FIXED `rollModifier` `mode: floor` renders "treat a d20 roll of 9 or lower
   as a 10 on Charisma checks" (`value` is the minimum, `rolls` optional) and
   `mode: reroll` "reroll the d20 on saving throws, using the new roll"
   (optional `value`: "when it shows 1 or lower"). ES: "tratas una tirada de
   d20 de 9 o menos como un 10 ...", "vuelves a tirar el d20 ..., usando el
   nuevo resultado". Neither mode is used in the data yet.
2. FIXED A `healing` payload inside an `automatic` block (or any payload
   list) prints its verb: "You gain 1d6+2 Temporary Hit Points", "You regain
   1d6+2 Hit Points", "The target regains ...". ES: "Ganas ...", "Recuperas ...".
3. FIXED An extra-damage rider with `target.inherit: trigger` prints "the
   target takes an extra 2d6 Radiant damage" (ES "el objetivo recibe 2d6 de
   daño radiante adicional").
4. FIXED A bare numeric `range` (also `target.range` and the area text) is a
   distance in feet: "within 60 feet" / "a 60 pies".
5. FIXED `damageType: same type` prints "1d6 damage of the same type" (ES "1d6
   de daño del mismo tipo"), also with `extra` and `timing`.
6. FIXED `summon` and `transform` print the localized statblock name by id
   (EN from the loaded data, ES from `locales/es/data.json`, humanized id as
   the last resort): "You summon Steel Defender" (ES "Invocas a Defensor de
   Acero").
7. FIXED Triggers have an explicit actor, `trigger.subject`: `you` (default),
   `creature`, `ally`, `enemy`. For attack events another creature acts
   against you: `miss_with_attack` + `subject: creature` reads "When a
   creature misses you with a melee attack" (Riposte; ES "Cuando una
   criatura te falla con un ataque cuerpo a cuerpo"). `attackFilter` (class
   and type, also `weaponOrUnarmed`), `spellFilter` (name or school) and
   `saveFilter.ability` are printed by both languages ("When you are hit by a
   melee attack", "When you cast Divine Smite", "When you cast an Evocation
   or Conjuration spell", "fail a Dexterity saving throw"). A trigger on the
   top level of a multi-block mechanic is printed in front of the blocks.
   FIXED later: `saveFilter.text`, `weaponFilter`, `checkFilter`, `damageFilter`
   and `spellFilter.level` are printed in both languages (see mechanic-reference
   section 4); `saveFilter.dc` is still not printed. Opportunity Attack uses
   the new `leave_reach` event ("When a creature you can see leaves your
   reach"; ES "Cuando una criatura que puedas ver abandona tu alcance").
8. FIXED Cones, cubes and emanations print a side/length, not a radius: "15-foot
   Cone", "20-foot Cube", "10-foot Emanation" (ES "un cono de 15 pies"). Spheres
   and cylinders stay "N-foot-radius".
9. FIXED Flat/legacy `damageReduction` prints "reduce the damage taken by 3".
10. The upcast label appears only when the character has a slot above the
    Activity's base level; a Warlock upcasts from the Pact slot level.
    A level-1 character never sees it, which is easy to mistake for a
    missing `upcast` block. (Behaviour, not a bug.)
11. FIXED Duration casing: `Instantaneous` is capitalized by the renderer; only
    `concentration` and `instantaneous` are parsed.

Not renderer gaps but data omissions behind the same symptoms: Divine
Smite's extra 1d8 against a Fiend or Undead is now a `text` payload (the engine
has no creature-type model, so the rider is prose). Barbarian Fast Movement is
gated on the new `attributes.heavyArmorWorn` flag (set by Chain Mail, Ring Mail,
Splint and Plate, next to `armorWorn`).

## C. Code versus docs disagreements

1. (Fixed in `.agents/AGENTS.md`.) The selector code (`src/engine/selector/`)
   supports numeric index segments in Effect targets. Upcast
   `modifications.path` uses bracket indices (`hit[0].dice.count`) as well.
2. (Fixed in `.agents/AGENTS.md`.) The schema mode enum is `succession |
   choice`; there is no `mode: sequence`.
3. A mechanic written as a bare array, or `blocks` with no `mode`, is
   accepted by the describer as a succession but rejected by the schema.
4. (Fixed.) The legacy untyped `DamageEntry` branch is gone and every typed
   payload declares its required fields, so `{type: sense}` or a typo in a payload
   field fails `data:check` (the error lists the payload's own errors).
5. `hidden: true` on Folders (ability-caster folders) is not read by any
   code.
6. Inputs: the base file uses `subtype` (read by the UI) while subclass
   inputs use `inputType`/`label` (read by nothing).
7. `weaponMastery: true` (an Attribute on martial classes) is read by no
   code under `src/`. Weapon mastery properties apply through the
   `masteryProperties` Reference regardless; there is no per-weapon mastery
   choice (verified by search). If the flag was meant to gate
   mastery, it does not.
8. `classOption` appears in several Slot targets (`classOption OR
   maneuver`) but no node carries the tag; it seems to be a vestigial
   token. Only the second tag does the matching.
9. The operations `softSet`, `replace`, `remove` and `delete` are
   implemented but never used in data.
10. The fields `uses`, `subject` and the tags `innateLR`, `innateSR`,
    `limitedLR`, `limitedSR` exist in older docs but not in data. `scaling`
    is in the schema and unused.
11. `statblock cr/challenge` are in 65 statblocks and are being removed
    (pending change elsewhere).

## D. Duplicate patterns: which one to use

| Concern | Variants in the data | Recommended |
| --- | --- | --- |
| Reference key | `target`, `reference`, `value` | `target` |
| Trigger | `{event}`, `{text}`, bare string, `{event, text}` | `{event, ...filters}` when an event fits; `{text}` when it does not; avoid bare strings |
| Roll modifiers | spec (`mode`, `rolls`) vs legacy (`modifierType`, `targetRolls`) | spec form, except `floor`/`reroll` until the renderer is fixed; for floors use an Effect on `skills[...].min` |
| Action text | `summary` (narrative) vs `mechanic` | `summary` for narrative, the `mechanic` block otherwise; `description` is not used on Activities (`data:check` rejects it) |
| Duration | `duration:` text vs payload `duration` | Both, independently: Activity `duration` for the header line; payload `duration` for the text of an effect inside it |
| Option wrapper | bare Effect/Reference vs Folder with Activity child | Folder when the option has an Activity or a Slot; otherwise a single node |
| Flags | Attribute `value: true` vs Effect `set` on an attribute | Attribute for a feature flag; Effect for a core cell |
| Advantage | Attribute (`initiativeAdvantage`) vs Effect-based core nodes (`advantages` push, `skills.X.adv`) | Reference the existing core node |
| AC formulas | Effect `set` on `attributes.ac` | See A1: needs a convention for armor interaction |
| Level feats | Slot ids `level4feat`, `level4Feat` | `levelNfeat` lowercase |
| Level gate | `$(meta.level >= N)` on the Slot vs `progression(0, ...)` in `quantity` | A condition for a new feature; `progression` for counts that vary |
| Prefix | `1d$(attributes.superiorityDie)` vs `{count, sides: $(...)}` | Either works; the dice object is the schema-native form |

## E. Unclear or unverified fields

- Resource `restore` (carried, never rendered), `icon` (cosmetic; real
  icons come from `termIcons.ts`), and `abbreviation` on Form.
- Resource `sr: N`: label "SR: N" but the number of uses actually restored
  is unverified in the UI.
- Whether a Form's activities start and end the Form (no data does; Rage
  Form is applied only through `form:` effects). How a user toggles it was
  not traced.
- How a Slot with `variables.maxLevel` interacts with a dynamic query that
  returns no options (the Slot is silently empty).
- `Statblock` fields beyond those listed in the doc (`category` values
  summon 24, companion 23, wildShape 18) are not schema-checked.
- Behaviour when two active Attributes share an id (last wins is assumed,
  not verified).
- `recipe` stability: renaming a node id invalidates saved characters; the
  engine prunes the stale choice but there is no migration mechanism.

## F. Gaps blocking "drop a PDF, get a port"

An agent following these docs can reasonably port: class skeletons, level
tables, resources and recovery, subclass structure, spell lists, simple
activities (attacks, saves, healing, rolls, conditions), options groups,
species and feats. It will stall or produce poor output on:

1. No machine-readable data dictionary of existing node ids. An agent must
   grep `data/` to find `strSave`, `athleticsAdvantage`, `fireResistance`,
   `masteryProperties`, spell ids and tags. A generated index (`id`, type,
   tags, file) would remove most reference errors. `npm run data:emit`
   output is the closest thing.
2. Spells: there is no documented process for porting a new spell list
   or checking that every spell a class needs exists, and the spell
   `tags` vocabulary (damage tags, `attackSpell`, `saveSpell`) is
   undocumented beyond patterns.
3. Equipment, tools and languages: languages are not modeled; new tool
   proficiencies need nodes whose naming is inferred from existing files.
4. The "wearing armor", "while raging", "while concentrating"
   conditions are not first-class: conditional bonuses cannot be
   expressed (A1, A3). Conditional state is only available through Forms
   (Rage) with a short list of supported targets.
5. Triggered riders that change rolls (crit range, Sneak Attack timing,
   "when a creature misses you") are text only; the engine has no event
   subject model (B7).
6. The mechanic renderer has holes (B) that make some correct YAML read
   badly. A porter cannot tell wrong data from a renderer gap without
   this file.
7. No schema for `Slot`, `Resource`, `Effect` or the top-level node (the
   JSON schemas cover only the mechanic and statblock entries), so
   structural mistakes surface as silent no-ops. A node-level schema in
   `data/schema/` would let `data:check` catch them (for example unknown
   keys on a Slot, an Effect `target` that matches nothing).
8. Registration steps outside `data/` are manual: `SLOT_STEPS`,
   `INPUT_STEPS`, `CHARACTERS` in `generateSamples.mjs`, artwork, Spanish
   strings. A "new class" scaffold script would reduce omissions.
9. The level cap (8) is implicit in every `progression` list; the docs
   assume it. Lifting the cap would require re-reading PDFs for levels 9+.
10. No guidance exists for source text that is ambiguous or contradicts a
    feature already in `data/`; that needs an owner decision (see the
    homebrew and divergence catalogue written separately).
11. No automated "render all new activities" report: an agent can call the
    describer as shown in [mechanic-reference.md](mechanic-reference.md)
    only with ad-hoc scripts. A `npm run` command to print the EN text
    for every Activity in a given file would close the review loop.
12. `tools/data-compiler/known-issues.ts` hides 19 real problems and
    could mask a port's own mistakes if ids collide with its entries.

## G. Inferred conventions to confirm with the owner

- Ids are camelCase, unique per type; filename equals id (violated by 2
  files).
- A subclass Folder carries no level conditions for level-3 features.
- Option groups are tag-driven; the tag name is chosen by the porter.
- `summary` is one sentence, ends with a period, written in imperative
  or present tense ("Add a maneuver die to ..."). Not enforced.
- `text` payloads: lowercase, second-person-continuation, no trailing
  period (from `.agents/AGENTS.md`, consistent in data).
- Level cap 8.
- Sample characters: 6 subclasses per class at level 8 even when a class
  has fewer than 6 subclasses available (needs confirmation for new
  classes).
- Whether 2024 vs 2014 5e rules are the baseline: the data follows the
  2024 rules (Weapon Mastery, Origin feats, Magic Initiate as a
  background feat). The docs assume the same.
