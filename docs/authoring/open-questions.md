# Open questions, inconsistencies and gaps

Part of the [authoring docs](README.md). Everything here was found while
checking the other docs against the code and the data. Where the code and
the data disagree, nothing was "fixed" in the docs: the disagreement is
recorded and, where it helps a porter, a recommended convention is given.
Items marked (verified) were reproduced by running the engine or renderer.

## A. Probable bugs in existing data

1. Unarmored Defense overrides worn armor (verified). `data/classes/barbarian.yml`
   (`unarmoredDefense`) and `monk.yml` use `set` on `attributes.ac` with no
   condition. Effects of `set` run in tree order and the class folder comes
   after the equipment slots, so a Barbarian in a Breastplate gets AC 13
   (10 + Dex + Con) instead of the breastplate's 14. The sample characters
   wear no armor, so nothing catches it. Needs an engine-supported
   "wearing armor" condition (an `attributes` flag like `wieldsLight`) or an
   AC-formula max rule.
2. Archery does nothing. `data/feats/fightingStyles/archery.yml` adds to
   `attributes.ranged.roll`, but weapons read `attributes.ranged.attack` /
   `.bonus`. An Effect on an unknown target is silent.
3. Defense fighting style (`defense.yml`) has no armor condition although its
   summary says "while wearing armor".
4. Champion's Improved Critical (`data/classes/subclasses/fighter/champion.yml`)
   is a Trait; nothing in the engine models the critical range.
5. Graze mastery pushes `dice: $(attributes.prof)`
   (`data/core/coreExtras/masteryProperties.yml`); the rule uses the
   ability modifier.
6. `data/classes/druid.yml` begins with `zid: druid` instead of `id`; the id
   comes from the filename fallback. `data/classes/fighter.yml` has a
   dangling typeless child `- id: CoreFighterTraits`.
7. `data/classes/classOptions/warlock/invocations/pactOfTheChain.yml` is
   `id: pactOfTheChainFolder` with `type: Attribute` plus children; it
   should be a Folder.
8. `data/statblocks/companions/beast/beastOfLand.yml` has id
   `beastOfTheLand` (filename and id differ; every other Beast file
   matches). Beast Master's rename Effect targets `beastOfTheLand`.
9. `titanForm.yml` and `wildShape.yml` (statblocks/wildShape) have no
   `type` (the two `missing-type` warnings).
10. Language References are broken: `telepathyLanguage` and
    `primordialLanguage` do not exist (known-issue warnings), and
    character languages are not modeled at all (only statblock
    `languages`). Fallback today: Trait text.
11. The 19 known-issue `unknown-reference` warnings
    (`tools/data-compiler/known-issues.ts`), for example
    `simpleWeaponProficiency` x14, `calligraphersTools`, `weaponProperties`,
    `giantInsect`. They hide real missing nodes; an equivalent mistake in a
    port is not downgraded and fails the build.
12. Mage Armor uses prose in a payload value
    (`value: 13 plus its Dexterity modifier`,
    `data/spells/level1Spells/mageArmor.yml`). `$(13 + stats.dex.mod)` is
    the machine-readable form recommended by `.agents/AGENTS.md`.
13. `data/species/dragonborn/*.yml` spells the attribute `dragonicAncestryDamage`
    ("dragonic") while the node is "draconic". Consistent, so it works.
14. Lay On Hands is modeled with `dice: {count: 0, sides: 0, bonus: 5}` and
    `text: per charge expended` to mean "5 HP per point" (hack).
    `data/classes/paladin.yml`.
15. `Trait.target` (Grappler) appears inert.

## B. Renderer gaps (EN output) (all verified)

1. `rollModifier` `mode: floor` renders as "Disadvantage"; spec `mode:
   reroll` also falls through to "Disadvantage". Only advantage, bonus and
   penalty are handled. Legacy `modifierType: reroll` renders ("rerolls
   the roll").
2. A `healing` payload inside an `automatic` block prints no verb: "You
   1d6+2 Temporary Hit Points". Workaround: `pattern: healing`.
3. A damage payload with `extra: true` and `target.inherit: trigger` prints
   "the target an extra 2d6 Radiant damage" (missing "takes").
4. `target.range: 60` (number) prints "within 60" with no unit; also the
   `range` produced inside AoE text ("a point within 60").
5. `damageType: same type` prints "Same type damage" (monk Redirect
   Attacks). Use text.
6. `summon` and `transform` print the raw statblock id ("You summon
   steelDefender").
7. Trigger events do not carry subject information. `miss_with_attack`
   prints "When you miss with an attack", wrong for Riposte (a creature
   misses you). `spellFilter` and `attackFilter` values are mostly not
   printed. A trigger on the top level of a multi-block mechanic is not
   printed.
8. AoE sizes for cubes, cylinders and emanations are printed as
   "N-foot-radius" shapes (a cube side is not a radius).
9. `damageReduction` with `flat` prints "reduce ... damage taken by 3",
   while `dice`/`amount` forms print "reduce the damage by ...". Parry
   prints "reduce damage taken by 1d8+3".
10. The upcast label appears only when the character has a slot above the
    Activity's base level; a Warlock upcasts from the Pact slot level.
    A level-1 character never sees it, which is easy to mistake for a
    missing `upcast` block.
11. Duration casing is inconsistent (`Instantaneous` vs `instantaneous`).
    Free text; only `concentration` and `instantaneous` are parsed.

## C. Code versus docs disagreements

1. `.agents/AGENTS.md` says "NEVER use numeric array indices in Effect
   targets". The selector code (`src/engine/selector/`) now supports numeric
   index segments. Upcast `modifications.path` uses bracket indices
   (`hit[0].dice.count`) as well.
2. `.agents/AGENTS.md` mentions `mode: sequence`; the schema enum is
   `succession | choice`.
3. A mechanic written as a bare array, or `blocks` with no `mode`, is
   accepted by the describer as a succession but rejected by the schema.
4. The schema does not enforce per-type required payload fields because
   the legacy untyped `DamageEntry` branch accepts any object (`{type:
   sense}` validates). Real typos pass `data:check`.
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
| Action text | `description` (long) vs `mechanic` vs `summary` | `summary` + `mechanic`; no `description` when a mechanic exists (pending change) |
| Duration | `duration:` text vs payload `duration` | Both, independently: Activity `duration` for the card; payload `duration` for the text of an effect inside it |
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
