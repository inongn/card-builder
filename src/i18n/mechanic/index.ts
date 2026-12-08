import { describeMechanic } from './describe';
import type { ActivityInput, CharacterInput } from './describe';
import type { MechanicIR, Payload, Translations } from './ir';
import * as En from './render/en';
import * as Es from './render/es';
import { shortAbility, shortenMechanic } from './short';

const renderEn = En.renderMechanic;
const renderEs = Es.renderMechanic;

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

/**
 * An attack or save reduced to what the play screen shows at a glance: the roll or the DC, one damage roll, its
 * reach, range or target in short units, and any other effect as one short sentence.
 */
export interface MechanicHead {
    /** Attack bonus (`+5`); null for a save. */
    bonus: string | null;
    /** Save: the ability abbreviated as the print sheet does (`WIS`, `SAB`) and the DC. */
    save: { ability: string; dc: string } | null;
    /** The damage roll (`1d8+3`); null when there is none (a save that only imposes a condition). */
    dice: string | null;
    damageTypes: string[];
    /** Reach or range (`5 ft`, `150 ft`, `Touch`), or the target when it is more than one plain creature. */
    target: string;
    /** The other effects of a hit or a failed save, and a save's success outcome (Markdown); `''` when none. */
    rider: string;
}

/** An activity's mechanic split for the play screen. */
export interface MechanicParts {
    /** Markdown text (name in bold, as `formatMechanic`) without the duration or the upcast; `''` when `head` stands for it. */
    text: string;
    duration: { concentration: boolean; span: string } | null;
    head: MechanicHead | null;
    /** The upcast clause (Markdown, with its label), and whether it holds a roll (extra dice) or only counts and sizes. */
    upcast: { text: string; rollable: boolean } | null;
}

const RENDERERS = { en: En, es: Es };
type Renderer = typeof En | typeof Es;

const simpleDamage = (p: Payload | undefined): p is Extract<Payload, { kind: 'damage' }> =>
    !!p && p.kind === 'damage' && !!p.dice && !p.text && !p.timing && !p.extra;

function mechanicHead(ir: MechanicIR, r: Renderer, lang: string): MechanicHead | null {
    if (ir.body.kind !== 'single' || ir.extras.length > 0 || ir.ritual) return null;
    const b = ir.body.block;
    if (b.text || b.narrative || b.trigger || b.repeat || b.reliable) return null;
    const t = b.target;
    if (t && (t.text || t.inherit)) return null;
    const short = (s: string) => shortenMechanic(s, lang);
    // "each creature in a 15-ft Emanation centered on you": the area alone says who is in it.
    // Reach, range or area, as short as the row allows: "5-ft Emanation" (centred on you goes without saying),
    // "20-ft-radius Sphere within 150 ft", "5 ft or 20/60 ft" for a thrown weapon.
    const area = (s: string) => (lang === 'es'
        ? short(s).replace(/^cada criatura en (una?|el|la) /, '').replace(/,? centrad[oa] en ti$/, '').replace(/ centrad[oa] en un punto a /, ' a ')
            .replace(/ \(arrojadiza, alcance ([^)]+)\)/, ' o $1')
        : short(s).replace(/^each creature in an? /, '').replace(/,? centered on you$/, '').replace(/ centered on a point within /, ' within ')
            .replace(/ \(thrown, range ([^)]+)\)/, ' or $1'));

    if (b.pattern === 'attack' && b.attack) {
        const a = b.attack;
        if (a.crit || !a.hit || (t && (t.filter || t.aoe || (t.count && t.count !== '1')))) return null;
        const hit = a.hit[0];
        if (!simpleDamage(hit)) return null;
        return {
            bonus: a.bonus, save: null, dice: r.diceLabel(hit.dice!), damageTypes: hit.types,
            target: area(r.headTarget(b)), rider: short(r.headRider(a.hit.slice(1), b)),
        };
    }
    if (b.pattern === 'save' && b.save) {
        const s = b.save;
        if (s.failureOrSuccess || !s.failure) return null;
        // The first damage roll leads; a save whose damage is not first (or not a plain roll) keeps its text.
        const first = s.failure.findIndex(p => p.kind === 'damage');
        if (first > 0 || (first === 0 && !simpleDamage(s.failure[0]))) return null;
        const hit = first === 0 ? s.failure[0] as Extract<Payload, { kind: 'damage' }> : undefined;
        return {
            bonus: null,
            save: { ability: shortAbility(r.abilityLabel(s.ability), lang), dc: s.dc },
            dice: hit ? r.diceLabel(hit.dice!) : null,
            damageTypes: hit ? hit.types : [],
            target: area(r.headTarget(b)),
            rider: short(r.headRider(hit ? s.failure.slice(1) : s.failure, b)),
        };
    }
    return null;
}

/** `formatMechanic` for the play screen: see `MechanicParts`. */
export function formatMechanicParts(
    activity: ActivityInput | null | undefined,
    characterData: CharacterInput | null | undefined,
    locale: string,
    translations?: Translations | null,
): MechanicParts {
    const es = locale === 'es';
    const lang = es ? 'es' : 'en';
    const t = (translations && ((translations as { dataTranslations?: Translations }).dataTranslations || translations)) || {};
    const ir = describeMechanic(activity, characterData, es ? { translations: t } : { names: translations ?? null });
    if (!ir) return { text: '', duration: null, head: null, upcast: null };
    const r = RENDERERS[lang];
    // Rendering first: the Spanish renderer reads the activity's phrases from it.
    const text = r.renderMechanic({ ...ir, duration: null, upcast: null });
    const duration = ir.duration ? { concentration: ir.duration.kind === 'concentration', span: r.durationSpan(ir.duration) } : null;
    const head = mechanicHead(ir, r, lang);
    const u = ir.upcast;
    const upcast = u ? { text: r.upcastText(u), rollable: u.kind === 'parts' && u.parts.every(p => p.kind === 'damage' || p.kind === 'healing') } : null;
    return { text: head ? '' : text, duration, head, upcast };
}
