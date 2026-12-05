import { describe, expect, it } from 'vitest';
import { decodeRecipe, encodeRecipe, isRecipeStringValid } from '../../../src/app/recipeCodec';

const recipe = { inputs: [{ path: [{ id: 'name' }], value: 'Aria' }], slots: [{ path: [{ id: 'class' }], propertyId: 'wizard' }] } as never;

// Strings earlier versions accepted, for { inputs: [], slots: [] } (raw JSON, Base64, zlib / gzip, unversioned).
const LEGACY = [
  '{"inputs":[],"slots":[]}',
  '{"recipe":{"inputs":[],"slots":[]}}',
  'eyJpbnB1dHMiOltdLCJzbG90cyI6W119',
  'H4sIAAAAAAAAA6tWKlOyMtRRyswrKC0pVrKKjtVRKs7JhzBrAWD4EuMeAAAA',
  '1u5oArCCk5hEfT7DKbq12L9rBu5qNgnakiq6G3EUbLkGw',
  '1cwWHIdJ1KekVikGpfFoSGXjLrSLp',
];

describe('recipe codec', () => {
  it('round-trips the current format (surrounding whitespace is ignored)', async () => {
    const code = await encodeRecipe(recipe);
    expect(code).toMatch(/^[0-9A-Za-z]+$/);
    expect(await decodeRecipe(`  ${code}\n`)).toEqual(recipe);
    expect(await isRecipeStringValid(code)).toBe(true);
  });

  it.each(LEGACY)('rejects the pre-v2 form %s with the normal error', async code => {
    await expect(decodeRecipe(code)).rejects.toThrow('Invalid or corrupted character recipe string');
    expect(await isRecipeStringValid(code)).toBe(false);
  });

  it('rejects empty and garbage input', async () => {
    await expect(decodeRecipe('')).rejects.toThrow();
    await expect(decodeRecipe('   ')).rejects.toThrow('cannot be empty');
    await expect(decodeRecipe('not a recipe!')).rejects.toThrow('Invalid or corrupted');
  });
});
