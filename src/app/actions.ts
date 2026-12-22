import type { Recipe } from '../engine/recipe';
import { decodeRecipe } from './recipeCodec';
import { characterSession } from './characterSession';
import type { CharacterId } from './characterRepository';
import { isSampleId, toSummary } from './characterRepository';
import { navigate, navigation, patchNavigation } from './navigation';
import type { View } from './navigation';
import { preferences } from './preferences';
import { isUploadedPortrait, portraits } from './portraits';
import { characterRepository, playStates } from './repositories';
import { samples } from './samples';

/** Starts an empty character in the builder. */
export function newCharacter(): void {
    characterSession.reset();
    patchNavigation({ loadedCharacterId: Date.now(), builderSource: 'dashboard', isNewCharacterCreation: true, selectedCategory: 'origin', view: 'builder' });
}

/** Loads a saved (or sample) character and opens it. */
export function openSaved(id: CharacterId, recipe: Recipe, target: View = 'play'): void {
    characterSession.loadRecipe(recipe);
    if (isSampleId(id)) samples.touch(String(id));
    else characterRepository.touchLastPlayed(id);
    patchNavigation({ loadedCharacterId: id, isNewCharacterCreation: false });
    navigate(target);
}

/** The uploaded portraits saved characters use. */
const usedPortraits = (): string[] => characterRepository.list().map(c => c.image).filter(isUploadedPortrait);

/** Saves the character being edited (a sample forks to a new id) and shows it. */
export function saveCharacter(): void {
    const { loadedCharacterId } = navigation.getState();
    if (!loadedCharacterId) return;
    const { character, recipe } = characterSession.getState();
    const id = isSampleId(loadedCharacterId) ? Date.now() : loadedCharacterId;
    if (id !== loadedCharacterId) {
        playStates.copy(loadedCharacterId, id);
        patchNavigation({ loadedCharacterId: id });
    }
    characterRepository.upsert(toSummary(character, recipe, { id }));
    portraits.prune(usedPortraits());
    navigate('play');
}

export function deleteSaved(id: CharacterId | null): void {
    if (id === null) return;
    playStates.remove(id);
    if (isSampleId(id)) samples.remove(String(id));
    else {
        const image = characterRepository.get(id)?.image;
        characterRepository.remove(id);
        if (isUploadedPortrait(image) && !usedPortraits().includes(image)) portraits.remove(image);
    }
    // Forgets the id, so a builder reached again through history saves a new character instead of reviving this one.
    if (navigation.getState().loadedCharacterId === id) patchNavigation({ loadedCharacterId: null });
}

/** Removes every stored character (debug). Samples are not stored and stay. */
export function clearSavedCharacters(): void {
    const images = usedPortraits();
    characterRepository.list().forEach(c => playStates.remove(c.id));
    characterRepository.clear();
    images.forEach(portraits.remove);
}

/** Decodes a share code into a recipe; throws on malformed input. */
export async function decodeShareCode(code: string): Promise<Recipe> {
    const recipe = await decodeRecipe(code);
    if (!recipe || !recipe.inputs || !recipe.slots) throw new Error('Invalid recipe: missing inputs or slots');
    return recipe as Recipe;
}

/** Imports a share code: into the builder as a new character, or saved to the dashboard and opened. */
export async function importRecipe(code: string, target: 'builder' | 'play'): Promise<void> {
    const recipe = await decodeShareCode(code);
    characterSession.loadRecipe(recipe);
    const id = Date.now();
    if (target === 'builder') {
        patchNavigation({ loadedCharacterId: id, isNewCharacterCreation: false });
        navigate('builder');
        return;
    }
    const { character } = characterSession.getState();
    characterRepository.upsert(toSummary(character, recipe, { id, fallbackName: 'Imported Character' }));
    patchNavigation({ loadedCharacterId: id, isNewCharacterCreation: false });
    navigate('play');
}

export async function toggleSampleCharacters(): Promise<void> {
    if (preferences.get().sampleCharactersEnabled) samples.disable();
    else await samples.enable();
}

export function loadSampleCharacters(): Promise<void> {
    return samples.enable();
}
