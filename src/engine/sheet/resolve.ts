import { isRestoreChargesLine, renderRestoreChargesLine } from '../../i18n/sheet';
import { term } from '../../i18n/terms';
import type { ExprContext, Scope } from '../expr';
import { conditionHolds, evaluateActivityString, evaluateActivityTree, evaluateDisplay, evaluateText } from './evaluate';
import type { ActivityTextEnv } from './evaluate';
import { applyUpcast, computeWarlockUpcastSteps } from './upcast';

type Obj = Record<string, unknown>;

/** Field localizer (`useLocale().localize`): the translated `field` of item `id`, else `fallback`. */
export type Localize = (id: string | undefined, field: string, fallback?: unknown) => unknown;

const identity: Localize = (_id, _field, fallback) => fallback;

export interface ResolveOptions {
    /** The built character; the context every expression is evaluated against. */
    character?: Obj | null;
    localize?: Localize;
    lang?: string;
}

/** A structured line a trait collects from Effects (`traits[id=...].extra`), localized by its `id` and evaluated. */
export interface TraitExtraLine { id?: string; name: string; description: string }

export interface TraitView { id?: string; name: unknown; description: unknown; extra: TraitExtraLine[] }

const isExtraLine = (v: unknown): v is Obj => typeof v === 'object' && v !== null && typeof (v as Obj).description === 'string';

/**
 * Sheet traits: localized, then evaluated against the character. Structured `extra` lines are localized by their id
 * and folded into the sentence of the trait's `<id>Extra` pattern (`extraAttackExtra`: "You can attack twice per turn,
 * and you can replace one attack with A or B."); a trait without such a pattern gets the lines appended as sentences.
 */
export function resolveTraits(traits: readonly Obj[] | undefined, opts: ResolveOptions = {}): TraitView[] {
    const localize = opts.localize ?? identity;
    const lang = opts.lang ?? 'en';
    const ctx = opts.character as ExprContext | null | undefined;
    return (traits ?? []).map(t => {
        const extra: TraitExtraLine[] = (Array.isArray(t.extra) ? t.extra : []).filter(isExtraLine).map(line => ({
            id: line.id as string | undefined,
            name: String(evaluateText(localize(line.id as string, 'name', line.name), ctx) ?? ''),
            description: String(evaluateText(localize(line.id as string, 'description', line.description), ctx) ?? ''),
        }));
        let description = evaluateText(localize(t.id as string, 'description', t.description), ctx);
        if (extra.length > 0 && typeof description === 'string') {
            const base = description;
            const layout = term<string>(lang, 'patterns', String(t.id) + 'Extra');
            if (layout) {
                const options = new Intl.ListFormat(lang, { style: 'long', type: 'disjunction' }).format(extra.map(l => l.description));
                description = layout.replace('{base}', () => base.replace(/\.\s*$/, '')).replace('{options}', () => options);
            } else description = [base, ...extra.map(l => l.description)].join(' ');
        }
        return { id: t.id as string | undefined, name: evaluateText(localize(t.id as string, 'name', t.name), ctx), description, extra };
    });
}

export interface StatblockTraitView extends Obj { name: unknown; description: unknown }

export interface StatblockView extends Obj {
    /** Localized, evaluated display name. */
    displayName: unknown;
    traits: StatblockTraitView[];
}

/** A statblock with its display name and trait lines resolved (`character` falls back to the statblock itself). */
export function resolveStatblock(statblock: Obj, opts: ResolveOptions = {}): StatblockView {
    const localize = opts.localize ?? identity;
    const lang = opts.lang ?? 'en';
    const ctx = (opts.character || statblock) as ExprContext;
    const traits = Array.isArray(statblock.traits) ? (statblock.traits as Obj[]) : [];
    return {
        ...statblock,
        displayName: evaluateText(localize(statblock.id as string, 'name', statblock.name), ctx),
        traits: traits.map(trait => {
            const tr = term<{ name?: string; description?: string }>(lang, 'statblockTraits', trait.name as string)
                || (trait.id ? { name: localize(trait.id as string, 'name', trait.name) as string, description: localize(trait.id as string, 'description', trait.description) as string } : null);
            return { ...trait, name: tr?.name || trait.name, description: evaluateText(tr?.description || trait.description, ctx) };
        }),
    };
}

