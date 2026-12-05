import { useMemo } from 'react';
import type { Character } from '../../engine/build';
import { resolveIdentity, resolveInfoRows, resolveResources, resolveSaves, resolveSkills, resolveStats, resolveTraits } from '../../engine/sheet';
import type { IdentityView, InfoRow, ProficiencyRow, ResourceView, StatView, TraitView } from '../../engine/sheet';
import { useLocale } from '../../i18n';

/** Everything a character sheet shows, derived from the built character in the active language. */
export interface SheetViewData {
    identity: IdentityView;
    stats: StatView[];
    skills: ProficiencyRow[];
    saves: ProficiencyRow[];
    resources: ResourceView[];
    info: InfoRow[];
    traits: TraitView[];
}

/**
 * Everything a character sheet shows, derived once from the built character in the active language: identity,
 * ability scores, skills, saves, resources, traits and passive info. The full sheet and every print layout read this
 * instead of deriving their own.
 */
export function useSheetView(char: Character, options?: { classFallback?: string }): SheetViewData;
export function useSheetView(char: Character | null | undefined, options?: { classFallback?: string }): SheetViewData | null;
export function useSheetView(char: Character | null | undefined, { classFallback = '' }: { classFallback?: string } = {}): SheetViewData | null {
    const { localize, lang } = useLocale();
    return useMemo(() => {
        if (!char) return null;
        const locale = { localize, lang };
        return {
            identity: resolveIdentity(char, locale, classFallback),
            stats: resolveStats(char, locale),
            skills: resolveSkills(char, locale),
            saves: resolveSaves(char, locale),
            resources: resolveResources(char, locale),
            info: resolveInfoRows(char, locale),
            traits: resolveTraits(char.traits, { character: char, localize, lang }),
        };
    }, [char, localize, lang, classFallback]);
}
