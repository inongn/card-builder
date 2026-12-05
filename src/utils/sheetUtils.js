import { ExpressionEvaluator } from '../engine/ExpressionEvaluator.js';
import { DEFAULT_LANG, pattern, term } from '../i18n/terms.ts';

/**
 * Strips title prefixes/suffixes to extract the core subclass name (works for EN and ES)
 */
export function cleanSubclassName(name) {
    if (!name || typeof name !== 'string') return name;

    let clean = name.trim();

    const prefixes = [
        /^Path of (the )?/i,
        /^College of (the )?/i,
        /^Circle of (the )?/i,
        /^Warrior of (the )?/i,
        /^Oath of (the )?/i,
        /^Patron (the )?/i,
        /^(the )?Patron of (the )?/i,
        // Spanish prefixes
        /^Senda de(l| la| los| las)?\s+/i,
        /^Colegio de(l| la| los| las)?\s+/i,
        /^C[íi]rculo de(l| la| los| las)?\s+/i,
        /^Guerrero de(l| la| los| las)?\s+/i,
        /^Juramento de(l| la| los| las)?\s+/i,
        /^Patr[oó]n de(l| la| los| las)?\s+/i,
        /^Dominio de(l| la| los| las)?\s+/i
    ];

    for (const prefix of prefixes) {
        clean = clean.replace(prefix, '');
    }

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

    if (clean.length > 0) {
        clean = clean.charAt(0).toUpperCase() + clean.slice(1);
    }

    return clean;
}

/**
 * Converts a string to camelCase, safely stripping apostrophes first (e.g. "Thieves' Tools" -> "thievesTools")
 */
export function toCamelCase(str) {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/['’]/g, '')
        .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
        .replace(/^[A-Z]/, c => c.toLowerCase());
}

/**
 * Localizes a subclass name, attempting subId, camelCase, cleaned name, and derived category lookups.
 */
export function localizeSubclass(subName, subId, localize, lang) {
    if (!subName && !subId) return '';
    if (lang !== 'es' || !localize) return subName ? cleanSubclassName(subName) : '';

    if (subId) {
        const byId = localize(subId, 'name');
        if (byId && byId !== subId) {
            return cleanSubclassName(byId);
        }
    }

    if (!subName) return '';

    const cleaned = cleanSubclassName(subName);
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
    ].filter(Boolean);

    for (const key of candidates) {
        const val = localize(key, 'name');
        if (val && val !== key) {
            return cleanSubclassName(val);
        }
    }

    return cleaned;
}

/**
 * Formats a class name with its subclass according to locale rules.
 * English: "Banneret Fighter"
 * Spanish: "Guerrero (Abanderado)"
 */
export function formatClassWithSubclass(displayClass, displaySub, lang) {
    if (!displayClass && !displaySub) return '';
    if (!displaySub) return displayClass || '';
    if (!displayClass) return displaySub || '';
    return pattern(lang, 'classWithSubclass', { class: displayClass, sub: displaySub }).trim();
}

function cleanPrefix(str) {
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
export function localizeInfoboxValue(val, category, localize, lang) {
    if (!val || lang !== 'es' || !localize) return val;
    if (typeof val !== 'string') return val;

    const trimmed = val.trim();
    const lower = trimmed.toLowerCase();
    const camel = toCamelCase(trimmed);

    if (category === 'tools') {
        const toolData = localize(camel, 'name') || localize(lower, 'name');
        if (toolData && toolData !== camel) return toolData;
        if (camel === 'thievesTools') return term(lang, 'infobox', 'thievesTools', trimmed);
        return trimmed;
    }

    if (category === 'resistances') {
        const type = lower.replace(/\s+damage$/i, '').trim();
        const resEntry = localize(`${type}Resistance`, 'name');
        if (resEntry && resEntry !== `${type}Resistance`) return cleanPrefix(resEntry);
        return term(lang, 'damageTypes', type, trimmed);
    }

    if (category === 'immunities') {
        const isDamage = lower.endsWith(' damage');
        if (isDamage) {
            const type = lower.replace(/\s+damage$/i, '').trim();
            const immEntry = localize(`${type}Immunity`, 'name');
            if (immEntry && immEntry !== `${type}Immunity`) return cleanPrefix(immEntry);
            const dmg = term(lang, 'damageTypes', type);
            if (dmg) return pattern(lang, 'damageImmunity', { type: dmg.toLowerCase() });
        }
        const condType = lower.replace(/^(state\s+|cond\s+)/i, '').trim();
        const cond = term(lang, 'conditions', condType);
        if (cond) return cond;
        const immCondEntry = localize(`${toCamelCase(condType)}Immunity`, 'name');
        if (immCondEntry && immCondEntry !== `${toCamelCase(condType)}Immunity`) return cleanPrefix(immCondEntry);
        return trimmed;
    }

    if (category === 'advantages') {
        if (lower === 'death saves' || lower === 'deathsaves') {
            const ds = localize('deathSaveAdvantage', 'name');
            if (ds && ds !== 'deathSaveAdvantage') return cleanPrefix(ds);
            return term(lang, 'infobox', 'deathSaves', 'Death saves');
        }
        const advCond = term(lang, 'conditions', lower);
        if (advCond) return advCond;
        const advEntry = localize(`${camel}Advantage`, 'name');
        if (advEntry && advEntry !== `${camel}Advantage`) return cleanPrefix(advEntry);
        return trimmed;
    }

    return trimmed;
}

/**
 * Localizes senses and movement keys and values for display in passive infobox.
 */
export function localizeSenseOrMovement(key, value, category, localize, lang) {
    const lower = key.toLowerCase();
    const capitalized = key.charAt(0).toUpperCase() + key.slice(1);
    let label = term(lang, category, lower);
    if (!label && category === 'senses' && lang !== DEFAULT_LANG && localize) label = localize(lower, 'name');
    const unit = typeof value === 'number' ? ` ${term(lang, 'units', 'feetShort')}` : '';
    return `${label || capitalized} (${value}${unit})`;
}

/**
 * Evaluates inline dynamic expressions like $(Math.floor(...)) inside localized text.
 */
export function evaluateText(text, context) {
    if (!text || typeof text !== 'string') return text;
    if (!text.includes('$') && !text.includes('local.')) return text;
    try {
        const evaluator = new ExpressionEvaluator(context || {});
        return String(evaluator.evaluate(text));
    } catch (e) {
        return text;
    }
}
