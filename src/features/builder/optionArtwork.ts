import { getBackgroundArtwork, getClassArtwork, getSpeciesArtwork, getSubclassArtwork } from '../../ui/artwork';

export type ArtworkKind = 'species' | 'subclass' | 'class' | 'background';

/** The parts of an option that tell what it is. */
export interface ArtworkSubject {
    id?: string;
    name?: string;
    displayName?: string;
    tags?: readonly string[];
}

/**
 * What kind of artwork an option has, from its tags and id prefix. A subclass is never a class, even when it
 * carries the `class` tag. Null for options without artwork (feats, spells, equipment...).
 */
export function artworkKindOf(option: ArtworkSubject): ArtworkKind | null {
    const id = (option.id || '').toLowerCase();
    const tags = (option.tags || []).map(tag => tag.toLowerCase());

    if (tags.includes('species') || id.startsWith('species-')) return 'species';
    if (tags.some(tag => tag.includes('subclass')) || id.includes('-subclass-') || id.includes('_subclass_')) return 'subclass';
    if (tags.includes('class') || id.startsWith('class-')) return 'class';
    if (tags.includes('background') || tags.includes('bg') || id.startsWith('bg-') || id.startsWith('background-')) return 'background';
    return null;
}

const ARTWORK_URL: Record<ArtworkKind, (key: string) => string | null> = {
    species: getSpeciesArtwork,
    subclass: getSubclassArtwork,
    class: getClassArtwork,
    background: getBackgroundArtwork,
};

/** Artwork URL of the option, looked up by id first, then by name. Null when it has none. */
export function artworkUrlOf(option: ArtworkSubject): string | null {
    const kind = artworkKindOf(option);
    if (!kind) return null;
    const lookup = ARTWORK_URL[kind];
    const id = (option.id || '').toLowerCase();
    const name = (option.name || option.displayName || '').toLowerCase();
    return lookup(id) || lookup(name);
}
