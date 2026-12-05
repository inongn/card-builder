/**
 * Spellcasting rules (data-driven constants).
 * Moved from legacy `ExpressionEvaluator.getMaxSpellLevel`; results are identical.
 */

export interface SpellLevelContext {
    meta?: Record<string, unknown> | null;
    attributes?: Record<string, unknown> | null;
}

/** Classes whose max spell level is `min(9, ceil(level / 2))`. */
export const FULL_CASTER_CLASSES: readonly string[] = ['psion', 'wizard', 'sorcerer', 'cleric', 'druid', 'bard', 'warlock'];
/** Classes whose max spell level is `min(5, ceil(level / 4))`. */
export const HALF_CASTER_CLASSES: readonly string[] = ['paladin', 'ranger', 'artificer'];
/** Subclasses (of non-caster classes) with third-caster progression. */
export const THIRD_CASTER_SUBCLASSES: readonly string[] = ['eldritchknight', 'arcanetrickster', 'mysticarts'];
/** Third-caster max spell level by minimum character level (descending). */
export const THIRD_CASTER_THRESHOLDS: readonly (readonly [minLevel: number, spellLevel: number])[] = [
    [19, 4],
    [13, 3],
    [7, 2],
];

const isSet = (v: unknown): boolean => v !== undefined && v !== null;

/**
 * Maximum spell level for a character context. Explicit overrides win, in legacy order:
 * attributes.maxSpellLevel, attributes.maxLevel, meta.maxLevel.
 */
export function getMaxSpellLevel(context: SpellLevelContext | null | undefined): number {
    const meta = context?.meta ?? {};
    const attr = context?.attributes ?? {};
    if (isSet(attr.maxSpellLevel)) return Number(attr.maxSpellLevel);
    if (isSet(attr.maxLevel)) return Number(attr.maxLevel);
    if (isSet(meta.maxLevel)) return Number(meta.maxLevel);

    // legacy: `meta.level || 1` (0, '', NaN also fall back to 1)
    const level = Number(meta.level || 1);
    const cls = String(meta.class || '').toLowerCase();
    const sub = String(meta.sub || '').toLowerCase();

    if (FULL_CASTER_CLASSES.includes(cls)) return Math.min(9, Math.ceil(level / 2));
    if (HALF_CASTER_CLASSES.includes(cls)) return Math.min(5, Math.ceil(level / 4));
    if (THIRD_CASTER_SUBCLASSES.includes(sub)) {
        for (const [min, spell] of THIRD_CASTER_THRESHOLDS) if (level >= min) return spell;
        return 1;
    }
    return Math.min(9, Math.ceil(level / 2));
}
