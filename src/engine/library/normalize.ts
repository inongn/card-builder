import type { LibNode, RawNode } from './types';

/** Generated id for an id-less child: camelCase of the name (exactly `CharacterBuilder.processChildren`). */
export function camelCase(str: unknown): string {
    if (!str) return '';
    return String(str)
        .replace(/[^a-zA-Z0-9\s-_]/g, '')
        .trim()
        .split(/[-_\s]+/)
        .map((word, index) => (index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
        .join('');
}

const asArray = (v: unknown): unknown[] | undefined => (v === undefined || v === null ? undefined : Array.isArray(v) ? v : [v]);

/** Normalizes a node (and children): id (generated when absent), name, description, array-valued `tags`/`extra`. */
export function normalizeNode(raw: RawNode, index: number): LibNode {
    const out: Record<string, unknown> = { ...raw };
    if (!out.id) out.id = out.name ? camelCase(out.name) : `child_${index}`;
    if (!out.name) out.name = out.id;
    if (!out.description) out.description = '';
    if (out.tags !== undefined && !Array.isArray(out.tags)) out.tags = asArray(out.tags);
    if (out.extra !== undefined && !Array.isArray(out.extra)) out.extra = asArray(out.extra);
    if (Array.isArray(raw.children)) out.children = raw.children.map((c, i) => normalizeNode(c, i));
    return out as unknown as LibNode;
}

export function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
    }
    return value;
}
