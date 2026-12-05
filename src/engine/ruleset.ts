import type { ExprContext, Scope } from './expr/types';
import { dnd5e } from './dnd5e';

/**
 * The seam between the system-blind engine core (`expr`, `query`, `selector`, `library`, `build`) and the rules of
 * one game system. The core calls only these hooks; everything D&D 2024 specific lives in `engine/dnd5e`, which is
 * the only module imported here. Another system supplies its own `Ruleset` through `useRuleset`.
 */
export interface Ruleset {
    /** `local.*` entries every expression sees unless the node supplies them (D&D: `maxLevel`). */
    defaultLocal(ctx: ExprContext): Scope;
    /** True for the tag that marks a subclass option. */
    isSubclassTag(tag: unknown): boolean;
    /** The subclass name as shown in the character's identity. */
    cleanSubclassName<T>(name: T): T | string;
    /** The default `bonus` expression of a Skill (`skills`) or Save (`saves`) node that has no `bonus` of its own. */
    checkBonus(root: 'skills' | 'saves', id: string): string;
    /** Final pass over the built character, in place (D&D: distances rounded to multiples of 5 feet). */
    finalize(character: Record<string, unknown>): void;
}

let active: Ruleset = dnd5e;

export const ruleset = (): Ruleset => active;
export const useRuleset = (next: Ruleset): void => { active = next; };
