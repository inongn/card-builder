import { describeMechanic } from './describe';
import type { ActivityInput, CharacterInput } from './describe';
import type { Translations } from './ir';
import { renderMechanic as renderEn } from './render/en';
import { renderMechanic as renderEs } from './render/es';

export { describeMechanic } from './describe';
export type { ActivityInput, CharacterInput, DescribeOptions } from './describe';
export type * from './ir';
export { renderEn, renderEs };

/** English mechanic text of an activity (Markdown). */
export function formatActivityMechanic(activity: ActivityInput | null | undefined, characterData?: CharacterInput | null): string {
    const ir = describeMechanic(activity, characterData);
    return ir ? renderEn(ir) : '';
}

/** Spanish mechanic text of an activity; `translations` is the ES `data.json` (passed explicitly). */
export function formatActivityMechanicEs(
    activity: ActivityInput | null | undefined,
    characterData?: CharacterInput | null,
    translations?: Translations | null,
): string {
    const t = (translations && ((translations as { dataTranslations?: Translations }).dataTranslations || translations)) || {};
    const ir = describeMechanic(activity, characterData, { translations: t });
    return ir ? renderEs(ir) : '';
}

export function formatMechanic(
    activity: ActivityInput | null | undefined,
    characterData: CharacterInput | null | undefined,
    locale: string,
    translations?: Translations | null,
): string {
    return locale === 'es' ? formatActivityMechanicEs(activity, characterData, translations) : formatActivityMechanic(activity, characterData);
}
