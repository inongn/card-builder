import type { Stat } from './nodes';

type Translate = (key: string, fallback?: string) => string;

/** The pools an ability score is built from; inputs are named `<pool>_<stat>`. */
export type AbilityPool = 'allocated' | 'origin' | 'asi';

/** Limits of the ability score pools, as the engine reports them in `character.attributes`. */
export interface AbilityLimits {
    pointBuyLimit: number;
    pointBuyScoreLimit: number;
    originPoolLimit: number;
    originScoreLimit: number;
    asiPoolLimit: number;
    originEligible?: string[];
}

/** Translated ability names. */
export function statNames(t: Translate): Record<Stat, string> {
    return {
        str: t('stats.str', 'Strength'),
        dex: t('stats.dex', 'Dexterity'),
        con: t('stats.con', 'Constitution'),
        int: t('stats.int', 'Intelligence'),
        wis: t('stats.wis', 'Wisdom'),
        cha: t('stats.cha', 'Charisma'),
    };
}

/** Label of one ability score input, `Strength (Allocated)`. */
export function abilityInputLabel(inputName: string, t: Translate): string {
    const [prefix, stat] = inputName.split('_');
    const prefixLabel = prefix === 'allocated' ? t('builder.allocated', 'Allocated') : prefix === 'origin' ? t('builder.origin', 'Origin') : t('builder.asi', 'ASI');
    return `${statNames(t)[stat.toLowerCase() as Stat] || stat.toUpperCase()} (${prefixLabel})`;
}
