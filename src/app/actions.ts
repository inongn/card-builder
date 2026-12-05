import type { Character } from '../engine/build';
import type { Recipe } from '../engine/recipe';
import { decodeRecipe } from './recipeCodec';
import { characterSession } from './characterSession';
import type { CharacterId } from './characterRepository';
import { isSampleId, toSummary } from './characterRepository';
import { navigate, navigation, patchNavigation } from './navigation';
import type { View } from './navigation';
import { preferences } from './preferences';
import { characterRepository } from './repositories';
import { requireLibrary } from './runtime';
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

/** Saves the character being edited (a sample forks to a new id) and shows it. */
export function saveCharacter(): void {
    const { loadedCharacterId } = navigation.getState();
    if (!loadedCharacterId) return;
    const { character, recipe } = characterSession.getState();
    const id = isSampleId(loadedCharacterId) ? Date.now() : loadedCharacterId;
    if (id !== loadedCharacterId) patchNavigation({ loadedCharacterId: id });
    characterRepository.upsert(toSummary(character, recipe, { id }));
    navigate('play');
}

export function deleteSaved(id: CharacterId | null): void {
    if (id === null) return;
    if (isSampleId(id)) samples.remove(String(id));
    else characterRepository.remove(id);
    // Forgets the id, so a builder reached again through history saves a new character instead of reviving this one.
    if (navigation.getState().loadedCharacterId === id) patchNavigation({ loadedCharacterId: null });
}

/** Removes every stored character (debug). Samples are not stored and stay. */
export function clearSavedCharacters(): void {
    characterRepository.clear();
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

export function setUseActivitySheet(value: boolean): void {
    preferences.setUseActivitySheet(value);
}

/** Debug: shows every Activity in the library on a wizard shell. */
export function loadDebugAllActivities(): void {
    const library = requireLibrary();
    const activities: Record<string, unknown>[] = [];
    for (const [id, prop] of library.properties) {
        if (prop && prop.type === 'Activity') {
            activities.push({
                ...prop,
                id: prop.id || id,
                name: prop.name || prop.id || id,
                time: prop.time || 'free action',
                range: prop.range || 'self',
                duration: prop.duration || 'instantaneous',
                tags: prop.tags || [],
            });
        }
    }
    const debugChar = {
        ...characterSession.getState().character,
        meta: { name: 'All Activities (Debug)', class: 'Wizard', sub: 'Archmage', species: 'Elf', level: 20 },
        activities,
    } as unknown as Character;
    characterSession.showCharacter(debugChar);
    patchNavigation({ loadedCharacterId: 'debug_all_activities' });
    preferences.setUseActivitySheet(true);
    navigate('play');
}
