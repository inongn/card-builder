import { categoryOf, sortActivitiesByCategory } from '../../engine/sheet';

export type Activity = Record<string, unknown>;

/** Whether resources and traits still sit in the first column of the compact activity layout. */
export interface Col1Placement { resources: boolean; traits: boolean }

/**
 * Where the activities of a print layout currently stand. Packing is iterative: each render shows `slots`, the
 * rendered slots are measured, and `packStep` moves overflowing activities on until everything fits.
 */
export interface PackState {
    /** Activities per column/page slot, in print order; `null` before the first pass. */
    slots: Activity[][] | null;
    /** Activities pushed out of the last slot, waiting for a new slot. */
    deferred: Activity[];
    /** Ultra-compact only: 'ideal' (regular actions in col 2, the rest in col 3) falls back to 'generic' spillover. */
    stage: 'ideal' | 'generic';
    placement: Col1Placement;
}

export const initialPackState: PackState = {
    slots: null,
    deferred: [],
    stage: 'ideal',
    placement: { resources: true, traits: true },
};

/** What the DOM showed for the current state, all measured in unscaled page pixels. */
export interface Probe {
    /** The first column's content is taller than the column (compact activity layout). */
    col1Overflows: boolean;
    /** Ultra-compact 'ideal' stage: whether column 2 / column 3 overflow; null while a slot is not mounted. */
    ideal: { col2Over: boolean; col3Over: boolean } | null;
    /** The last slot: its item count, the first item sticking out of it, and the category group of that item. */
    slot: { itemCount: number; overflowIdx: number; group: { start: number; end: number } | null } | null;
}

export interface PackFlags {
    /** Compact landscape layout (column 1 may shed resources and traits). */
    compactActivityLayout: boolean;
    ultraCompact: boolean;
}

const REGULAR = ['core', 'action'];

/** Moves the deferred activities into a new slot of their own. */
function openDeferredSlot(state: PackState): PackState {
    if (state.deferred.length === 0 || !state.slots) return state;
    return { ...state, slots: [...state.slots, sortActivitiesByCategory(state.deferred)], deferred: [] };
}

/** One packing pass: the next state for what was measured, or `state` itself once nothing changes any more. */
export function packStep(state: PackState, activities: readonly Activity[], probe: Probe, flags: PackFlags): PackState {
    const { slots, deferred, stage, placement } = state;

    // Column 1 sheds traits first, then resources, until it fits
    if (flags.compactActivityLayout && probe.col1Overflows) {
        if (placement.traits) return { ...state, placement: { resources: true, traits: false } };
        if (placement.resources) return { ...state, placement: { resources: false, traits: false } };
    }

    const all = sortActivitiesByCategory(activities);
    if (all.length === 0) return state;

    if (flags.ultraCompact && stage === 'ideal') {
        const regular = all.filter(a => REGULAR.includes(categoryOf(a)));
        const others = all.filter(a => !REGULAR.includes(categoryOf(a)));
        if (others.length === 0) return { ...state, stage: 'generic' };
        if (slots === null) return { ...state, slots: [regular, others], deferred: [] };
        if (!probe.ideal) return state;
        const { col2Over, col3Over } = probe.ideal;
        if (!col2Over && !col3Over) return state; // the ideal layout fits
        if (!col2Over && col3Over && slots.length === 2 && slots[1].length > 0) {
            // Move the next category of "other" actions into column 2
            const next = slots[1];
            const firstKey = categoryOf(next[0]);
            return {
                ...state,
                slots: [[...slots[0], ...next.filter(a => categoryOf(a) === firstKey)], next.filter(a => categoryOf(a) !== firstKey)],
            };
        }
        // Column 2 overflowed: fall back to the normal spillover
        return { ...state, stage: 'generic', slots: null, deferred: [] };
    }

    // Initialization pass: everything in slot 0
    if (slots === null) return { ...state, slots: [all], deferred: [] };

    const slot = probe.slot;
    if (!slot) return state;
    if (slot.itemCount === 0 || slot.overflowIdx === -1) return openDeferredSlot(state);

    // Overflow: defer what does not fit
    const last = slots.length - 1;
    const current = slots[last];
    const { overflowIdx, group } = slot;
    let toDefer: Activity[];
    let toKeep: Activity[];
    if (group && group.start > 0) {
        // The category did not start at the top: defer only it, and let later categories try the gap
        toDefer = current.slice(group.start, group.end + 1);
        toKeep = [...current.slice(0, group.start), ...current.slice(group.end + 1)];
    } else {
        // The slot is full: split at the overflow
        const at = Math.max(1, overflowIdx);
        toDefer = current.slice(at);
        toKeep = current.slice(0, at);
    }

    // Cannot shrink the slot any more: force completion
    if (toKeep.length === current.length) return openDeferredSlot(state);

    const next = [...slots];
    next[last] = toKeep;
    return { ...state, slots: next, deferred: [...deferred, ...toDefer] };
}
