import { describe, expect, it } from 'vitest';
import { artworkKindOf, artworkUrlOf } from '../../../../src/features/builder/optionArtwork';

describe('artworkKindOf', () => {
    it('reads the kind from tags, case-insensitively', () => {
        expect(artworkKindOf({ tags: ['Species'] })).toBe('species');
        expect(artworkKindOf({ tags: ['class'] })).toBe('class');
        expect(artworkKindOf({ tags: ['Background'] })).toBe('background');
        expect(artworkKindOf({ tags: ['bg'] })).toBe('background');
        expect(artworkKindOf({ tags: ['fighterSubclass'] })).toBe('subclass');
    });

    it('reads the kind from the id', () => {
        expect(artworkKindOf({ id: 'species-elf' })).toBe('species');
        expect(artworkKindOf({ id: 'class-wizard' })).toBe('class');
        expect(artworkKindOf({ id: 'bg-sage' })).toBe('background');
        expect(artworkKindOf({ id: 'background-sage' })).toBe('background');
        expect(artworkKindOf({ id: 'wizard-subclass-evoker' })).toBe('subclass');
        expect(artworkKindOf({ id: 'wizard_subclass_evoker' })).toBe('subclass');
    });

    it('never calls a subclass a class', () => {
        expect(artworkKindOf({ id: 'class-wizard-subclass-evoker', tags: ['class'] })).toBe('subclass');
    });

    it('prefers species, then subclass, then class, then background', () => {
        expect(artworkKindOf({ tags: ['species', 'class'] })).toBe('species');
        expect(artworkKindOf({ tags: ['class', 'background'] })).toBe('class');
    });

    it('has no artwork for other options', () => {
        expect(artworkKindOf({})).toBeNull();
        expect(artworkKindOf({ id: 'alert', tags: ['feat'] })).toBeNull();
    });
});

describe('artworkUrlOf', () => {
    it('looks the artwork up by id, then by name', () => {
        expect(artworkUrlOf({ id: 'species-elf' })).toBe('/species/elf.webp');
        expect(artworkUrlOf({ id: '', name: 'Elf', tags: ['species'] })).toBe('/species/elf.webp');
        expect(artworkUrlOf({ id: 'class-wizard' })).toBe('/class/wizard.webp');
        expect(artworkUrlOf({ id: 'bg-sage' })).toBe('/background/sage.webp');
    });

    it('falls back to the display name', () => {
        expect(artworkUrlOf({ displayName: 'Dwarf', tags: ['species'] })).toBe('/species/dwarf.webp');
    });

    it('is null without artwork kind or key', () => {
        expect(artworkUrlOf({ id: 'alert' })).toBeNull();
        expect(artworkUrlOf({ tags: ['species'] })).toBeNull();
    });
});
