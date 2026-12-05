/**
 * Locale-free summaries of what a selectable option does to AC and damage, for the builder's option chips.
 * The builder turns these into text with the active locale's terms.
 */

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type AcSummary =
    /** Unarmored defense: 10 + the listed abilities. */
    | { kind: 'unarmored'; abilities: Ability[] }
    /** A flat bonus (shields and the like): `+text`. */
    | { kind: 'bonus'; text: string }
    /** A fixed value. */
    | { kind: 'value'; value: string }
    /** `base + Dex`, capped at `cap`. */
    | { kind: 'dexCap'; base: string; cap: string }
    /** `base + Dex`. */
    | { kind: 'dex'; base: string }
    /** Any other formula over `stats.<ability>.mod`; the text keeps the expression for substitution. */
    | { kind: 'formula'; expr: string }
    /** A literal that is not a formula. */
    | { kind: 'text'; text: string };

/** What an option does to Armor Class, or null when it does not. `meta` is the character's meta (class, subclass). */
export function describeAc(option: Obj | null | undefined, meta: Obj | null | undefined): AcSummary | null {
    if (!option) return null;

    if (option.id === 'unarmored' || (option.tags || []).includes('unarmored')) {
        const cls = String(meta?.class || '').toLowerCase();
        const sub = String(meta?.sub || '').toLowerCase();
        if (cls === 'barbarian') return { kind: 'unarmored', abilities: ['dex', 'con'] };
        if (cls === 'monk') return { kind: 'unarmored', abilities: ['dex', 'wis'] };
        if (sub === 'draconic' || sub === 'dance') return { kind: 'unarmored', abilities: ['dex', 'cha'] };
        return { kind: 'unarmored', abilities: ['dex'] };
    }

    const children: Obj[] = option.children || [];
    const acEffect = children.find(c => c && c.type === 'Effect' && (c.target === 'attributes.ac' || c.target === 'ac'));

    if (acEffect) {
        if (acEffect.operation === 'add') {
            const val = String(acEffect.value).replace(/\$|\(|\)/g, '').trim();
            const num = parseInt(val, 10);
            return { kind: 'bonus', text: isNaN(num) ? val : String(num) };
        }

        if (acEffect.operation === 'set' || !acEffect.operation) {
            const val = String(acEffect.value || '').replace(/^\$\((.*)\)$/, '$1').trim();

            if (/^\d+$/.test(val)) return { kind: 'value', value: val };

            const minMatch = val.match(/^(\d+)\s*\+\s*Math\.min\((\d+),\s*stats\.dex\.mod\)$/);
            if (minMatch) return { kind: 'dexCap', base: minMatch[1], cap: minMatch[2] };

            const dexMatch1 = val.match(/^(\d+)\s*\+\s*stats\.dex\.mod$/);
            if (dexMatch1) return { kind: 'dex', base: dexMatch1[1] };
            const dexMatch2 = val.match(/^stats\.dex\.mod\s*\+\s*(\d+)$/);
            if (dexMatch2) return { kind: 'dex', base: dexMatch2[1] };

            if (val.includes('stats.')) return { kind: 'formula', expr: val };
            return { kind: 'text', text: val };
        }
    }

    if ((option.tags || []).includes('shieldEquipment') || option.id === 'shieldEquipment') return { kind: 'bonus', text: '2' };
    return null;
}

export interface DamageSummary {
    /** Dice, e.g. `1d8` or `1d8/1d10`; empty when unknown. */
    roll: string;
    /** Raw damage type name (`slashing`); empty when unknown. */
    type: string;
}

/** Damage of an option from its variables, else from the first damaging block of its mechanic. */
export function describeDamage(option: Obj): DamageSummary | null {
    const vars: Obj = option.variables || {};
    const tags: string[] = option.tags || [];

    let roll = vars.damageRoll ? String(vars.damageRoll) : '';
    const type = vars.damageType ? String(vars.damageType) : '';
    if (roll || type) {
        if (roll.includes('$') || roll.includes('?')) {
            const dice = roll.match(/\d+d\d+/g);
            roll = dice && dice.length > 0 ? [...new Set(dice)].join('/') : '';
        }
        if (roll || type) return { roll, type };
    }

    const mechanic: Obj | undefined = option.mechanic;
    if (!mechanic) return null;
    const block: Obj | undefined = mechanic.hit ? mechanic : (mechanic.blocks?.find((b: Obj) => b.hit) || mechanic.blocks?.[0]);
    if (block?.hit?.type !== 'damage' && !block?.hit?.dice) return null;

    const hit = block.hit;
    let rollStr = '';
    const dice = hit.dice;
    if (dice) {
        if (typeof dice === 'string' || typeof dice === 'number') {
            rollStr = String(dice);
        } else if (typeof dice === 'object') {
            const cnt = dice.count !== undefined ? String(dice.count) : '1';
            const sides = dice.sides !== undefined ? String(dice.sides) : '';
            if (sides.includes('?')) {
                const nums = sides.match(/\d+/g);
                if (nums && nums.length >= 2) rollStr = `${cnt}d${nums[0]}/${cnt}d${nums[1]}`;
                else if (nums && nums.length === 1) rollStr = `${cnt}d${nums[0]}`;
            } else if (cnt === '0' || sides === '0') {
                rollStr = dice.bonus ? String(dice.bonus) : '1';
            } else if (cnt && sides) {
                rollStr = `${cnt}d${sides}`;
            }
        }
    }

    let typeStr: string = hit.damageType || vars.damageType || '';
    if (!typeStr) {
        const dmgTag = tags.find(t => String(t).toLowerCase().endsWith('damage'));
        if (dmgTag) typeStr = String(dmgTag).replace(/damage$/i, '');
    }
    return { roll: rollStr, type: String(typeStr) };
}
