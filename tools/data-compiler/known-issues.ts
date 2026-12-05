/**
 * Defects that exist in the data today. The data must not be edited during Phase 1, so these
 * errors are downgraded to warnings (matched by diagnostic code + file + exact message).
 * Anything NOT listed here fails the build. Remove entries as the data is fixed.
 * The `line` comments are informational (they drift as files are edited).
 */
export interface KnownIssue {
    code: string;
    file: string;
    message: string;
}

export const KNOWN_ISSUES: readonly KnownIssue[] = [
    // line 12
    { code: "unknown-reference", file: "data/backgrounds/acolyte.yml", message: "Reference target \"calligraphersTools\" does not exist" },
    // line 12
    { code: "unknown-reference", file: "data/backgrounds/sage.yml", message: "Reference target \"calligraphersTools\" does not exist" },
    // line 400
    { code: "unknown-reference", file: "data/base.yml", message: "Reference target \"weaponProperties\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/artificer.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 20
    { code: "unknown-reference", file: "data/classes/barbarian.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 19 [weaponProficiencies]
    { code: "unknown-reference", file: "data/classes/bard.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 8
    { code: "unknown-reference", file: "data/classes/classOptions/druid/circleSpells/tropicalLand.yml", message: "Reference target \"acidSpash\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/lifeDomain.yml", message: "Reference target \"massCureWounds\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/lifeDomain.yml", message: "Reference target \"raiseDead\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/lightDomain.yml", message: "Reference target \"flameStrike\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/lightDomain.yml", message: "Reference target \"scrying\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/trickeryDomain.yml", message: "Reference target \"dominatePerson\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/trickeryDomain.yml", message: "Reference target \"modifyMemory\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/warDomain.yml", message: "Reference target \"flameStrike\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/classOptions/warlock/vestigeDomain/warDomain.yml", message: "Reference target \"holdMonster\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/cleric.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 19
    { code: "unknown-reference", file: "data/classes/druid.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 45 [speakWithAnimals]
    { code: "unknown-reference", file: "data/classes/druid.yml", message: "Reference target \"SpeakWithAnimals\" does not exist" },
    // line 21
    { code: "unknown-reference", file: "data/classes/fighter.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/monk.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 20
    { code: "unknown-reference", file: "data/classes/paladin.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/psion.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 20
    { code: "unknown-reference", file: "data/classes/ranger.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 20
    { code: "unknown-reference", file: "data/classes/rogue.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/sorcerer.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 34
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/alchemist.yml", message: "Reference target \"cloudkill\" does not exist" },
    // line 35
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/alchemist.yml", message: "Reference target \"raiseDead\" does not exist" },
    // line 34
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/armorer.yml", message: "Reference target \"passwall\" does not exist" },
    // line 35
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/armorer.yml", message: "Reference target \"wallOfForce\" does not exist" },
    // line 34
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/artillerist.yml", message: "Reference target \"coneOfCold\" does not exist" },
    // line 35
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/artillerist.yml", message: "Reference target \"wallOfForce\" does not exist" },
    // line 35
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/cartographer.yml", message: "Reference target \"scrying\" does not exist" },
    // line 36
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/cartographer.yml", message: "Reference target \"teleportationCircle\" does not exist" },
    // line 31
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/reanimator.yml", message: "Reference target \"antilifeShell\" does not exist" },
    // line 32
    { code: "unknown-reference", file: "data/classes/subclasses/artificer/reanimator.yml", message: "Reference target \"raiseDead\" does not exist" },
    // line 37
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/life.yml", message: "Reference target \"greaterRestoration\" does not exist" },
    // line 38
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/life.yml", message: "Reference target \"massCureWounds\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/light.yml", message: "Reference target \"flameStrike\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/light.yml", message: "Reference target \"scrying\" does not exist" },
    // line 45
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/trickery.yml", message: "Reference target \"dominatePerson\" does not exist" },
    // line 46
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/trickery.yml", message: "Reference target \"modifyMemory\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/war.yml", message: "Reference target \"holdMonster\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/cleric/war.yml", message: "Reference target \"steelWindStrike\" does not exist" },
    // line 11 [improvedCritical]
    { code: "bad-expression", file: "data/classes/subclasses/fighter/champion.yml", message: "invalid expression $(Math.floor(attributes.movement.walk / 2) feet.): unbalanced parentheses in $( ... )" },
    // line 29
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfDevotion.yml", message: "Reference target \"commune\" does not exist" },
    // line 30
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfDevotion.yml", message: "Reference target \"flameStrike\" does not exist" },
    // line 31
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfGenies.yml", message: "Reference target \"banishingSmite\" does not exist" },
    // line 32
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfGenies.yml", message: "Reference target \"contactOtherPlane\" does not exist" },
    // line 52
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfGlory.yml", message: "Reference target \"legendLore\" does not exist" },
    // line 53
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfGlory.yml", message: "Reference target \"yolandesRegalPresence\" does not exist" },
    // line 76 [auraOfAlacrity]
    { code: "duplicate-node", file: "data/classes/subclasses/paladin/oathOfGlory.yml", message: "duplicate Effect id \"auraOfAlacrity\" in this file (first at line 70)" },
    // line 49
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfTheAncients.yml", message: "Reference target \"communeWithNature\" does not exist" },
    // line 50
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathOfTheAncients.yml", message: "Reference target \"treeStride\" does not exist" },
    // line 30
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathbreaker.yml", message: "Reference target \"contagion\" does not exist" },
    // line 31
    { code: "unknown-reference", file: "data/classes/subclasses/paladin/oathbreaker.yml", message: "Reference target \"steelWindStrike\" does not exist" },
    // line 70 [temporalGlitch]
    { code: "mechanic-schema", file: "data/classes/subclasses/psion/seer.yml", message: "mechanic fails activityMechanic schema: / must have required property 'attack'; / must NOT have additional properties; /trigger must be string" },
    // line 31
    { code: "unknown-reference", file: "data/classes/subclasses/ranger/feyWanderer.yml", message: "Reference target \"mislead\" does not exist" },
    // line 63
    { code: "unknown-reference", file: "data/classes/subclasses/ranger/gloomStalker.yml", message: "Reference target \"seeming\" does not exist" },
    // line 26
    { code: "unknown-reference", file: "data/classes/subclasses/ranger/hollowWarden.yml", message: "Reference target \"steelWindStrike\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/aberrant.yml", message: "Reference target \"rarysTelepathicBond\" does not exist" },
    // line 29
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/aberrant.yml", message: "Reference target \"telekinesis\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/clockwork.yml", message: "Reference target \"greaterRestoration\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/clockwork.yml", message: "Reference target \"wallOfForce\" does not exist" },
    // line 22
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/demonic.yml", message: "Reference target \"giantInsect\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/demonic.yml", message: "Reference target \"contactOtherPlane\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/demonic.yml", message: "Reference target \"modifyMemory\" does not exist" },
    // line 39
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/draconic.yml", message: "Reference target \"legendLore\" does not exist" },
    // line 40
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/draconic.yml", message: "Reference target \"summonDragon\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/shadow.yml", message: "Reference target \"contagion\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/shadow.yml", message: "Reference target \"creation\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/archfeyPatron.yml", message: "Reference target \"dominatePerson\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/archfeyPatron.yml", message: "Reference target \"seeming\" does not exist" },
    // line 14
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/celestialPatron.yml", message: "Reference target \"light\" does not exist" },
    // line 29
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/celestialPatron.yml", message: "Reference target \"greaterRestoration\" does not exist" },
    // line 30
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/celestialPatron.yml", message: "Reference target \"summonCelestial\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/fiendPatron.yml", message: "Reference target \"geas\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/fiendPatron.yml", message: "Reference target \"insectPlague\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/greatOldOnePatron.yml", message: "Reference target \"modifyMemory\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/greatOldOnePatron.yml", message: "Reference target \"telekinesis\" does not exist" },
    // line 11
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/undeadPatron.yml", message: "Reference target \"blindnessDeafness\" does not exist" },
    // line 27
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/undeadPatron.yml", message: "Reference target \"antilifeShell\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/classes/subclasses/warlock/undeadPatron.yml", message: "Reference target \"cloudkill\" does not exist" },
    // line 18
    { code: "unknown-reference", file: "data/classes/warlock.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 17
    { code: "unknown-reference", file: "data/classes/wizard.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 23
    { code: "unknown-reference", file: "data/core/spellcasting/fullCaster.yml", message: "Reference target \"level5SpellSlot\" does not exist" },
    // line 28
    { code: "unknown-reference", file: "data/core/spellcasting/fullCaster.yml", message: "Reference target \"level6SpellSlot\" does not exist" },
    // line 33
    { code: "unknown-reference", file: "data/core/spellcasting/fullCaster.yml", message: "Reference target \"level7SpellSlot\" does not exist" },
    // line 38
    { code: "unknown-reference", file: "data/core/spellcasting/fullCaster.yml", message: "Reference target \"level8SpellSlot\" does not exist" },
    // line 43
    { code: "unknown-reference", file: "data/core/spellcasting/fullCaster.yml", message: "Reference target \"level9SpellSlot\" does not exist" },
    // line 23
    { code: "unknown-reference", file: "data/core/spellcasting/halfCaster.yml", message: "Reference target \"level5SpellSlot\" does not exist" },
    // line 16
    { code: "unknown-reference", file: "data/feats/general/telepathic.yml", message: "Reference target \"telepathyLanguage\" does not exist" },
    // line 18
    { code: "unknown-reference", file: "data/species/triton.yml", message: "Reference target \"primordialLanguage\" does not exist" },
];
