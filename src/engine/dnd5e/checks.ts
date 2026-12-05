/**
 * Skill and saving throw bonuses: the one place that knows how an ability modifier and the proficiency bonus combine.
 * `level` is the Skill/Save node's `proficiency` field (0 none, 0.5 half, 1 proficient, 2 expertise).
 */

/** Ability modifier plus the proficiency bonus times the proficiency level, rounded down. */
export const checkBonus = (statMod: number, proficiencyBonus: number, level: number): number =>
    Math.floor(statMod + proficiencyBonus * level);

/**
 * The `bonus` expression of a Skill or Save node (`root` is `skills` or `saves`): the same rule as `checkBonus`, over the
 * node's own `stat` and `proficiency`, so an Effect that changes either also changes the bonus.
 */
export const checkBonusExpression = (root: string, id: string): string =>
    `$(Math.floor(stats[${root}.${id}.stat].mod + attributes.prof * ${root}.${id}.proficiency))`;
