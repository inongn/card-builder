import type { Character, TreeNode } from '../engine/build';
import { emptyCharacter } from '../engine/build';
import type { Recipe } from '../engine/recipe';
import { emptyRecipe } from '../engine/recipe';
import { createStore, useStoreSelector } from './store';

/**
 * What the session needs from the engine behind it. Today this is the compat facade (`LegacyCharacterBuilder`),
 * which owns slot addressing (numeric tree paths and logical paths) and the legacy character / tree shapes.
 */
export interface SessionEngine {
    applyRecipe(recipe: Recipe): void;
    getRecipe(): Recipe;
    fillSlot(target: unknown, propertyId: string, rebuild?: boolean): void;
    clearSlot(target: unknown, rebuild?: boolean): void;
    updateInput(path: unknown, value: unknown): void;
    rebuild(): void;
    getCharacterData(): Character;
    getPropertyTree(): TreeNode | null;
    getSlotOptions(slot: unknown): unknown[];
}

/** An immutable snapshot: replaced on every action, never mutated. */
export interface SessionSnapshot {
    ready: boolean;
    recipe: Recipe;
    character: Character;
    tree: TreeNode | null;
    /** Increments on every publish. */
    revision: number;
}

export interface SlotFill { target: unknown; propertyId: string | null }

/** Slot address as the builder components hold it: numeric path and/or logical path. */
export function slotTarget(path: unknown, logicalPath?: unknown): unknown {
    return logicalPath ? { path, logicalPath } : path;
}

export interface CharacterSession {
    getState(): SessionSnapshot;
    subscribe(listener: () => void): () => void;
    attach(engine: SessionEngine): void;
    fillSlot(target: unknown, propertyId: string): void;
    clearSlot(target: unknown): void;
    /** Applies all fills (null propertyId clears) with a single rebuild. */
    batchFill(fills: readonly SlotFill[]): void;
    setInput(path: unknown, value: unknown): void;
    loadRecipe(recipe: Recipe): void;
    reset(): void;
    /** Rebuilds the current recipe (dev data HMR). */
    refresh(): void;
    /** Shows a character that is not derived from the recipe (debug view); the next action replaces it. */
    showCharacter(character: Character): void;
    getSlotOptions(slot: unknown): unknown[];
}

export function createCharacterSession(): CharacterSession {
    const store = createStore<SessionSnapshot>({
        ready: false,
        recipe: emptyRecipe(),
        character: emptyCharacter(),
        tree: null,
        revision: 0,
    });
    let engine: SessionEngine | null = null;

    const need = (): SessionEngine => {
        if (!engine) throw new Error('characterSession used before the engine was attached');
        return engine;
    };

    const publish = (): void => {
        const e = need();
        store.setState(prev => ({
            ready: true,
            recipe: e.getRecipe(),
            character: e.getCharacterData(),
            tree: e.getPropertyTree(),
            revision: prev.revision + 1,
        }));
    };

    return {
        getState: store.getState,
        subscribe: store.subscribe,
        attach(next) {
            engine = next;
            publish();
        },
        fillSlot(target, propertyId) {
            need().fillSlot(target, propertyId);
            publish();
        },
        clearSlot(target) {
            need().clearSlot(target);
            publish();
        },
        batchFill(fills) {
            if (fills.length === 0) return;
            const e = need();
            for (const { target, propertyId } of fills) {
                if (propertyId) e.fillSlot(target, propertyId, false);
                else e.clearSlot(target, false);
            }
            e.rebuild();
            publish();
        },
        setInput(path, value) {
            need().updateInput(path, value);
            publish();
        },
        loadRecipe(recipe) {
            need().applyRecipe(recipe);
            publish();
        },
        reset() {
            need().applyRecipe(emptyRecipe());
            publish();
        },
        refresh() {
            const e = need();
            e.applyRecipe(e.getRecipe());
            publish();
        },
        showCharacter(character) {
            store.setState(prev => ({ ...prev, character, revision: prev.revision + 1 }));
        },
        getSlotOptions: slot => need().getSlotOptions(slot),
    };
}

export const characterSession = createCharacterSession();

export function useSession<S>(selector: (s: SessionSnapshot) => S): S {
    return useStoreSelector(characterSession, selector);
}
export const useCharacter = (): Character => useSession(s => s.character);
export const usePropertyTree = (): TreeNode | null => useSession(s => s.tree);
