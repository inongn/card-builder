/** A step of a logical path: node id plus slot instance index (for quantity > 1 slots). */
export interface PathStep { id: string; slotIndex?: number }
export type LogicalPath = readonly PathStep[];

export interface InputEntry { path: LogicalPath; value?: unknown }
export interface SlotEntry { path: LogicalPath; propertyId: string }

/** The persisted selection state: input values and filled slots, nothing else. */
export interface Recipe {
    inputs: InputEntry[];
    slots: SlotEntry[];
}

export const emptyRecipe = (): Recipe => ({ inputs: [], slots: [] });

export const pathKey = (path: LogicalPath): string =>
    path.map(s => (s.slotIndex === undefined ? s.id : `${s.id}#${s.slotIndex}`)).join('/');

export function stepEquals(a: PathStep, b: PathStep): boolean {
    return a.id === b.id && a.slotIndex === b.slotIndex;
}

export function pathEquals(a: LogicalPath, b: LogicalPath): boolean {
    return a.length === b.length && a.every((s, i) => stepEquals(s, b[i]));
}

/** Deep structural equality of two recipes, including entry order. */
export function recipesEqual(a: Recipe, b: Recipe): boolean {
    if (a.inputs.length !== b.inputs.length || a.slots.length !== b.slots.length) return false;
    for (let i = 0; i < a.inputs.length; i++) {
        if (!pathEquals(a.inputs[i].path, b.inputs[i].path) || a.inputs[i].value !== b.inputs[i].value) return false;
    }
    for (let i = 0; i < a.slots.length; i++) {
        if (!pathEquals(a.slots[i].path, b.slots[i].path) || a.slots[i].propertyId !== b.slots[i].propertyId) return false;
    }
    return true;
}

/** Plain-JSON copy (persisted shape): steps carry `slotIndex` only when defined. */
export function cloneRecipe(r: Recipe): Recipe {
    const step = (s: PathStep): PathStep => (s.slotIndex === undefined ? { id: s.id } : { id: s.id, slotIndex: s.slotIndex });
    return {
        inputs: r.inputs.map(i => (i.value === undefined ? { path: i.path.map(step) } : { path: i.path.map(step), value: i.value })),
        slots: r.slots.map(s => ({ path: s.path.map(step), propertyId: s.propertyId })),
    };
}
