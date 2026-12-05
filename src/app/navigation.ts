import type { CharacterId } from './characterRepository';
import { goBackTo } from './router';
import { createStore, useStoreSelector } from './store';

export type View = 'dashboard' | 'builder' | 'play' | 'print';

/** Navigation plus the "which character am I working on" context the screens share. */
export interface NavigationState {
    view: View;
    /** View the builder was opened from (its back button returns there). */
    builderSource: View;
    selectedCategory: string | null;
    loadedCharacterId: CharacterId | null;
    isNewCharacterCreation: boolean;
}

export const initialNavigation = (): NavigationState => ({
    view: 'dashboard',
    builderSource: 'dashboard',
    selectedCategory: 'origin',
    loadedCharacterId: null,
    isNewCharacterCreation: false,
});

export const navigation = createStore<NavigationState>(initialNavigation());

/** Switches view; opening the builder remembers where it came from and starts at its first step. */
export function navigate(view: View): void {
    navigation.setState(s => ({
        ...s,
        view,
        builderSource: view === 'builder' ? s.view : s.builderSource,
        selectedCategory: view === 'builder' ? 'origin' : s.selectedCategory,
    }));
}

/** The screens' back arrows: one step back in the browser history when that entry is `view`, else navigates there. */
export const navigateBack = (view: View): void => goBackTo(view, () => navigate(view));

export function patchNavigation(patch: Partial<NavigationState>): void {
    navigation.setState(s => ({ ...s, ...patch }));
}

export const setSelectedCategory = (selectedCategory: string | null): void => patchNavigation({ selectedCategory });
export const setIsNewCharacterCreation = (isNewCharacterCreation: boolean): void => patchNavigation({ isNewCharacterCreation });

export function useNavigation<S>(selector: (s: NavigationState) => S): S {
    return useStoreSelector(navigation, selector);
}
