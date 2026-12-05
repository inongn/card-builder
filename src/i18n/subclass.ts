import { LANGS, TERMS } from './terms';

/** Compiled `subclassAffixes` of every language, in language order (prefixes first, then affix words). */
function compile(): { prefixes: RegExp[]; words: RegExp[] } {
    const prefixes: RegExp[] = [];
    const words: RegExp[] = [];
    for (const lang of LANGS) {
        const table = TERMS[lang].subclassAffixes as { prefixes?: string[]; words?: string[] } | undefined;
        for (const src of table?.prefixes ?? []) prefixes.push(new RegExp(src, 'i'));
        for (const w of table?.words ?? []) words.push(new RegExp(`\\s+${w}$`, 'i'), new RegExp(`^${w}\\s+`, 'i'));
    }
    return { prefixes, words };
}

let compiled: ReturnType<typeof compile> | undefined;

/**
 * Strips title prefixes/suffixes to extract the core subclass name ("Path of the Ancestral Guardian" ->
 * "Ancestral Guardian"). The affixes live in `locales/<lang>/terms.json` (`subclassAffixes`); every
 * language is stripped, so names of either language clean the same way.
 */
export function cleanSubclassName<T>(name: T): T | string {
    if (!name || typeof name !== 'string') return name;
    const { prefixes, words } = (compiled ??= compile());
    let clean = name.trim();
    for (const p of prefixes) clean = clean.replace(p, '');
    for (const w of words) clean = clean.replace(w, '');
    clean = clean.trim();
    if (clean.length > 0) clean = clean.charAt(0).toUpperCase() + clean.slice(1);
    return clean;
}
