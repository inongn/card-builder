import { collectMechanicSites, type MechanicSite } from './mechanicKeys.js';
import type { LoadedFile } from './types.js';

/** One translatable entry: the fields a locale `data.json` may override for a node id. */
export type LocaleEntry = { name?: string; summary?: string; description?: string };

export interface EnglishLocale {
    /** `data.json`: node id -> { name, summary, description } as authored in YAML. */
    data: Record<string, LocaleEntry>;
    /** Every keyed free text / label of the activity mechanics (what `locales/<lang>/mechanic.json` translates). */
    mechanic: { sites: MechanicSite[] };
}

// The YAML is untyped data; the walkers below probe it structurally.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

function extractTranslatable(node: Raw, result: Record<string, LocaleEntry>): void {
    if (!node || typeof node !== 'object') return;
    const id = node.id;
    const isActivity = node.type === 'Activity';
    if (id) {
        const entry: LocaleEntry = {};
        if (node.name && node.name !== id) entry.name = node.name;
        if (node.summary) entry.summary = node.summary;
        if (!isActivity && node.description) {
            entry.description = typeof node.description === 'string' ? node.description.trim() : node.description;
        }
        if (Object.keys(entry).length > 0) result[id] = entry;
    }
    if (Array.isArray(node.children)) node.children.forEach((c: Raw) => extractTranslatable(c, result));
    for (const sec of ['actions', 'bonusActions', 'reactions']) {
        if (Array.isArray(node[sec])) {
            for (const item of node[sec]) if (item && typeof item === 'object') extractTranslatable(item, result);
        }
    }
}

/** Derives the English locale (the translation keys) from the loaded YAML. Replaces scripts/extractLocaleData.js. */
export function extractEnglishLocale(files: readonly LoadedFile[]): EnglishLocale {
    const all: Record<string, LocaleEntry> = {};
    for (const f of files) {
        if (!f.node) continue;
        extractTranslatable(f.node, all);
    }
    const data = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)));
    return { data, mechanic: { sites: collectMechanicSites(files) } };
}

/** Serialized English `data.json` (what the app fetches for `en`). */
export function serializeEnglishData(locale: EnglishLocale): string {
    return JSON.stringify(locale.data);
}
