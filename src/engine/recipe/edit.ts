import { cloneRecipe, pathEquals } from './index';
import type { LogicalPath, Recipe } from './index';

/** Pure recipe edits: each returns a new recipe and leaves the argument untouched. */

export function withSlotFilled(recipe: Recipe, path: LogicalPath, propertyId: string): Recipe {
    const next = cloneRecipe(recipe);
    const entry = { path: [...path], propertyId };
    const i = next.slots.findIndex(s => pathEquals(s.path, path));
    if (i >= 0) next.slots[i] = entry;
    else next.slots.push(entry);
    return next;
}

export function withSlotCleared(recipe: Recipe, path: LogicalPath): Recipe {
    const next = cloneRecipe(recipe);
    next.slots = next.slots.filter(s => !pathEquals(s.path, path));
    return next;
}

export function withInput(recipe: Recipe, path: LogicalPath, value: unknown): Recipe {
    const next = cloneRecipe(recipe);
    const entry = { path: [...path], value };
    const i = next.inputs.findIndex(s => pathEquals(s.path, path));
    if (i >= 0) next.inputs[i] = entry;
    else next.inputs.push(entry);
    return next;
}
