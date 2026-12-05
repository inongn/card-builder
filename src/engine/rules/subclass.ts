const PREFIXES: readonly RegExp[] = [
    /^Path of (the )?/i,
    /^College of (the )?/i,
    /^Circle of (the )?/i,
    /^Warrior of (the )?/i,
    /^Oath of (the )?/i,
    /^Patron (the )?/i,
    /^(the )?Patron of (the )?/i,
    // Spanish
    /^Senda de(l| los| las)?\s+/i,
    /^Colegio de(l| los| las)?\s+/i,
    /^C[íi]rculo de(l| la| los| las)?\s+/i,
    /^Guerrero de(l| la| los| las)?\s+/i,
    /^Juramento de(l| la| los| las)?\s+/i,
    /^Patr[oó]n de(l| la| los| las)?\s+/i,
    /^Dominio de(l| la)?\s+/i,
];

/** Strips subclass prefixes/suffixes ("Path of the Ancestral Guardian" -> "Ancestral Guardian"). Legacy `cleanSubclassName`. */
export function cleanSubclassName<T>(name: T): T | string {
    if (!name || typeof name !== 'string') return name;
    let clean = name.trim();
    for (const prefix of PREFIXES) clean = clean.replace(prefix, '');
    clean = clean
        .replace(/\s+Domain$/i, '')
        .replace(/^Domain\s+/i, '')
        .replace(/\s+Patron$/i, '')
        .replace(/^Patron\s+/i, '')
        .replace(/\s+Sorcery$/i, '')
        .replace(/^Sorcery\s+/i, '')
        .replace(/\s+Dominio$/i, '')
        .replace(/^Dominio\s+/i, '')
        .replace(/\s+Patr[oó]n$/i, '')
        .replace(/^Patr[oó]n\s+/i, '')
        .replace(/\s+Hechicer[íi]a$/i, '')
        .replace(/^Hechicer[íi]a\s+/i, '')
        .trim();
    if (clean.length > 0) clean = clean.charAt(0).toUpperCase() + clean.slice(1);
    return clean;
}

/** Tag suffix marking a subclass option. */
export const SUBCLASS_TAG_SUFFIX = 'Subclass';
export const isSubclassTag = (t: unknown): boolean => typeof t === 'string' && t.endsWith(SUBCLASS_TAG_SUFFIX);
