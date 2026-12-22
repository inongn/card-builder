import { createCharacterRepository } from './characterRepository';
import { PLAY_STATES_KEY, createPlayStateStore } from './playStates';
import { appStorage } from './storage';

/** The app-wide repository over `localStorage`. */
export const characterRepository = createCharacterRepository(appStorage);

/** The app-wide play states over `localStorage`. */
export const playStates = createPlayStateStore(appStorage);
playStates.adoptLegacy(characterRepository.list());

// Another tab changed the saved characters or their play state.
if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
        if (e.key === null || e.key === 'saved_characters') characterRepository.refresh();
        if (e.key === null || e.key === PLAY_STATES_KEY) playStates.refresh();
    });
}
