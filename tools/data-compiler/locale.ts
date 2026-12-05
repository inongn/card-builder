import type { LoadedFile } from './types.js';

/** One translatable entry: the fields a locale `data.json` may override for a node id. */
export type LocaleEntry = { name?: string; summary?: string; description?: string };

export interface EnglishLocale {
    /** `data.json`: node id -> { name, summary, description } as authored in YAML. */
    data: Record<string, LocaleEntry>;
    /** Free texts / labels found in activity mechanics (the keys `locales/<lang>/mechanic.json` translates). */
    mechanic: { texts: Record<string, string>; labels: Record<string, string> };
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

const trimmed = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function inspectPayload(payload: Raw, texts: Set<string>, labels: Set<string>): void {
    if (!payload || typeof payload !== 'object') return;
    for (const v of [payload.text, payload.location, payload.end && typeof payload.end === 'object' ? payload.end.text : null]) {
        const s = trimmed(v);
        if (s) texts.add(s);
    }
    if (Array.isArray(payload.options)) {
        for (const opt of payload.options) {
            const t = trimmed(opt.text);
            if (t) texts.add(t);
            const l = trimmed(opt.label);
            if (l) labels.add(l);
            const n = trimmed(opt.name);
            if (n) labels.add(n);
        }
    }
    if (payload.payloads) {
        const list = Array.isArray(payload.payloads) ? payload.payloads : [payload.payloads];
        for (const nested of list) inspectPayload(nested, texts, labels);
    }
}

function inspectMechanic(mechanic: Raw, texts: Set<string>, labels: Set<string>): void {
    if (!mechanic || typeof mechanic !== 'object') return;
    const mt = trimmed(mechanic.text);
    if (mt) texts.add(mt);
    const blocks: Raw[] = Array.isArray(mechanic.blocks) ? mechanic.blocks : [mechanic];
    for (const block of blocks) {
        if (!block || typeof block !== 'object') continue;
        const name = trimmed(block.name);
        if (name) labels.add(name);
        for (const v of [block.text, block.trigger?.text, block.target?.text]) {
            const s = trimmed(v);
            if (s) texts.add(s);
        }
        const label = block.upcast?.display?.label;
        if (label) labels.add(label.trim());
        for (const c of [block.payloads, block.hit, block.miss, block.crit, block.hitOrMiss, block.failure, block.success, block.failureOrSuccess]) {
            if (!c) continue;
            for (const p of Array.isArray(c) ? c : [c]) inspectPayload(p, texts, labels);
        }
    }
    const label = mechanic.upcast?.display?.label;
    if (label) labels.add(label.trim());
}

function scanActivityMechanics(node: Raw, texts: Set<string>, labels: Set<string>): void {
    if (!node || typeof node !== 'object') return;
    if (node.mechanic) inspectMechanic(node.mechanic, texts, labels);
    if (node.type === 'Effect' && node.target && String(node.target).includes('mechanic') && node.value) {
        for (const item of Array.isArray(node.value) ? node.value : [node.value]) {
            if (item && typeof item === 'object') {
                if (item.pattern) inspectMechanic(item, texts, labels);
                else if (item.type) inspectPayload(item, texts, labels);
            }
        }
    }
    for (const k of Object.keys(node)) {
        if (Array.isArray(node[k])) node[k].forEach((child: Raw) => scanActivityMechanics(child, texts, labels));
        else if (typeof node[k] === 'object') scanActivityMechanics(node[k], texts, labels);
    }
}

const sortedMap = (set: Set<string>): Record<string, string> => Object.fromEntries([...set].sort().map(t => [t, t]));

/** Derives the English locale (the translation keys) from the loaded YAML. Replaces scripts/extractLocaleData.js. */
export function extractEnglishLocale(files: readonly LoadedFile[]): EnglishLocale {
    const all: Record<string, LocaleEntry> = {};
    const texts = new Set<string>();
    const labels = new Set<string>();
    for (const f of files) {
        if (!f.node) continue;
        extractTranslatable(f.node, all);
        scanActivityMechanics(f.node, texts, labels);
    }
    const data = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)));
    return { data, mechanic: { texts: sortedMap(texts), labels: sortedMap(labels) } };
}

/** Serialized English `data.json` (what the app fetches for `en`). */
export function serializeEnglishData(locale: EnglishLocale): string {
    return JSON.stringify(locale.data);
}
