import { applyUpcast } from '../../i18n/mechanic/describe';
import { isRestoreChargesLine, renderRestoreChargesLine } from '../../i18n/sheet';
import { term } from '../../i18n/terms';
import type { ExprContext, Scope } from '../expr';
import { conditionHolds, evaluateDisplay, evaluateText } from './evaluate';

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

export interface TraitView { id?: string; name: unknown; description: unknown }

/** Sheet traits: localized, then evaluated against the character. */
export function resolveTraits(traits: readonly Obj[] | undefined, opts: ResolveOptions = {}): TraitView[] {
    const localize = opts.localize ?? identity;
    const ctx = opts.character as ExprContext | null | undefined;
    return (traits ?? []).map(t => ({
        id: t.id as string | undefined,
        name: evaluateText(localize(t.id as string, 'name', t.name), ctx),
        description: evaluateText(localize(t.id as string, 'description', t.description), ctx),
    }));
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

export interface ActivityView extends Obj {
    /** The activity with its localized name/summary, upcast mechanic and rendered `extra`. */
    extra?: unknown;
    /** Localized `description` override, evaluated; `null` when the activity has none (the mechanic is described instead). */
    descriptionText: string | null;
}

export interface ResolveActivityOptions extends ResolveOptions {
    /** Slot level the spell is cast with: applies the mechanic's `upcast` for `slotLevel - baseLevel` steps. */
    slotLevel?: number;
}

const slotLevelOf = (resource: unknown): number => {
    const id = Array.isArray(resource) ? resource[0] : resource;
    const m = typeof id === 'string' ? id.match(/^level(\d+)SpellSlot$/) : null;
    return m ? parseInt(m[1], 10) : 0;
};

/**
 * An activity ready for display: localized name/summary, upcast applied (when a `slotLevel` is given), structured
 * `extra` lines rendered, and the localized description evaluated with the activity's own scope.
 */
export function resolveActivity(activity: Obj, opts: ResolveActivityOptions = {}): ActivityView {
    const localize = opts.localize ?? identity;
    const lang = opts.lang ?? 'en';
    const ctx = opts.character as ExprContext | null | undefined;
    const scope = (activity.variables as Scope | undefined) ?? {};
    const id = activity.id as string | undefined;

    const name = localize(id, 'name', activity.name);
    const summary = localize(id, 'summary', activity.summary);
    const view: ActivityView = {
        ...activity,
        name: name !== activity.name ? name : activity.name,
        summary: summary !== activity.summary ? summary : activity.summary,
        descriptionText: null,
    };

    const rawDescription = localize(id, 'description', null);
    if (rawDescription) view.descriptionText = (evaluateText(rawDescription, ctx, scope) as string) || null;

    const mech = activity.mechanic as Obj | undefined;
    const spec = mech && !Array.isArray(mech) ? (mech.upcast as Obj | undefined) : undefined;
    if (opts.slotLevel !== undefined && spec) {
        const steps = opts.slotLevel - slotLevelOf(activity.resource);
        // The explicit slot replaces the character-derived upcast: drop the spec so the describer does not apply it again.
        const upcast: Obj = { ...(applyUpcast(mech as Obj, spec, steps) as Obj) };
        delete upcast.upcast;
        view.mechanic = upcast;
    }

    if (activity.extra !== undefined && activity.extra !== null) {
        const resources = (opts.character?.resources as Obj[] | undefined) ?? [];
        const render = (line: unknown): unknown => {
            if (!isRestoreChargesLine(line)) return line;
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
