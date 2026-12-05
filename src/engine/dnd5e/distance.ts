/** Numeric movement/sense fields rounded to a multiple of 5 where they are produced. */
export const DISTANCE_FIELDS: ReadonlySet<string> = new Set([
    'walk', 'fly', 'swim', 'burrow', 'climb', 'darkvision', 'blindsight', 'tremorsense', 'truesight',
]);

const round5 = (n: number): number => Math.round(n / 5) * 5;

/** Rounds `N feet` and `N-foot` occurrences in a string to multiples of 5. */
export function roundDistanceText(text: string): string {
    return text
        .replace(/(\d+)\s*feet/gi, (_m, p1: string) => `${round5(parseInt(p1, 10))} feet`)
        .replace(/(\d+)\s*-\s*foot/gi, (_m, p1: string) => `${round5(parseInt(p1, 10))}-foot`);
}

/**
 * Legacy `roundDistancesInObject`: in-place walk rounding every string and the numeric distance fields.
 * Phase 3 narrows this to the fields where the values are produced.
 */
export function roundDistancesInObject<T>(obj: T): T {
    if (!obj) return obj;
    if (typeof obj === 'string') return roundDistanceText(obj) as unknown as T;
    if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
            if (typeof obj[i] === 'string') obj[i] = roundDistanceText(obj[i] as string);
            else if (typeof obj[i] === 'object') roundDistancesInObject(obj[i]);
        }
    } else if (typeof obj === 'object') {
        const o = obj as Record<string, unknown>;
        for (const key of Object.keys(o)) {
            const val = o[key];
            if (typeof val === 'string') o[key] = roundDistanceText(val);
            else if (typeof val === 'number' && DISTANCE_FIELDS.has(key)) o[key] = round5(val);
            else if (typeof val === 'object') roundDistancesInObject(val);
        }
    }
    return obj;
}
