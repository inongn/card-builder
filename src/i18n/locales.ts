/** Locale data composition shared by the app, the golden harness and tools. */
import type { Translations } from './mechanic/ir';

export interface MechanicEntry { text: string; source: string }

/** The mechanic texts of one locale (`locales/<lang>/mechanic.json`). */
export interface MechanicTable {
    /** Stable key of a free text (`<topNodeId>/<activityId>:<json path>`) -> translated template and the hash of the English source it translates. */
    texts?: Record<string, MechanicEntry>;
    /** Stable key of a block / option name or upcast label -> translated label. */
    labels?: Record<string, MechanicEntry>;
    /** Exact English phrase -> translation, for strings the renderer has no template key for. */
    phrases?: Record<string, string>;
}

/** The translation table the describer/renderers consume: per-id entries plus `$mechanic`. */
export function composeTranslations(data: Record<string, unknown>, mechanic: MechanicTable | null | undefined): Translations {
    return mechanic ? { ...data, $mechanic: mechanic } : { ...data };
}
