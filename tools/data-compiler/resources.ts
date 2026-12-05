import type { ParsedResource } from './types.js';

const SPELL_SLOT = /^level(\d+)SpellSlot$/;
const COST_FORM = /^(\d+)\s+([A-Za-z_]\w*)$/;
const PLAIN_ID = /^[A-Za-z_]\w*$/;

/**
 * Parse one `resource:` string.
 *   `levelNSpellSlot`      -> { kind: 'spellSlot', level: N }
 *   `limited`              -> { kind: 'limited' }
 *   `N someResource`       -> { kind: 'resource', id: 'someResource', cost: N }
 *   `someResource`         -> { kind: 'resource', id: 'someResource', cost: 1 }
 *   '' (blank)             -> { kind: 'none' }
 * Returns null for unknown forms. When `knownResourceIds` is given, a resource id that is
 * not in it is also an unknown form.
 */
export function parseResource(raw: string, knownResourceIds?: ReadonlySet<string>): ParsedResource | null {
    const s = raw.trim();
    if (s === '') return { kind: 'none' };
    const slot = SPELL_SLOT.exec(s);
    if (slot) return { kind: 'spellSlot', level: Number(slot[1]) };
    if (s === 'limited') return { kind: 'limited' };
    const cost = COST_FORM.exec(s);
    let id: string;
    let amount: number;
    if (cost) {
        amount = Number(cost[1]);
        id = cost[2];
    } else if (PLAIN_ID.test(s)) {
        amount = 1;
        id = s;
    } else {
        return null;
    }
    if (knownResourceIds && !knownResourceIds.has(id)) return null;
    return { kind: 'resource', id, cost: amount };
}

/**
 * Parse an Activity's `resource:` value (absent, a string, or an array of alternatives).
 * Returns null when any form is unknown (non-string entries, unparsable strings, unknown ids).
 */
export function parseActivityResource(value: unknown, knownResourceIds?: ReadonlySet<string>): ParsedResource[] | null {
    if (value === undefined || value === null) return [{ kind: 'none' }];
    const list = Array.isArray(value) ? value : [value];
    if (list.length === 0) return [{ kind: 'none' }];
    const out: ParsedResource[] = [];
    for (const item of list) {
        if (typeof item !== 'string') return null;
        const p = parseResource(item, knownResourceIds);
        if (!p) return null;
        out.push(p);
    }
    return out;
}
