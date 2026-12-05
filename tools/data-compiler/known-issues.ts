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
    // line 17
    { code: "unknown-reference", file: "data/classes/cleric.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
    // line 19
    { code: "unknown-reference", file: "data/classes/druid.yml", message: "Reference target \"simpleWeaponProficiency\" does not exist" },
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
    // line 22
    { code: "unknown-reference", file: "data/classes/subclasses/sorcerer/demonic.yml", message: "Reference target \"giantInsect\" does not exist" },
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
