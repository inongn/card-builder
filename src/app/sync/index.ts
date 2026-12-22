import { clearSavedCharacters } from '../actions';
import { characterSession } from '../characterSession';
import { navigation } from '../navigation';
import { isUploadedPortrait, portraits } from '../portraits';
import { characterRepository, playStates } from '../repositories';
import { appStorage } from '../storage';
import { useStoreSelector } from '../store';
import { FIREBASE_CONFIG } from './config';
import { createSyncEngine } from './syncEngine';
import type { SyncView } from './syncEngine';

/** Saves and deletions are sent almost at once; hit points wait until the player stops changing them. */
const CHARACTER_DELAY_MS = 500;
const PLAY_DELAY_MS = 3000;

const inBuilder = () => navigation.getState().view === 'builder';

/** The recipe on screen, so that a newer version from another device can replace it. */
let shownRecipe: unknown;
const openRecipe = () => {
    const id = navigation.getState().loadedCharacterId;
    return id === null ? undefined : characterRepository.get(id)?.recipe;
};

export const syncEngine = createSyncEngine({
    storage: appStorage,
    local: {
        characters: characterRepository,
        plays: playStates,
        portraits: {
            get: portraits.get,
            put(ref, dataUrl) {
                const stored = portraits.put(ref, dataUrl);
                // The screens read the picture while rendering
                if (stored) {
                    characterRepository.refresh();
                    if (characterSession.getState().character.meta?.image === ref) characterSession.refresh();
                }
                return stored;
            },
        },
        onRemoved({ image }) {
            if (isUploadedPortrait(image) && !characterRepository.list().some(c => c.image === image)) portraits.remove(image);
        },
    },
    paused: inBuilder,
    // The Firebase chunk is only fetched on devices with a player code.
    openRemote: async code => {
        const { createFirestoreRemote, openDatabase } = await import('./firestoreRemote');
        return createFirestoreRemote(openDatabase(FIREBASE_CONFIG), code);
    },
});

/** Syncs on start, on returning to the app or to a connection, after leaving the builder, and after changes. */
export function startSync(): void {
    const sync = () => void syncEngine.sync();
    characterRepository.subscribe(() => {
        const recipe = openRecipe();
        const { view } = navigation.getState();
        if (recipe && shownRecipe && recipe !== shownRecipe && (view === 'play' || view === 'print')) {
            const { recipe: current } = characterSession.getState();
            if (JSON.stringify(current) !== JSON.stringify(recipe)) characterSession.loadRecipe(recipe);
        }
        shownRecipe = recipe;
        syncEngine.schedule(CHARACTER_DELAY_MS);
    });
    playStates.subscribe(() => syncEngine.schedule(PLAY_DELAY_MS));
    let wasInBuilder = inBuilder();
    navigation.subscribe(() => {
        shownRecipe = openRecipe();
        const now = inBuilder();
        if (wasInBuilder && !now) sync();
        wasInBuilder = now;
    });
    window.addEventListener('online', sync);
    // Leaving the app sends what is still waiting; coming back looks for changes made elsewhere.
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' || syncEngine.hasPending()) sync();
    });
    sync();
}

/** Forgets the code and removes the player's characters from this device. They stay on the server. */
export function disconnectSync(): void {
    syncEngine.disconnect();
    clearSavedCharacters();
}

export const useSync = <S>(selector: (v: SyncView) => S): S => useStoreSelector(syncEngine.store, selector);
