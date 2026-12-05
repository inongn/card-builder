import { useMemo } from 'react';
import type { Character } from '../../engine/build';
import { availableResourceIds, resolveActivity } from '../../engine/sheet';
import { useLocale } from '../../i18n';

export interface ActivityLine {
    name: string;
    text: string;
    /** Icon term to lead the line with, or `null` when the character can spend no resource on it. */
    resource: string | null;
}

/**
 * An activity as one line of text: its localized name, the mechanic described in the active language, and the
 * resource icon term to lead with (the first resource the character can actually spend).
 */
export function useActivityLine(activity: Record<string, unknown>, char: Character | null | undefined): ActivityLine {
    const { lang, localize, translations, formatMechanic } = useLocale();
    return useMemo(() => {
        const resolved = resolveActivity(activity, { character: char ?? undefined, localize, lang, translations });
        return {
            name: localize(activity.id as string, 'name', activity.name) as string,
            text: formatMechanic(resolved, char),
            resource: availableResourceIds(activity, char)[0] ?? null,
        };
    }, [activity, char, lang, localize, translations, formatMechanic]);
}
