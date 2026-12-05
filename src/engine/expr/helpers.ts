/** Helper functions available inside expression bodies (ported from legacy). */

export function formatBonus(value: unknown): unknown {
    if (typeof value === 'number') {
        if (isNaN(value)) return value;
        if (value === 0) return '+0';
        return value > 0 ? `+${value}` : `${value}`;
    }
    return value;
}

export function formatDice(dice: unknown): string {
    if (!dice) return '';
    if (typeof dice === 'string' || typeof dice === 'number') return String(dice);
    if (typeof dice === 'object') {
        const d = dice as Record<string, unknown>;
        const count = d.count !== undefined && d.count !== null ? String(d.count).trim() : '';
        const sides = d.sides !== undefined && d.sides !== null ? String(d.sides).trim() : '';

        let bonusStr = '';
        if (d.bonus !== undefined && d.bonus !== null) {
            const rawBns = d.bonus;
            const numBns = typeof rawBns === 'number' ? rawBns : Number(rawBns);
            if (!isNaN(numBns) && numBns !== 0) {
                bonusStr = String(formatBonus(numBns));
            } else if (typeof rawBns === 'string' && rawBns !== '' && rawBns !== '0') {
                bonusStr = rawBns.startsWith('+') || rawBns.startsWith('-') ? rawBns : `+${rawBns}`;
            }
        }

        if (count && sides && Number(sides) > 0) return `${count}d${sides}${bonusStr}`;
        if (bonusStr) return bonusStr.replace(/^\+/, '');
        if (count) return String(count);
    }
    return '';
}

/** Formats `{key}`, `{value}`, `{bonus}`, `{Title}` placeholders for each entry of `obj`. */
export function formatObject(obj: unknown, template: string, separator = ', '): string {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return '';
    return Object.entries(obj as Record<string, unknown>)
        .map(([key, value]) =>
            template
                .replace(/\{key\}/g, key)
                .replace(/\{value\}/g, String(value))
                .replace(/\{bonus\}/g, String(formatBonus(value)))
                .replace(/\{Title\}/g, key.charAt(0).toUpperCase() + key.slice(1)))
        .join(separator);
}

export function capitalize(str: unknown): unknown {
    if (!str || typeof str !== 'string') return str;
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Builds `progression(...)` bound to a character level (legacy: `meta.level || 1`). */
export function makeProgression(level: unknown): (...values: unknown[]) => unknown {
    const lvl = (level || 1) as number;
    return (...values: unknown[]) => {
        const list = (values.length === 1 && Array.isArray(values[0])) ? (values[0] as unknown[]) : values;
        return list[Math.min(lvl - 1, list.length - 1)] || 0;
    };
}
