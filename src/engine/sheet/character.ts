import { spellSlotLevel } from '../dnd5e';
import { formatClassWithSubclass, localizeInfoboxValue, localizeSenseOrMovement, localizeSubclass } from '../../i18n/infobox';
import { term } from '../../i18n/terms';
import type { Localize } from './resolve';

type Obj = Record<string, unknown>;

export interface SheetLocale {
    localize: Localize;
    lang: string;
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

// ── Identity ─────────────────────────────────────────────────────────────────

export interface IdentityView {
    name: string;
    level: number | string;
    /** Localized class, or the fallback when the character has none. */
    className: string;
    subclassName: string;
    species: string;
    background: string;
    /** "Banneret Fighter" / "Guerrero (Abanderado)" */
    classWithSubclass: string;
}

/** Localized `meta` of a character: name, class (with subclass), species and background. `classFallback` stands in for a missing class. */
export function resolveIdentity(char: Obj, { localize, lang }: SheetLocale, classFallback = ''): IdentityView {
    const meta = (char.meta ?? {}) as Obj;
    const named = (value: unknown): string => {
        const raw = text(value);
        return (raw && (localize(raw.toLowerCase(), 'name', raw) as string)) || raw;
    };
    const className = named(meta.class) || classFallback;
    const subclassName = localizeSubclass(meta.sub as string | undefined, meta.subId as string | undefined, localize);
    return {
        name: text(meta.name),
        level: (meta.level as number | undefined) ?? '',
        className,
        subclassName,
        species: named(meta.species),
        background: named(meta.background),
        classWithSubclass: formatClassWithSubclass(className, subclassName, lang),
    };
}

// ── Passive info (senses, speeds, resistances, ...) ─────────────────────────

export const INFO_KEYS = ['senses', 'movement', 'resistances', 'advantages', 'immunities', 'tools'] as const;
export type InfoKey = (typeof INFO_KEYS)[number];

export interface InfoRow { key: InfoKey; items: string[] }

/** The non-empty passive info rows of a character, in sheet order, with every value localized. */
export function resolveInfoRows(char: Obj, { localize, lang }: SheetLocale): InfoRow[] {
    const attributes = (char.attributes ?? {}) as Obj;
    const rows: InfoRow[] = [];
    for (const key of INFO_KEYS) {
        const data = attributes[key];
        let items: string[] = [];
        if (Array.isArray(data)) {
            items = data.map(item => localizeInfoboxValue(item, key, localize, lang) as string);
        } else if (data && typeof data === 'object') {
            items = Object.entries(data as Obj)
                .filter(([k, v]) => v && !(key === 'movement' && k === 'walk'))
                .map(([k, v]) => localizeSenseOrMovement(k, v, key, localize, lang));
        }
        if (items.length > 0) rows.push({ key, items });
    }
    return rows;
}

// ── Resources ────────────────────────────────────────────────────────────────

/** Resources with more uses than this wrap their dots onto several rows. */
export const RESOURCE_WRAP_THRESHOLD = 10;

export interface ResourceView {
    /** `id || name`: the key the icon table, the localizer and the play-state use. */
    key: string;
    name: string;
    quantity: number;
    /** Recovery label: "LR", "SR", "SR: 1". */
    recovery: string;
    /** " (d8+2)" for Hit Dice, else `''`. */
    hitDieSuffix: string;
}

/** "LR" unless the resource recovers on a short rest (`sr`): "SR" or "SR: n". */
export function resourceRecovery(res: Obj | undefined, lang: string): string {
    const lr = term(lang, 'recovery', 'LR', 'LR') as string;
    const sr = term(lang, 'recovery', 'SR', 'SR') as string;
    const v = res?.sr;
    if (v === undefined || v === null || v === 0 || v === '0' || v === false) return lr;
    const s = String(v).trim();
    return s.toLowerCase() === 'all' ? sr : `${sr}: ${s}`;
}

/** Resources in sheet order: the others by how many dots a row holds (descending), then Spell Slots by level. */
export function sortResources(resources: readonly Obj[] = []): Obj[] {
    const slots: Obj[] = [];
    const others: Obj[] = [];
    for (const res of resources) (spellSlotLevel(res.id) > 0 ? slots : others).push(res);
    const quantity = (r: Obj) => Number(r.quantity) || 0;
    const rowSize = (r: Obj) => {
        const q = quantity(r);
        return q <= RESOURCE_WRAP_THRESHOLD ? q : Math.ceil(q / Math.ceil(q / RESOURCE_WRAP_THRESHOLD));
    };
    const level = (r: Obj) => spellSlotLevel(r.id);
    slots.sort((a, b) => level(a) - level(b));
    others.sort((a, b) => {
        if (rowSize(b) !== rowSize(a)) return rowSize(b) - rowSize(a);
        if (quantity(b) !== quantity(a)) return quantity(b) - quantity(a);
        return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return [...others, ...slots];
}

/** The ` (d8+3)` suffix of the resource flagged `hitDie: true` in data (the character's Hit Dice). */
function hitDieSuffix(char: Obj, res: Obj): string {
    const attributes = (char.attributes ?? {}) as Obj;
    if (res.hitDie !== true || !attributes.hitDie) return '';
    const rawDie = String(attributes.hitDie);
    const die = rawDie.startsWith('d') ? rawDie : `d${rawDie}`;
    const conMod = ((char.stats as Obj | undefined)?.con as Obj | undefined)?.mod as number | undefined;
    const mod = conMod !== undefined ? (conMod >= 0 ? `+${conMod}` : `${conMod}`) : '';
    return ` (${die}${mod})`;
}

export function resolveResources(char: Obj, { localize, lang }: SheetLocale): ResourceView[] {
    return sortResources((char.resources as Obj[] | undefined) ?? []).map(res => {
        const key = String(res.id || res.name);
        return {
            key,
            name: localize(key, 'name', res.name || res.id) as string,
            quantity: Number(res.quantity) || 0,
            recovery: resourceRecovery(res, lang),
            hitDieSuffix: hitDieSuffix(char, res),
        };
    });
}

/** Dots per row of a resource's use tracker. */
export function resourceDotsPerRow(quantity: number): number {
    const rows = quantity > RESOURCE_WRAP_THRESHOLD ? Math.ceil(quantity / RESOURCE_WRAP_THRESHOLD) : 1;
    return Math.max(1, Math.ceil(quantity / rows));
}

// ── Ability scores ───────────────────────────────────────────────────────────

export interface StatView { key: string; abbr: string; mod: number; score: number }

export function resolveStats(char: Obj, { localize }: SheetLocale): StatView[] {
    return Object.entries((char.stats ?? {}) as Record<string, Obj>).map(([key, value]) => ({
        key,
        abbr: localize(key.toLowerCase(), 'name', value.name || key.toUpperCase()) as string,
        mod: value.mod as number,
        score: value.score as number,
    }));
}

// ── Skills and saving throws ────────────────────────────────────────────────

export interface ProficiencyRow {
    key: string;
    name: string;
    /** Ability of a skill, as the data spells it (`''` for saving throws). */
    stat: string;
    /** Localized ability abbreviation of a skill (`''` for saving throws). */
    statAbbr: string;
    /** mdui icon name for the proficiency level. */
    icon: string;
    bonus: number;
    adv?: boolean;
    dis?: boolean;
    min?: number;
    /** The row's own roll options. */
    rollOptions: { adv: unknown; dis: unknown; min: unknown };
}

/** Marker icon of a proficiency level: none, proficient, expertise, half. */
export function proficiencyIcon(level: unknown, kind: 'skill' | 'save'): string {
    if (level === 2) return kind === 'skill' ? 'add_circle' : 'adjust';
    if (level === 1) return 'circle';
    if (level === 0.5) return kind === 'skill' ? 'contrast' : 'circle_circle';
    return 'radio_button_unchecked';
}

export function resolveSkills(char: Obj, { localize }: SheetLocale): ProficiencyRow[] {
    return Object.entries((char.skills ?? {}) as Record<string, Obj>).map(([key, skill]) => ({
        key,
        name: localize(key, 'name', skill.name) as string,
        stat: String(skill.stat ?? ''),
        statAbbr: localize((skill.stat as string | undefined)?.toLowerCase(), 'name', (skill.stat as string | undefined)?.toUpperCase()) as string,
        icon: proficiencyIcon(skill.proficiency, 'skill'),
        bonus: skill.bonus as number,
        adv: skill.adv as boolean | undefined,
        dis: skill.dis as boolean | undefined,
        min: skill.min as number | undefined,
        rollOptions: { adv: skill.adv, dis: skill.dis, min: skill.min },
    }));
}

export function resolveSaves(char: Obj, { localize }: SheetLocale): ProficiencyRow[] {
    return Object.entries((char.saves ?? {}) as Record<string, Obj>).map(([key, save]) => {
        const raw = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
        return {
            key,
            name: localize(key.toLowerCase(), 'name', raw) as string,
            stat: '',
            statAbbr: '',
            icon: proficiencyIcon(save.proficiency, 'save'),
            bonus: save.bonus as number,
            adv: save.adv as boolean | undefined,
            dis: save.dis as boolean | undefined,
            min: save.min as number | undefined,
            rollOptions: { adv: save.adv, dis: save.dis, min: save.min },
        };
    });
}

/** Passive Perception: 10 + the Perception bonus, +5 with Advantage, -5 with Disadvantage. `null` without the skill. */
export function passivePerception(char: Obj): number | null {
    const skill = ((char.skills ?? {}) as Record<string, Obj>).perception;
    if (!skill || typeof skill.bonus !== 'number') return null;
    const adv = !!skill.adv && !skill.dis;
    const dis = !!skill.dis && !skill.adv;
    return 10 + skill.bonus + (adv ? 5 : 0) - (dis ? 5 : 0);
}
