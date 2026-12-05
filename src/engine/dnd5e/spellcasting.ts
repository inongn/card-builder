/**
 * Spellcasting rules. Per-class maximum spell levels live in data (`attributes.maxSpellLevel` on the caster
 * folders and classes); the engine keeps only the generic fallback.
 */

export interface SpellLevelContext {
    meta?: Record<string, unknown> | null;
    attributes?: Record<string, unknown> | null;
}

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

    // Fallback for characters without a caster Attribute (non-casters, empty character): legacy `meta.level || 1`
    // (0, '', NaN also fall back to 1). Casters get `attributes.maxSpellLevel` from data (docs/v2/data-review.md E4).
    const level = Number(meta.level || 1);
    return Math.min(9, Math.ceil(level / 2));
}

/** The level a spell slot Resource id stands for (`level3SpellSlot` is 3); 0 for any other id. */
export function spellSlotLevel(resourceId: unknown): number {
    const m = typeof resourceId === 'string' ? /^level(\d+)SpellSlot$/.exec(resourceId) : null;
    return m ? parseInt(m[1], 10) : 0;
}

/** Highest spell slot level among a character's resources (0 without slots). */
export function highestSlotLevel(resources: ReadonlyArray<{ id?: unknown }> | null | undefined): number {
    let max = 0;
    for (const r of resources ?? []) max = Math.max(max, spellSlotLevel(r.id));
    return max;
}

/**
 * The level of the character's Pact Magic slots (`attributes.pactSlotLevel`, set by the class in data), or null for
 * a character without Pact Magic.
 */
export function pactSlotLevel(character: { attributes?: Record<string, unknown> | null } | null | undefined): number | null {
    const level = character?.attributes?.pactSlotLevel;
    return level === undefined || level === null ? null : Number(level);
}
