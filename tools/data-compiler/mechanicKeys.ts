/**
 * Stable keys for the free text of activity mechanics (schema v2, Tier 2).
 *
 * A key is `<topNodeId>/<activityId>:<json path>` (always prefixed with the id of the file's top-level node, so it
 * never changes when another file adds an activity with the same id), e.g.
 * `druid/multiattack:mechanic.payloads[0].text`. Paths are relative to the activity (or, for an Effect that injects a
 * mechanic, `<topNodeId>/<effectId>:value[0].text`); a payload that is not wrapped in a list has no index.
 *
 * `stampMechanicKeys` writes the key of every text-owning object into its `$k` property (the owner's own path, without
 * the field), so the key travels with the object through effects, upcast cloning and merging; the describer reads the
 * key of a field as `${owner.$k}.${field}`. `$k` exists only in the compiled data, never in the YAML.
 */
import { createHash } from 'node:crypto';
import type { LoadedFile } from './types.js';

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);

/** Owner fields holding translatable English text. Names and labels go to `labels`, the rest to `texts`. */
export const TEXT_FIELDS = ['text', 'location'] as const;
export const LABEL_FIELDS = ['name', 'label'] as const;
const FIELDS: readonly string[] = [...TEXT_FIELDS, ...LABEL_FIELDS];

export interface MechanicSite {
    key: string;
    kind: 'text' | 'label';
    /** The authored English value (untrimmed). */
    raw: string;
    file: string;
}

/** Fingerprint of an English source text, stored next to its translation so an edited text shows as stale. */
export const sourceHash = (raw: string): string => createHash('sha1').update(raw.trim()).digest('hex').slice(0, 8);

const seg = (path: string, k: string | number): string => (typeof k === 'number' ? `${path}[${k}]` : `${path}.${k}`);

function walk(root: unknown, path: string, visit: (o: Raw, p: string) => void): void {
    if (Array.isArray(root)) { root.forEach((x, i) => walk(x, seg(path, i), visit)); return; }
    if (!isObj(root)) return;
    visit(root, path);
    for (const [k, v] of Object.entries(root)) {
        if (k === '$k' || k === 'spellFilter' || v === null || typeof v !== 'object') continue;
        walk(v, seg(path, k), visit);
    }
}

const hasOwnText = (o: Raw): boolean => FIELDS.some(f => typeof o[f] === 'string') || typeof o.trigger === 'string';

/** Finds the mechanic roots of a top-level node: objects with a `mechanic` map (activities, statblock entries) and Effects that inject mechanic content. */
function mechanicRoots(node: Raw, topId: string, fn: (prefix: string, rootPath: string, value: unknown) => void): void {
    const find = (v: unknown, inherited: string): void => {
        if (Array.isArray(v)) { v.forEach(x => find(x, inherited)); return; }
        if (!isObj(v)) return;
        const id = typeof v.id === 'string' ? v.id : inherited;
        if (v.type === 'Effect' && typeof v.target === 'string' && v.target.includes('mechanic') && v.value !== undefined) {
            fn(`${topId}/${id}`, 'value', v.value);
        }
        if (isObj(v.mechanic)) fn(`${topId}/${id}`, 'mechanic', v.mechanic);
        for (const [k, c] of Object.entries(v)) if (k !== 'mechanic') find(c, id);
    };
    find(node, topId);
}

/** Every keyed text/label of a loaded file set. */
export function collectMechanicSites(files: readonly LoadedFile[]): MechanicSite[] {
    const out: MechanicSite[] = [];
    for (const f of files) {
        if (!f.node) continue;
        mechanicRoots(f.node, String(f.node.id), (prefix, rootPath, value) => {
            walk(value, rootPath, (o, p) => {
                for (const field of FIELDS) {
                    const v = o[field];
                    if (typeof v === 'string' && v.trim()) {
                        out.push({ key: `${prefix}:${p}.${field}`, kind: (LABEL_FIELDS as readonly string[]).includes(field) ? 'label' : 'text', raw: v, file: f.file });
                    }
                }
                if (typeof o.trigger === 'string' && o.trigger.trim()) out.push({ key: `${prefix}:${p}.trigger`, kind: 'text', raw: o.trigger, file: f.file });
            });
        });
    }
    return out;
}

/** Writes `$k` (on emitted db nodes) (the owner's key, `<prefix>:<path>`) onto every text-owning object. Idempotent. */
export function stampMechanicKeys(nodes: readonly Raw[]): void {
    for (const node of nodes) {
        mechanicRoots(node, String(node.id), (prefix, rootPath, value) => {
            walk(value, rootPath, (o, p) => { if (hasOwnText(o)) o.$k = `${prefix}:${p}`; });
        });
    }
}
