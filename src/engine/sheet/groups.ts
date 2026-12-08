import { pactSlotLevel, spellSlotLevel } from '../dnd5e';

type Obj = Record<string, unknown>;

/** The action categories a sheet groups activities under, in display order. */
export const CATEGORY_ORDER = ['core', 'action', 'bonus action', 'reaction', 'free action', 'other'] as const;
export type ActivityCategory = (typeof CATEGORY_ORDER)[number];

/** `t()` key of each category heading. */
export const CATEGORY_LABEL_KEYS: Record<ActivityCategory, string> = {
    'core': 'activitySheet.coreActions',
    'action': 'activitySheet.actions',
    'bonus action': 'activitySheet.bonusActions',
    'reaction': 'activitySheet.reactions',
    'free action': 'activitySheet.specialActions',
    'other': 'activitySheet.otherActions',
};

export type GroupedActivities<A = Obj> = Record<ActivityCategory, A[]>;

/** The resource ids an activity spends (`resource` or `resources`, one id or a list). */
export function resourceIdsOf(activity: Obj): string[] {
    const raw = activity.resource || activity.resources;
    return (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(Boolean).map(String);
}

/**
 * The resource ids of an activity the character can actually spend: a spell-slot resource counts only when the
 * character has that slot level (or Pact Magic slots).
 */
export function availableResourceIds(activity: Obj, character: Obj | null | undefined): string[] {
    const resources = character?.resources as Obj[] | undefined;
    return resourceIdsOf(activity).filter(id => {
        if (spellSlotLevel(id) === 0 || !resources) return true;
        const lower = id.toLowerCase();
        const hasSpecific = resources.some(r => String(r.id || '').toLowerCase() === lower || String(r.name || '').toLowerCase() === lower);
        return hasSpecific || pactSlotLevel(character) !== null;
    });
}

/** Activities without a resource first, then by (lowercased) first resource id. */
export function sortByResource<A extends Obj>(activities: readonly A[] = []): A[] {
    const first = (a: A) => {
        const raw = a.resource || a.resources;
        const head = Array.isArray(raw) ? raw[0] : raw;
        return head ? String(head).toLowerCase() : '';
    };
    return [...activities].sort((a, b) => {
        const ra = first(a), rb = first(b);
        if (!ra && !rb) return 0;
        if (!ra) return -1;
        if (!rb) return 1;
        return ra.localeCompare(rb);
    });
}

/**
 * Activities by category, each group sorted by resource. The `time` field decides the category; with `withCore`
 * (the play screen; the printed sheets do not) activities flagged `coreAction: true` in data file under "core".
 */
export function groupActivities<A extends Obj>(activities: readonly A[] | null | undefined, withCore = false): GroupedActivities<A> {
    const groups: GroupedActivities<A> = { 'core': [], 'action': [], 'bonus action': [], 'reaction': [], 'free action': [], 'other': [] };
    for (const activity of activities ?? []) {
        if (withCore && activity.coreAction === true) { groups.core.push(activity); continue; }
        const time = (typeof activity.time === 'string' ? activity.time.toLowerCase() : '') || 'other';
        (Object.hasOwn(groups, time) ? groups[time as ActivityCategory] : groups.other).push(activity);
    }
    for (const key of CATEGORY_ORDER) groups[key] = sortByResource(groups[key]);
    return groups;
}

/** Activities in category order (then resource order within a category), as the printed sheets flow them. */
export function sortActivitiesByCategory<A extends Obj>(activities: readonly A[] = []): A[] {
    const grouped = groupActivities(activities);
    return CATEGORY_ORDER.flatMap(key => sortByResource(grouped[key]));
}

export function categoryOf(activity: Obj): ActivityCategory {
    const grouped = groupActivities([activity]);
    return CATEGORY_ORDER.find(key => grouped[key].length > 0) ?? 'other';
}

export interface StatblockGroups<S = Obj> { companions: S[]; wildshapes: S[]; summons: S[] }

/** The play screen's "allies and forms" buckets: the statblock's `group` field (`companions`, `wildshapes`; others are summons). */
export function groupStatblocks<S extends Obj>(statblocks: readonly S[] | null | undefined): StatblockGroups<S> {
    const groups: StatblockGroups<S> = { companions: [], wildshapes: [], summons: [] };
    for (const sb of statblocks ?? []) {
        if (sb.group === 'companions') groups.companions.push(sb);
        else if (sb.group === 'wildshapes') groups.wildshapes.push(sb);
        else groups.summons.push(sb);
    }
    return groups;
}

/** The play screen's order: the character's own groups first, the core actions anyone can take last. */
export const PLAY_CATEGORY_ORDER: readonly ActivityCategory[] = ['action', 'bonus action', 'reaction', 'free action', 'other', 'core'];

/** What an activity spends: its first available resource term, the uses it costs ("2 sorceryPoints" costs 2), and the
 *  character resource that tracks it (`null` when none does, as for `limited` uses or Pact Magic). */
export interface ActivityCost { term: string; cost: number; resource: Obj | null }

export function activityCost(activity: Obj, character: Obj | null | undefined): ActivityCost | null {
    const first = availableResourceIds(activity, character)[0];
    if (!first) return null;
    const m = first.trim().match(/^(\d+)\s+(\S+)$/);
    const id = (m ? m[2] : first.trim()).toLowerCase();
    const resources = (character?.resources as Obj[] | undefined) ?? [];
    const resource = resources.find(r => String(r.id || '').toLowerCase() === id || String(r.name || '').toLowerCase() === id) ?? null;
    return { term: first, cost: m ? Number(m[1]) : 1, resource };
}
