import type { Recipe } from '../engine/recipe';
import { characterSession } from './characterSession';
import { createStore, useStoreSelector } from './store';

export interface ExportRequest {
    open: boolean;
    character: unknown;
    recipe: Recipe | null;
}

interface DialogsState {
    debugOpen: boolean;
    /** Debug drawer is mounted lazily on first open. */
    debugEverOpened: boolean;
    exportDialog: ExportRequest;
    importDialog: { open: boolean; target: 'builder' | 'play' };
}

export const dialogs = createStore<DialogsState>({
    debugOpen: false,
    debugEverOpened: false,
    exportDialog: { open: false, character: null, recipe: null },
    importDialog: { open: false, target: 'play' },
});

export const useDialogs = <S>(selector: (s: DialogsState) => S): S => useStoreSelector(dialogs, selector);

export const toggleDebug = (): void =>
    dialogs.setState(s => ({ ...s, debugOpen: !s.debugOpen, debugEverOpened: s.debugEverOpened || !s.debugOpen }));
export const closeDebug = (): void => dialogs.setState(s => ({ ...s, debugOpen: false }));

/** Opens the export dialog for a stored character (has `recipe`), a bare recipe, or the current character. */
export function openExport(subject?: { recipe?: Recipe; inputs?: unknown; slots?: unknown } | null): void {
    const session = characterSession.getState();
    let character: unknown = session.character;
    let recipe: Recipe = session.recipe;
    if (subject && subject.recipe) {
        character = subject;
        recipe = subject.recipe;
    } else if (subject && subject.inputs && subject.slots) {
        recipe = subject as unknown as Recipe;
    }
    dialogs.setState(s => ({ ...s, exportDialog: { open: true, character, recipe } }));
}
export const closeExport = (): void => dialogs.setState(s => ({ ...s, exportDialog: { ...s.exportDialog, open: false } }));

export const openImport = (target: 'builder' | 'play' = 'play'): void =>
    dialogs.setState(s => ({ ...s, importDialog: { open: true, target } }));
export const closeImport = (): void => dialogs.setState(s => ({ ...s, importDialog: { ...s.importDialog, open: false } }));
