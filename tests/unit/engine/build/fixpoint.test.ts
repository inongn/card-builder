import { describe, expect, it } from 'vitest';
import { MAX_ITER, buildCharacter } from '../../../../src/engine/build';
import { cloneRecipe, recipesEqual } from '../../../../src/engine/recipe';
import { SAMPLE_CHARACTERS } from '../../../../src/data/sampleCharacters.js';
import { db } from '../support/legacy';
import { createLibrary } from '../../../../src/engine/library';
import { codes, mini } from './helpers';

describe('fixpoint', () => {
  it('re-expands until the tree is stable: a slot count that depends on a fill converges', () => {
    // Filling `gift` grants a flag that makes `extra` appear (count 2).
    const lib = mini(
      [
        { id: 'gift', type: 'Slot', name: 'Gift', target: 'gift' },
        { id: 'extra', type: 'Slot', name: 'Extra', target: 'x', quantity: '$(attributes.more ? 2 : 1)' },
      ],
      [{ id: 'g1', type: 'Folder', tags: ['gift'], children: [{ type: 'Attribute', id: 'more', value: true }] }],
    );
    const r = buildCharacter(lib, { inputs: [], slots: [{ path: [{ id: 'gift' }], propertyId: 'g1' }] });
    expect(r.tree.children.filter((c) => c.id === 'extra')).toHaveLength(2);
    expect(r.iterations).toBeGreaterThanOrEqual(3);
    expect(r.iterations).toBeLessThanOrEqual(MAX_ITER);
    expect(codes(r)).not.toContain('no-converge');
  });

  it('reports non-convergence with a diagnostic instead of looping or throwing', () => {
    // Filling `a` sets a flag that doubles `a`, which un-fills it (the recipe path `a` no longer exists), which clears the flag...
    const lib = mini(
      [{ id: 'a', type: 'Slot', name: 'A', target: 'flip', quantity: '$(attributes.flip ? 2 : 1)' }],
      [{ id: 'f', type: 'Folder', tags: ['flip'], children: [{ type: 'Attribute', id: 'flip', value: true }] }],
    );
    const r = buildCharacter(lib, { inputs: [], slots: [{ path: [{ id: 'a' }], propertyId: 'f' }] });
    expect(r.diagnostics.find((d) => d.code === 'no-converge')?.severity).toBe('error');
  });
});

describe('pruning', () => {
  const lib = mini(
    [
      { id: 'lvl', type: 'Input', default: 1 },
      { id: 'a', type: 'Slot', name: 'A', target: 'opt' },
      { id: 'b', type: 'Slot', name: 'B', target: 'opt' },
      { id: 'c', type: 'Slot', name: 'C', target: 'other' },
    ],
    [
      { id: 'o1', type: 'Activity', name: 'O1', tags: ['opt'] },
      { id: 'late', type: 'Activity', name: 'Late', tags: ['opt'], condition: '$(meta.lvl >= 5)' },
      { id: 'o3', type: 'Activity', name: 'O3', tags: ['opt'] },
    ],
  );
  const slot = (id: string, propertyId: string) => ({ path: [{ id }], propertyId });

  it('drops selections whose condition fails, that are duplicated, or that no longer match the slot', () => {
    const r = buildCharacter(lib, { inputs: [], slots: [slot('a', 'late'), slot('b', 'o1'), slot('c', 'o1')] });
    // a: condition lvl>=5 fails; b ok; c: o1 does not match target `other`
    expect(r.recipe.slots).toEqual([slot('b', 'o1')]);
    expect(r.diagnostics.map((d) => d.code)).toContain('pruned-selection');
  });

  it('prunes a duplicate non-repeatable choice made in an earlier slot', () => {
    const r = buildCharacter(lib, { inputs: [], slots: [slot('a', 'o1'), slot('b', 'o1')] });
    expect(r.recipe.slots).toEqual([slot('a', 'o1')]);
  });

  it('keeps selections once their condition holds', () => {
    const r = buildCharacter(lib, { inputs: [{ path: [{ id: 'lvl' }], value: 5 }], slots: [slot('a', 'late')] });
    expect(r.recipe.slots).toEqual([slot('a', 'late')]);
  });
});

describe('recipe round trip', () => {
  const library = createLibrary(JSON.parse(JSON.stringify(db)));
  const samples = (SAMPLE_CHARACTERS as any[]).filter((_, i) => i % 12 === 0);
  for (const s of samples) {
    it(`${s.id}: building the pruned recipe reproduces it and the character`, () => {
      const first = buildCharacter(library, s.recipe);
      const again = buildCharacter(library, cloneRecipe(first.recipe));
      expect(recipesEqual(first.recipe, again.recipe)).toBe(true);
      expect(JSON.stringify(again.character)).toBe(JSON.stringify(first.character));
      expect(first.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    });
  }
});