/** Activity texts the mechanic describer needs that are not part of the mechanic tree. */
export interface ActivityEvaluated {
    /** `$(summary)` / `$(description)`: the localized texts the narrative payload stands for. */
    summary: string;
    description: string;
    /** First line of the description (or summary), evaluated: the body of an activity without a mechanic. */
    line: string;
    /** `$(attributes.spellcasting.save)` / `.attack`: the defaults of save and attack blocks. */
    spellSave: string;
    spellAttack: string;
}

export interface ActivityView extends Obj {
    /** The activity with its localized name/summary, upcast and evaluated `mechanic`, and rendered `extra`. */
    extra?: unknown;
    /** Localized `description` override, evaluated; `null` when the activity has none (the mechanic is described instead). */
    descriptionText: string | null;
    /** Evaluated translated mechanic texts by stable key (`<topNodeId>/<activityId>:<path>.<field>`); empty without translations. */
    mechanicTexts: Record<string, string>;
    evaluated: ActivityEvaluated;
}

export interface ResolveActivityOptions extends ResolveOptions {
    /** Slot level the spell is cast with: applies the mechanic's `upcast` for `slotLevel - baseLevel` steps. */
    slotLevel?: number;
    /** The language's composed `data.json` (id -> fields, plus `$mechanic`): its translated mechanic texts are evaluated into `mechanicTexts`. */
    translations?: Obj | null;
}

const slotLevelOf = (resource: unknown): number => {
    const id = Array.isArray(resource) ? resource[0] : resource;
    const m = typeof id === 'string' ? id.match(/^level(\d+)SpellSlot$/) : null;
    return m ? parseInt(m[1], 10) : 0;
};

// Translated texts grouped by owner prefix (`<topNodeId>/<activityId>`), built once per translations object.
const textIndex = new WeakMap<object, Map<string, string[]>>();
function textKeysOf(texts: Obj, prefix: string): string[] {
    let index = textIndex.get(texts);
    if (!index) {
        index = new Map();
        for (const key of Object.keys(texts)) {
            const owner = key.slice(0, Math.max(0, key.indexOf(':')));
            const list = index.get(owner);
            if (list) list.push(key); else index.set(owner, [key]);
        }
        textIndex.set(texts, index);
    }
    return index.get(prefix) ?? [];
}

/** Stable-key prefixes (`<topNodeId>/<activityId>`) of the text owners inside a mechanic. */
function keyPrefixes(node: unknown, out: Set<string> = new Set()): Set<string> {
    if (Array.isArray(node)) node.forEach(n => keyPrefixes(n, out));
    else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node as Obj)) {
            if (k === '$k') { if (typeof v === 'string') out.add(v.slice(0, Math.max(0, v.indexOf(':')))); } else keyPrefixes(v, out);
        }
    }
    return out;
}

/**
 * An activity ready for display: localized name/summary, the mechanic upcast (for `slotLevel`, else the character's
 * Pact Magic slot level) and evaluated, translated mechanic texts evaluated, structured `extra` lines rendered, and
 * the localized description evaluated with the activity's own scope. The mechanic describer reads this view and
 * evaluates nothing itself.
 */
