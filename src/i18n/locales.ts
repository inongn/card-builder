/** Locale data composition shared by the app, the golden harness and tools. */
import type { Translations } from './mechanic/ir';

/** The mechanic texts of one locale (`locales/<lang>/mechanic.json`). */
export interface MechanicTable {
    /** Free text (template key or evaluated text) -> translated template. */
    texts?: Record<string, string>;
    /** Block / option labels -> translated label. */
    labels?: Record<string, string>;
    /** Exact English phrase -> translation, for strings the renderer has no template key for. */
    phrases?: Record<string, string>;
}

/** The translation table the describer/renderers consume: per-id entries plus `$mechanic`. */
export function composeTranslations(data: Record<string, unknown>, mechanic: MechanicTable | null | undefined): Translations {
    return mechanic ? { ...data, $mechanic: mechanic } : { ...data };
}
