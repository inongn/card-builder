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

/**
 * `minLevel: N` is the declarative form of the condition `$(meta.level >= N)`: the node exists only from character
 * level N. It is folded into `condition` (and removed) so every consumer sees one gating field.
 */
function foldMinLevel(out: Record<string, unknown>): void {
    const min = out.minLevel;
    if (min === undefined) return;
    delete out.minLevel;
    const gate = `meta.level >= ${Number(min)}`;
    const cond = typeof out.condition === 'string' ? /^\$\(([\s\S]*)\)$/.exec(out.condition)?.[1] : undefined;
    out.condition = cond === undefined ? `$(${gate})` : `$(${gate} && (${cond}))`;
}

const asArray = (v: unknown): unknown[] | undefined => (v === undefined || v === null ? undefined : Array.isArray(v) ? v : [v]);

/** Normalizes a node (and children): id (generated when absent), name, description, array-valued `tags`/`extra`. */
export function normalizeNode(raw: RawNode, index: number): LibNode {
    const out: Record<string, unknown> = { ...raw };
    if (!out.id) out.id = out.name ? camelCase(out.name) : `child_${index}`;
    if (!out.name) out.name = out.id;
    if (!out.description) out.description = '';
    foldMinLevel(out);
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
