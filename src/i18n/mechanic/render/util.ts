import type { Dice } from '../ir';

export function capitalize(str: string): string {
    if (!str || typeof str !== 'string') return str || '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** Dice with its minimum suffix (`2d8+3 (min: 8)`); `minWord` is the language's "min". */
export function diceText(d: Dice | null, minWord: string): string {
    if (!d) return '';
    return d.min !== null ? `${d.text} (${minWord}: ${d.min})` : d.text;
}

/** Free text trailing an attack/save block as a well-formed sentence: capitalized, ending in `.`, `!` or `?`. */
export function trailingSentence(text: string): string {
    const t = text.trim();
    if (!t) return '';
    const cap = capitalize(t);
    return /[.!?]$/.test(cap) ? cap : `${cap}.`;
}
