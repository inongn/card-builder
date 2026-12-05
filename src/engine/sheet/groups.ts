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

/** Activities the play screen files under "core actions" (the printed sheets do not). */
export const PLAY_CORE_IDS: readonly string[] = ['dash', 'disengage', 'hide', 'dodge', 'help', 'ready', 'study', 'search', 'influence'];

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
        const lower = id.toLowerCase();
        if (!lower.includes('spellslot')) return true;
        if (!resources) return true;
        const hasSpecific = resources.some(r => String(r.id || '').toLowerCase() === lower || String(r.name || '').toLowerCase() === lower);
        return hasSpecific || resources.some(r => r.id === 'pactMagicSpellSlot');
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

/** Activities by category (`coreIds` file under "core"; otherwise the `time` field decides), each group sorted by resource. */
export function groupActivities<A extends Obj>(activities: readonly A[] | null | undefined, coreIds: readonly string[] = []): GroupedActivities<A> {
    const groups: GroupedActivities<A> = { 'core': [], 'action': [], 'bonus action': [], 'reaction': [], 'free action': [], 'other': [] };
    for (const activity of activities ?? []) {
        if (coreIds.includes(String(activity.id || '').toLowerCase())) { groups.core.push(activity); continue; }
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

/** The play screen's "allies and forms" buckets. */
export function groupStatblocks<S extends Obj>(statblocks: readonly S[] | null | undefined): StatblockGroups<S> {
    const groups: StatblockGroups<S> = { companions: [], wildshapes: [], summons: [] };
    for (const sb of statblocks ?? []) {
        const tags = ((sb.tags as unknown[] | undefined) ?? []).map(t => String(t).toLowerCase());
        const has = (tag: string) => tags.includes(tag.toLowerCase());
        if (has('primalcompanion') || has('steed') || has('familiar')) groups.companions.push(sb);
        else if (has('titanFormTemplate') || has('wildShapeTemplate') || has('lunarWildShape')) groups.wildshapes.push(sb);
        else groups.summons.push(sb);
    }
    return groups;
}
