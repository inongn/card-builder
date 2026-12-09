import { describeMechanic } from './describe';
import type { ActivityInput, CharacterInput } from './describe';
import type { Translations } from './ir';
import { renderMechanic as renderEn } from './render/en';
import { renderMechanic as renderEs } from './render/es';
import { buildPlayAction } from './play/build';
import { PLAY_EN } from './play/en';
import { PLAY_ES } from './play/es';
import { EMPTY_PLAY_ACTION } from './play/model';
import type { PlayAction } from './play/model';

export { describeMechanic } from './describe';
export type { ActivityInput, CharacterInput, DescribeOptions } from './describe';
export type * from './ir';
export type * from './play/model';
export { EMPTY_PLAY_ACTION, playActionText } from './play/model';
export { renderEn, renderEs };

/** English mechanic text of an activity (Markdown). `names` is the English `data.json` (id -> { name }), used for the
 *  display names of spells and companions the mechanic refers to by id (humanized from the id when absent). */
export function formatActivityMechanic(
    activity: ActivityInput | null | undefined,
    characterData?: CharacterInput | null,
    names?: Translations | null,
): string {
    const ir = describeMechanic(activity, characterData, { names: names ?? null });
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
    return locale === 'es' ? formatActivityMechanicEs(activity, characterData, translations) : formatActivityMechanic(activity, characterData, translations);
}

/** The play screen's model of an activity (first row and short lines), built from the IR. See `play/build.ts`. */
export function formatPlayAction(
    activity: ActivityInput | null | undefined,
    characterData: CharacterInput | null | undefined,
    locale: string,
    translations?: Translations | null,
): PlayAction {
    const es = locale === 'es';
    const t = (translations && ((translations as { dataTranslations?: Translations }).dataTranslations || translations)) || {};
    const ir = describeMechanic(activity, characterData, es ? { translations: t } : { names: translations ?? null });
    return ir ? buildPlayAction(ir, es ? PLAY_ES : PLAY_EN) : EMPTY_PLAY_ACTION;
}
