import { cleanSubclassName } from './subclass';
import { pattern, term } from './terms';

export { cleanSubclassName };

/** Field localizer (`useLocale().localize`): the translated `field` of item `id`, else `fallback`. */
export type Localizer = (id: string, field: string, fallback?: unknown) => unknown;

/**
 * Converts a string to camelCase, safely stripping apostrophes first (e.g. "Thieves' Tools" -> "thievesTools")
 */
export function toCamelCase(str: unknown): string {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/['’]/g, '')
        .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
        .replace(/^[A-Z]/, c => c.toLowerCase());
}

/**
 * Localizes a subclass name, attempting subId, camelCase, cleaned name, and derived category lookups.
 */
export function localizeSubclass(subName: string | undefined, subId: string | undefined, localize?: Localizer): string {
    if (!subName && !subId) return '';
    if (!localize) return subName ? String(cleanSubclassName(subName)) : '';

    if (subId) {
        const byId = localize(subId, 'name') as string | undefined;
        if (byId && byId !== subId) {
            return String(cleanSubclassName(byId));
        }
    }

    if (!subName) return '';

    const cleaned = String(cleanSubclassName(subName));
    const camel = toCamelCase(subName);
    const cleanedCamel = toCamelCase(cleaned);
    const pascal = cleanedCamel ? cleanedCamel.charAt(0).toUpperCase() + cleanedCamel.slice(1) : '';

    const candidates = [
        camel,
        cleanedCamel,
        subName.toLowerCase(),
        cleaned.toLowerCase(),
        // Cleric domains (e.g. Life -> lifeDomain)
        `${cleanedCamel}Domain`,
        // Paladin oaths (e.g. Devotion -> oathOfDevotion, Ancients -> oathOfTheAncients)
        `oathOf${pascal}`,
        `oathOfThe${pascal}`,
        cleanedCamel.toLowerCase().includes('genies') ? 'oathOfGenies' : null,
        // Druid circles (e.g. Preservation -> circleOfPreservation, Stars -> circleOfTheStars)
        `circleOf${pascal}`,
        `circleOfThe${pascal}`,
        // Warlock patrons (e.g. Archfey -> archfeyPatron, Great Old One -> greatOldOnePatron)
        `${cleanedCamel}Patron`,
        // Sorcerer (e.g. Demonic -> demonicSorcery, Wild Magic -> wildMagicSorcery)
        `${cleanedCamel}Sorcery`,
        // Monk traditions
        `warriorOf${pascal}`,
        `warriorOfThe${pascal}`,
        // Bard & Barbarian
        `collegeOf${pascal}`,
        `collegeOfThe${pascal}`,
        `pathOf${pascal}`,
        `pathOfThe${pascal}`
    ].filter(Boolean) as string[];

    for (const key of candidates) {
        const val = localize(key, 'name') as string | undefined;
        if (val && val !== key) {
            return String(cleanSubclassName(val));
        }
    }

    return cleaned;
}

/**
 * Formats a class name with its subclass according to locale rules.
 * English: "Banneret Fighter"
 * Spanish: "Guerrero (Abanderado)"
 */
export function formatClassWithSubclass(displayClass: string | undefined, displaySub: string | undefined, lang: string): string {
    if (!displayClass && !displaySub) return '';
    if (!displaySub) return displayClass || '';
    if (!displayClass) return displaySub || '';
    return pattern(lang, 'classWithSubclass', { class: displayClass, sub: displaySub }).trim();
}

function cleanPrefix(str: string): string {
    if (!str || typeof str !== 'string') return str;
    let s = str
        .replace(/^Resistencia a(l| la)?\s+/i, '')
        .replace(/^Inmunidad a(l| la)?\s+/i, '')
        .replace(/^Ventaja en (estado )?/i, '')
        .replace(/^Ventaja en\s+/i, '')
        .trim();
    if (s.length > 0) s = s.charAt(0).toUpperCase() + s.slice(1);
    return s;
}

/**
 * Localizes an item from the passive infobox (tools, resistances, immunities, advantages).
 */
export function localizeInfoboxValue(val: unknown, category: string, localize: Localizer | undefined, lang: string): unknown {
    if (!val) return val;
    const lookup = (id: string, field: string) => localize?.(id, field) as string | undefined;
    if (typeof val !== 'string') return val;

    const trimmed = val.trim();
    const lower = trimmed.toLowerCase();
    const camel = toCamelCase(trimmed);

    if (category === 'tools') {
        const toolData = lookup(camel, 'name') || lookup(lower, 'name');
        if (toolData && toolData !== camel) return toolData;
        if (camel === 'thievesTools') return term(lang, 'infobox', 'thievesTools', trimmed);
        return trimmed;
    }

    if (category === 'resistances') {
        const type = lower.replace(/\s+damage$/i, '').trim();
        const resEntry = lookup(`${type}Resistance`, 'name');
        if (resEntry && resEntry !== `${type}Resistance`) return cleanPrefix(resEntry);
        const dmg = term(lang, 'damageTypes', type);
        return dmg ? pattern(lang, 'damageResistance', { Type: dmg }) : trimmed;
    }

    if (category === 'immunities') {
        const isDamage = lower.endsWith(' damage');
        if (isDamage) {
            const type = lower.replace(/\s+damage$/i, '').trim();
            const immEntry = lookup(`${type}Immunity`, 'name');
            if (immEntry && immEntry !== `${type}Immunity`) return cleanPrefix(immEntry);
            const dmg = term(lang, 'damageTypes', type);
            if (dmg) return pattern(lang, 'damageImmunity', { type: dmg.toLowerCase(), Type: dmg });
        }
        const condType = lower.replace(/^(state\s+|cond\s+)/i, '').trim();
        const cond = term(lang, 'conditions', condType);
        if (cond) return cond;
        const immCondEntry = lookup(`${toCamelCase(condType)}Immunity`, 'name');
        if (immCondEntry && immCondEntry !== `${toCamelCase(condType)}Immunity`) return cleanPrefix(immCondEntry);
        return trimmed;
    }

    if (category === 'advantages') {
        if (lower === 'death saves' || lower === 'deathsaves') {
            const ds = lookup('deathSaveAdvantage', 'name');
            if (ds && ds !== 'deathSaveAdvantage') return cleanPrefix(ds);
            return term(lang, 'infobox', 'deathSaves', 'Death saves');
        }
        const advCond = term(lang, 'conditions', lower);
        if (advCond) return advCond;
        const advEntry = lookup(`${camel}Advantage`, 'name');
        if (advEntry && advEntry !== `${camel}Advantage`) return cleanPrefix(advEntry);
        return trimmed;
    }

    return trimmed;
}

/**
 * Localizes senses and movement keys and values for display in passive infobox.
 */
export function localizeSenseOrMovement(key: string, value: unknown, category: string, localize: Localizer | undefined, lang: string): string {
    const lower = key.toLowerCase();
    const capitalized = key.charAt(0).toUpperCase() + key.slice(1);
    let label = term(lang, category, lower);
    if (!label && category === 'senses' && localize) label = localize(lower, 'name') as string | undefined;
    const unit = typeof value === 'number' ? ` ${term(lang, 'units', 'feetShort')}` : '';
    return `${label || capitalized} (${value}${unit})`;
}
