import { characterSession } from './characterSession';
import { isSampleId } from './characterRepository';
import { navigation } from './navigation';
import { createDraftStorage, createRouter, isView, setActiveRouter } from './router';
import type { DraftStorage, RouterEnv, SavedTarget } from './router';
import { characterRepository } from './repositories';
import { samples } from './samples';
import { createSafeStorage } from './storage';
import type { KeyValueStorage } from './storage';

/** History entries the router makes carry `{ entry, previous }`; other state on the entry is left alone. */
function browserEnv(): RouterEnv {
    const stateWith = (entry: number) => ({ ...(history.state as object | null), entry });
    return {
        hash: () => location.hash,
        entry() {
            const entry = (history.state as { entry?: unknown } | null)?.entry;
            return typeof entry === 'number' ? entry : null;
        },
        previousView() {
            const previous = (history.state as { previous?: unknown } | null)?.previous;
            return typeof previous === 'string' && isView(previous) ? previous : null;
        },
        push: (hash, entry, previous) => history.pushState({ entry, previous }, '', hash),
        replace: (hash, entry) => history.replaceState(stateWith(entry), '', hash ?? undefined),
        back: () => history.back(),
        subscribe(listener) {
            window.addEventListener('popstate', listener);
            window.addEventListener('hashchange', listener);
            return () => {
                window.removeEventListener('popstate', listener);
                window.removeEventListener('hashchange', listener);
            };
        },
    };
}

function sessionStorageOrNull(): KeyValueStorage | null {
    try {
        return typeof sessionStorage === 'undefined' ? null : sessionStorage;
    } catch {
        return null;
    }
}

/** Stored characters first, then the shipped samples (loaded on demand). */
async function findCharacter(id: string): Promise<SavedTarget | undefined> {
    const stored = characterRepository.list().find(c => String(c.id) === id);
    if (stored) return { id: stored.id, recipe: stored.recipe };
    if (!isSampleId(id)) return undefined;
    const sample = await samples.find(id);
    return sample ? { id: sample.id, recipe: sample.recipe } : undefined;
}

/** While the builder is open its unsaved draft is mirrored into sessionStorage; leaving the builder drops it. */
function keepDraft(drafts: DraftStorage): void {
    const sync = () => {
        const { view, builderSource, isNewCharacterCreation, loadedCharacterId } = navigation.getState();
        if (view === 'builder') drafts.write({ recipe: characterSession.getState().recipe, builderSource, isNewCharacterCreation, loadedCharacterId });
        else drafts.clear();
    };
    navigation.subscribe(sync);
    characterSession.subscribe(sync);
    sync();
}

/** Shows the route in the URL (needs the engine attached) and keeps the URL and navigation store in step from then on. */
export async function startRouting(): Promise<void> {
    const drafts = createDraftStorage(createSafeStorage(sessionStorageOrNull()));
    const router = createRouter({
        nav: navigation,
        env: browserEnv(),
        find: findCharacter,
        loadRecipe: recipe => characterSession.loadRecipe(recipe),
        drafts,
    });
    setActiveRouter(router);
    await router.start();
    keepDraft(drafts);
}
