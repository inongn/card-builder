/**
 * The D&D 2024 rules layer of the engine: every helper that knows a number or a name from the game lives here
 * (spellcasting, subclasses, distances). The system-blind core reaches it only through `engine/ruleset.ts`;
 * the sheet and i18n layers import it directly.
 */
import type { Ruleset } from '../ruleset';
import { getMaxSpellLevel } from './spellcasting';
import { cleanSubclassName, isSubclassTag } from './subclass';
import { roundDistancesInObject } from './distance';
import { checkBonusExpression } from './checks';

export * from './spellcasting';
export * from './subclass';
export * from './distance';
export * from './checks';

export const dnd5e: Ruleset = {
    defaultLocal: ctx => ({ maxLevel: getMaxSpellLevel(ctx) }),
    isSubclassTag,
    checkBonus: checkBonusExpression,
    cleanSubclassName,
    finalize: character => { roundDistancesInObject(character); },
};
