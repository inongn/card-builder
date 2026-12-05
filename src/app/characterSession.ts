import { buildCharacter, emptyCharacter, getSlotOptions, recipeAddress, withDisplayLabels } from '../engine/build';
import type { Character, TreeNode } from '../engine/build';
import type { Library } from '../engine/library';
import type { LogicalPath, Recipe } from '../engine/recipe';
import { cloneRecipe, emptyRecipe } from '../engine/recipe';
import { withInput, withSlotCleared, withSlotFilled } from '../engine/recipe/edit';
import { createStore, useStoreSelector } from './store';

/** An immutable snapshot: replaced on every action, never mutated. */
export interface SessionSnapshot {
    ready: boolean;
    recipe: Recipe;
    character: Character;
    /** The resolved tree with display labels evaluated. */
    tree: TreeNode | null;
    /** Increments on every publish. */
    revision: number;
}

/** A slot fill; a null `propertyId` clears the slot. Paths are logical paths, with or without the root step. */
export interface SlotFill { path: LogicalPath; propertyId: string | null }

export interface CharacterSession {
    getState(): SessionSnapshot;
    subscribe(listener: () => void): () => void;
    /** Gives the session its library and builds the empty character. */
    attach(library: Library): void;
    fillSlot(path: LogicalPath, propertyId: string): void;
    clearSlot(path: LogicalPath): void;
    /** Applies all fills (null propertyId clears) with a single rebuild. */
    batchFill(fills: readonly SlotFill[]): void;
    setInput(path: LogicalPath, value: unknown): void;
    loadRecipe(recipe: Recipe): void;
    reset(): void;
    /** Rebuilds the current recipe (dev data HMR). */
    refresh(): void;
    /** Shows a character that is not derived from the recipe (debug view); the next action replaces it. */
    showCharacter(character: Character): void;
    /** Options a slot of the current tree may be filled with. */
    getSlotOptions(slot: unknown): Array<Record<string, unknown>>;
}

export function createCharacterSession(): CharacterSession {
    const store = createStore<SessionSnapshot>({
        ready: false,
        recipe: emptyRecipe(),
        character: emptyCharacter(),
        tree: null,
        revision: 0,
    });
    let library: Library | null = null;

    const need = (): Library => {
        if (!library) throw new Error('characterSession used before the engine was attached');
        return library;
    };

    /** Builds `recipe` and publishes the result (the pruned recipe replaces the requested one). */
    const rebuild = (recipe: Recipe): void => {
        const result = buildCharacter(need(), recipe);
        store.setState(prev => ({
            ready: true,
            recipe: result.recipe,
            character: result.character,
            tree: withDisplayLabels(result.tree, result.character),
            revision: prev.revision + 1,
        }));
    };

    const current = (): Recipe => {
        need();
        return store.getState().recipe;
    };

    /** Applies one fill to a recipe; addresses resolve against the tree of the current snapshot. */
    const applyFill = (recipe: Recipe, { path, propertyId }: SlotFill): Recipe => {
        const address = recipeAddress(store.getState().tree, path, 'Slot');
        if (!address) return recipe;
        if (!propertyId) return withSlotCleared(recipe, address);
        return need().get(propertyId) ? withSlotFilled(recipe, address, propertyId) : recipe;
    };

    return {
        getState: store.getState,
        subscribe: store.subscribe,
        attach(next) {
            library = next;
            rebuild(emptyRecipe());
        },
        fillSlot(path, propertyId) {
            rebuild(applyFill(current(), { path, propertyId }));
        },
        clearSlot(path) {
            rebuild(applyFill(current(), { path, propertyId: null }));
        },
        batchFill(fills) {
            if (fills.length === 0) return;
            rebuild(fills.reduce(applyFill, current()));
        },
        setInput(path, value) {
            const recipe = current();
            const address = recipeAddress(store.getState().tree, path, 'Input');
            rebuild(address ? withInput(recipe, address, value) : recipe);
        },
        loadRecipe(recipe) {
            need();
            rebuild(cloneRecipe(recipe));
        },
        reset() {
            need();
            rebuild(emptyRecipe());
        },
        refresh() {
            rebuild(current());
        },
        showCharacter(character) {
            store.setState(prev => ({ ...prev, character, revision: prev.revision + 1 }));
        },
        getSlotOptions(slot) {
            const { character, tree } = store.getState();
            return getSlotOptions(need(), character, tree, slot as Parameters<typeof getSlotOptions>[3]);
        },
    };
}

export const characterSession = createCharacterSession();

export function useSession<S>(selector: (s: SessionSnapshot) => S): S {
    return useStoreSelector(characterSession, selector);
}
export const useCharacter = (): Character => useSession(s => s.character);
export const usePropertyTree = (): TreeNode | null => useSession(s => s.tree);
