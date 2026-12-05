import { useMemo } from 'react';
import { availableResourceIds, resolveActivity } from '../../engine/sheet';
import { useLocale } from '../../i18n';

/**
 * An activity as one line of text: its localized name, the mechanic described in the active language, and the
 * resource icon term to lead with (the first resource the character can actually spend).
 */
export function useActivityLine(activity, char) {
    const { lang, localize, translations, formatMechanic } = useLocale();
    return useMemo(() => {
        const resolved = resolveActivity(activity, { character: char, localize, lang, translations });
        return {
            name: localize(activity.id, 'name', activity.name),
            text: formatMechanic(resolved, char),
            resource: availableResourceIds(activity, char)[0] ?? null,
        };
    }, [activity, char, lang, localize, translations, formatMechanic]);
}
