import { createCharacterRepository } from './characterRepository';
import { appStorage } from './storage';

/** The app-wide repository over `localStorage`. */
export const characterRepository = createCharacterRepository(appStorage);

// Another tab changed the saved characters.
if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
        if (e.key === null || e.key === 'saved_characters') characterRepository.refresh();
    });
}
