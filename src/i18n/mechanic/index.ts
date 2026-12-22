import { describeMechanic } from './describe';
import type { ActivityInput, CharacterInput } from './describe';
import type { MechanicIR, Translations } from './ir';
import { attackReach as attackReachEn, diceLabel as diceLabelEn, durationSpan as durationSpanEn, renderMechanic as renderEn, upcastText as upcastTextEn } from './render/en';
import { attackReach as attackReachEs, diceLabel as diceLabelEs, durationSpan as durationSpanEs, renderMechanic as renderEs, upcastText as upcastTextEs } from './render/es';

export { describeMechanic } from './describe';
export type { ActivityInput, CharacterInput, DescribeOptions } from './describe';
export type * from './ir';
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

/** An attack with nothing but a to-hit bonus, one damage roll and a reach: the play screen shows it as one line. */
export interface PlainAttack { bonus: string; dice: string; damageTypes: string[]; reach: string }

/** An activity's mechanic split for the play screen: the text without its duration, the duration, and a plain attack. */
export interface MechanicParts {
    /** Markdown text (name in bold, as `formatMechanic`) without the duration; `''` when `attack` stands for it. */
    text: string;
    duration: { concentration: boolean; span: string } | null;
    attack: PlainAttack | null;
    /** The upcast clause as it reads in `text` (`+1 Humanoid target`): its plain counts are not rolls. */
    upcast: string;
}

const RENDERERS = {
    en: { renderMechanic: renderEn, attackReach: attackReachEn, diceLabel: diceLabelEn, durationSpan: durationSpanEn, upcastText: upcastTextEn },
    es: { renderMechanic: renderEs, attackReach: attackReachEs, diceLabel: diceLabelEs, durationSpan: durationSpanEs, upcastText: upcastTextEs },
};

function plainAttack(ir: MechanicIR, r: (typeof RENDERERS)['en']): PlainAttack | null {
    if (ir.body.kind !== 'single' || ir.extras.length > 0 || ir.upcast || ir.ritual) return null;
    const b = ir.body.block;
    const a = b.attack;
    if (b.pattern !== 'attack' || !a || b.text || b.narrative || b.trigger || b.repeat || b.reliable) return null;
    if (a.hitOrMiss || a.miss || a.crit || !a.hit || a.hit.length !== 1) return null;
    const t = b.target;
    if (t && (t.text || t.filter || t.aoe || t.inherit || (t.count && t.count !== '1'))) return null;
    const hit = a.hit[0];
    if (hit.kind !== 'damage' || !hit.dice || hit.text || hit.timing || hit.extra || hit.duration) return null;
    return { bonus: a.bonus, dice: r.diceLabel(hit.dice), damageTypes: hit.types, reach: r.attackReach(b) };
}

/** `formatMechanic` for the play screen: see `MechanicParts`. */
export function formatMechanicParts(
    activity: ActivityInput | null | undefined,
    characterData: CharacterInput | null | undefined,
    locale: string,
    translations?: Translations | null,
): MechanicParts {
    const es = locale === 'es';
    const t = (translations && ((translations as { dataTranslations?: Translations }).dataTranslations || translations)) || {};
    const ir = describeMechanic(activity, characterData, es ? { translations: t } : { names: translations ?? null });
    if (!ir) return { text: '', duration: null, attack: null, upcast: '' };
    const r = RENDERERS[es ? 'es' : 'en'];
    const duration = ir.duration ? { concentration: ir.duration.kind === 'concentration', span: r.durationSpan(ir.duration) } : null;
    const attack = plainAttack(ir, r);
    // Rendered first: the Spanish renderer reads the activity's phrases from it.
    const text = r.renderMechanic({ ...ir, duration: null });
    return { text: attack ? '' : text, duration, attack, upcast: ir.upcast ? r.upcastText(ir.upcast) : '' };
}
