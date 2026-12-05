import { term } from '../../i18n/terms';
import { formatBonus } from '../expr';

type Obj = Record<string, unknown>;

export const isWildShape = (statblock: Obj): boolean => {
    const tags = (statblock.tags as unknown[] | undefined) ?? [];
    return statblock.category === 'wildShape' || tags.includes('lunarWildShape') || tags.includes('wildShapeTemplate');
};

const SAVE_KEYS: Record<string, string> = { str: 'strength', dex: 'dexterity', con: 'constitution', int: 'intelligence', wis: 'wisdom', cha: 'charisma' };

export type StatRow =
    | { kind: 'score'; stat: string; score: number; mod: number; save: number; modText: string; saveText: string }
    | { kind: 'text'; stat: string; value: string };

/**
 * The ability row of a statblock. Saves default to the modifier; a wild shape keeps the character's saving throw
 * proficiencies (and Moon druid / toughness bonuses on Constitution).
 */
export function statblockStatRows(statblock: Obj, char?: Obj | null): StatRow[] {
    const stats = statblock.stats as Record<string, unknown> | undefined;
    if (!stats) return [];
    const wild = isWildShape(statblock);
    const saves = statblock.saves as Record<string, unknown> | undefined;
    const bonuses = statblock.saveBonus as Record<string, unknown> | undefined;
    return Object.entries(stats).map(([stat, value]): StatRow => {
        const score = Number(value);
        if (isNaN(score)) return { kind: 'text', stat, value: String(value) };
        const key = stat.toLowerCase();
        const mod = Math.floor((score - 10) / 2);
        let save = mod;
        if (saves && saves[key] !== undefined) {
            save = Number(saves[key]);
        } else if (wild && char) {
            const attributes = (char.attributes ?? {}) as Obj;
            const meta = (char.meta ?? {}) as Obj;
            if ((((char.saves as Obj | undefined)?.[SAVE_KEYS[key]] as Obj | undefined)?.proficiency as number || 0) > 0) save += Number(attributes.prof || 0);
            if (key === 'con') {
                if (attributes.increasedToughness !== undefined) save += Number(attributes.increasedToughness || 0);
                else if (attributes.conSaveBonus !== undefined) save += Number(attributes.conSaveBonus || 0);
                else if ((meta.sub === 'Circle of the Moon' || meta.sub === 'Moon') && (meta.level as number) >= 6) {
                    save += Number((((char.stats as Obj | undefined)?.wis as Obj | undefined)?.mod as number) || 0);
                }
            }
        }
        if (bonuses && bonuses[key] !== undefined) save += Number(bonuses[key]) || 0;
        return { kind: 'score', stat, score, mod, save, modText: String(formatBonus(mod)), saveText: String(formatBonus(save)) };
    });
}

/** "Walk 30 ft." style phrases for a statblock's non-zero speeds. */
export function statblockSpeeds(movement: Obj | undefined, lang: string): string[] {
    if (!movement) return [];
    const unit = term(lang, 'units', 'feet') as string;
    return Object.entries(movement).filter(([, speed]) => speed !== 0).map(([type, speed]) => `${term(lang, 'statblockMovement', type, type)} ${String(speed)} ${unit}`);
}

/** Phrases for a statblock's non-zero senses (passive Perception is not one). */
export function statblockSenses(senses: Obj | undefined, lang: string): string[] {
    if (!senses) return [];
    const unit = term(lang, 'units', 'feet') as string;
    return Object.entries(senses)
        .filter(([type, range]) => type !== 'passivePerception' && range !== 0)
        .map(([type, range]) => `${term(lang, 'statblockSenses', type, type)} ${String(range)} ${unit}`);
}

/** Localized damage types a statblock is vulnerable to. */
export function statblockVulnerabilities(vulnerabilities: unknown, lang: string): string[] {
    if (!Array.isArray(vulnerabilities)) return [];
    return vulnerabilities.map(v => String(term(lang, 'damageTypes', String(v).toLowerCase(), String(v))));
}

/** A statblock's languages line, translated through the `statblockLanguages` terms. */
export function statblockLanguages(languages: unknown, lang: string): string {
    if (typeof languages !== 'string' || !languages) return '';
    return String(term(lang, 'statblockLanguages', languages, languages));
}

/** Actions with Multiattack first. */
export function sortStatblockActions<A extends Obj>(actions: readonly A[]): A[] {
    const isMulti = (a: A) => a.id === 'multiattack' || (a.name as string | undefined)?.toLowerCase() === 'multiattack';
    return [...actions].sort((a, b) => (isMulti(a) && !isMulti(b) ? -1 : !isMulti(a) && isMulti(b) ? 1 : 0));
}