export function resolveActivity(activity: Obj, opts: ResolveActivityOptions = {}): ActivityView {
    const localize = opts.localize ?? identity;
    const lang = opts.lang ?? 'en';
    const ctx = opts.character as ExprContext | null | undefined;
    const scope = (activity.variables as Scope | undefined) ?? {};
    const id = activity.id as string | undefined;
    const translations = opts.translations ?? null;
    const entry = (translations && ((id && translations[id]) || (activity.name && translations[activity.name as string]))) as Obj | null | undefined;

    const name = localize(id, 'name', activity.name);
    const summary = (entry?.summary as string | undefined) || localize(id, 'summary', activity.summary);
    const description = (entry?.description as string | undefined) || localize(id, 'description', activity.description);
    const env: ActivityTextEnv = {
        ctx, variables: scope,
        range: String(activity.range || ''), duration: String(activity.duration || ''),
        summary: String(summary || ''), description: String(description || ''),
    };
    const text = (v: unknown) => evaluateActivityString(v, env);
    const evalIfTemplate = (v: unknown): unknown => (typeof v === 'string' && v.includes('$') ? text(v) : v);

    const view: ActivityView = {
        ...activity,
        name: evalIfTemplate(name !== activity.name ? name : activity.name),
        summary: summary !== activity.summary ? summary : activity.summary,
        descriptionText: null,
        mechanicTexts: {},
        evaluated: { summary: '', description: '', line: '', spellSave: '', spellAttack: '' },
    };
    if (activity.range !== undefined) view.range = evalIfTemplate(activity.range);
    if (activity.duration !== undefined) view.duration = evalIfTemplate(activity.duration);

    const rawDescription = localize(id, 'description', null);
    if (rawDescription) view.descriptionText = (evaluateText(rawDescription, ctx, scope) as string) || null;

    // Upcast first (it adds to literal numbers), then evaluate the templates of the result.
    let mech = activity.mechanic as Obj | undefined;
    const spec = mech && !Array.isArray(mech) ? (mech.upcast as Obj | undefined) : undefined;
    if (mech && spec && opts.slotLevel !== undefined) {
        const steps = opts.slotLevel - slotLevelOf(activity.resource);
        // The explicit slot replaces the character-derived upcast: drop the spec so no label is described for it.
        const upcast: Obj = { ...(applyUpcast(mech, spec, steps) as Obj) };
        delete upcast.upcast;
        mech = upcast;
    } else if (mech && spec) {
        // Character slots: a Warlock casts with the Pact Magic slot level. The spec stays for the describer's label.
        const steps = computeWarlockUpcastSteps(activity, opts.character);
        if (steps > 0) mech = applyUpcast(mech, spec, steps) as Obj;
    }
    if (mech) {
        view.mechanic = evaluateActivityTree(mech, env);
        const texts = (translations?.$mechanic as Obj | undefined)?.texts as Obj | undefined;
        if (texts) {
            for (const prefix of keyPrefixes(mech)) {
                for (const key of textKeysOf(texts, prefix)) {
                    const t = (texts[key] as { text?: string } | undefined)?.text;
                    if (t) view.mechanicTexts[key] = text(t);
                }
            }
        }
    }
    const firstLine = String(description || summary || '').split('\n')[0].trim();
    view.evaluated = {
        summary: text('$(summary)'), description: text('$(description)'), line: text(firstLine),
        spellSave: text('$(attributes.spellcasting.save)'), spellAttack: text('$(attributes.spellcasting.attack)'),
    };

    if (activity.extra !== undefined && activity.extra !== null) {
        const resources = (opts.character?.resources as Obj[] | undefined) ?? [];
        const render = (line: unknown): unknown => {
            if (!isRestoreChargesLine(line)) return evaluateActivityTree(line, env);
            const resource = resources.find(r => r.id === line.resourceId);
            return renderRestoreChargesLine(line, String(localize(line.resourceId, 'name', resource?.name ?? line.resourceId)), lang);
        };
        view.extra = Array.isArray(activity.extra) ? activity.extra.map(render) : render(activity.extra);
    }
    return view;
}

export interface SheetView {
    traits: TraitView[];
    activities: ActivityView[];
    statblocks: StatblockView[];
}

/** Every display string of a built character resolved: traits, activities and statblocks. */
export function resolveSheet(character: Obj, opts: Omit<ResolveOptions, 'character'> = {}): SheetView {
    const o: ResolveOptions = { ...opts, character };
    return {
        traits: resolveTraits(character.traits as Obj[] | undefined, o),
        activities: ((character.activities as Obj[] | undefined) ?? []).map(a => resolveActivity(a, o)),
        statblocks: ((character.statblocks as Obj[] | undefined) ?? []).map(s => resolveStatblock(s, o)),
    };
}

/** Library option (slot choice / folder card) text evaluated against the character, for the builder. */
export function resolveOptionText(character: Obj | null | undefined, text: unknown): unknown {
    return evaluateDisplay(text, character as ExprContext | null | undefined);
}

/** Single-line plain text of a localized summary/description (`$(...)` evaluated, whitespace collapsed). */
export function resolveOptionSummary(character: Obj | null | undefined, localizedText: unknown): string {
    const text = String(localizedText ?? '');
    const evaluated = !text.includes('$') && !text.includes('local.') ? text : safeEvaluate(text, character);
    return String(evaluated).replace(/\r?\n|\r/g, ' ').trim();
}

function safeEvaluate(text: string, character: Obj | null | undefined): unknown {
    try { return evaluateDisplay(text, character as ExprContext | null | undefined); } catch { return text; }
}

/** True when `condition` holds for the character (unresolvable counts as not met). */
export function isConditionMet(character: Obj | null | undefined, condition: unknown): boolean {
    return conditionHolds(condition, character as ExprContext | null | undefined);
}

/** Prerequisite check as the builder shows it: `Boolean(evaluated)`; true when there is no character to check. */
export function isPrerequisiteMet(character: Obj | null | undefined, condition: unknown): boolean {
    return character ? Boolean(evaluateDisplay(condition, character as ExprContext)) : true;
}
