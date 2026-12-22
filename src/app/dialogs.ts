import type { Character } from '../engine/build';
import type { Recipe } from '../engine/recipe';
import { characterSession } from './characterSession';
import { createStore, useStoreSelector } from './store';

export interface ExportRequest {
    open: boolean;
    character: Character | null;
    recipe: Recipe | null;
}

interface DialogsState {
    debugOpen: boolean;
    /** Debug drawer is mounted lazily on first open. */
    debugEverOpened: boolean;
    exportDialog: ExportRequest;
    importDialog: { open: boolean; target: 'builder' | 'play' };
    syncOpen: boolean;
}

export const dialogs = createStore<DialogsState>({
    debugOpen: false,
    debugEverOpened: false,
    exportDialog: { open: false, character: null, recipe: null },
    importDialog: { open: false, target: 'play' },
    syncOpen: false,
});

export const useDialogs = <S>(selector: (s: DialogsState) => S): S => useStoreSelector(dialogs, selector);

export const toggleDebug = (): void =>
    dialogs.setState(s => ({ ...s, debugOpen: !s.debugOpen, debugEverOpened: s.debugEverOpened || !s.debugOpen }));
export const closeDebug = (): void => dialogs.setState(s => ({ ...s, debugOpen: false }));

/** Opens the export dialog for the character being worked on. */
export function openExport(): void {
    const { character, recipe } = characterSession.getState();
    dialogs.setState(s => ({ ...s, exportDialog: { open: true, character, recipe } }));
}
export const closeExport = (): void => dialogs.setState(s => ({ ...s, exportDialog: { ...s.exportDialog, open: false } }));

export const openImport = (target: 'builder' | 'play' = 'play'): void =>
    dialogs.setState(s => ({ ...s, importDialog: { open: true, target } }));
export const closeImport = (): void => dialogs.setState(s => ({ ...s, importDialog: { ...s.importDialog, open: false } }));

export const openSync = (): void => dialogs.setState(s => ({ ...s, syncOpen: true }));
export const closeSync = (): void => dialogs.setState(s => ({ ...s, syncOpen: false }));
