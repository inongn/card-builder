/**
 * The mechanic describer reads activities already resolved by `resolveActivity`. These wrappers resolve first
 * (templates evaluated, upcast applied, translated texts evaluated), so tests can keep authoring raw activities.
 */
import { resolveActivity } from '../../../../src/engine/sheet';
import * as m from '../../../../src/i18n/mechanic';
import type { ActivityInput, CharacterInput, DescribeOptions, Translations } from '../../../../src/i18n/mechanic';

export { renderEn, renderEs } from '../../../../src/i18n/mechanic';

type Obj = Record<string, unknown>;

const dataOf = (t?: Translations | null): Translations | null => (t ? ((t as { dataTranslations?: Translations }).dataTranslations || t) : null);

const resolve = (a: ActivityInput | null | undefined, c: CharacterInput | null | undefined, lang: string, t?: Translations | null): ActivityInput | null | undefined =>
    a ? resolveActivity(a as Obj, { character: c as Obj | null | undefined, lang, translations: dataOf(t) as Obj | null }) : a;

export function describeMechanic(a: ActivityInput | null | undefined, c?: CharacterInput | null, opts: DescribeOptions = {}) {
    return m.describeMechanic(resolve(a, c, opts.translations ? 'es' : 'en', opts.translations), c, opts);
}
export const formatActivityMechanic = (a: ActivityInput | null | undefined, c?: CharacterInput | null, names?: Translations | null) =>
    m.formatActivityMechanic(resolve(a, c, 'en'), c, names);
export const formatActivityMechanicEs = (a: ActivityInput | null | undefined, c?: CharacterInput | null, t?: Translations | null) =>
    m.formatActivityMechanicEs(resolve(a, c, 'es', t), c, t);
export const formatMechanic = (a: ActivityInput | null | undefined, c: CharacterInput | null | undefined, locale: string, t?: Translations | null) =>
    m.formatMechanic(resolve(a, c, locale, t), c, locale, t);
