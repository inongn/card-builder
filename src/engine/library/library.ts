import { findInLibrary, parseQuery } from '../query';
import type { LibraryIndex, QueryAst } from '../query';
import { deepFreeze, normalizeNode } from './normalize';
import type { LibNode, Library, RawNode } from './types';

/** Builds a read-only, indexed library from the compiler's node array. */
export function createLibrary(nodes: readonly RawNode[]): Library {
    let sources: readonly RawNode[] = [];
    let list: LibNode[] = [];
    let byId = new Map<string, LibNode[]>();
    let byTag = new Map<string, string[]>();
    let index: LibraryIndex;

    const load = (input: readonly RawNode[]): void => {
        sources = input;
        list = [];
        byId = new Map();
        byTag = new Map();
        input.forEach((raw, i) => {
            if (!raw.id) return;
            const node = deepFreeze(normalizeNode(structuredClone(raw), i)); // the input array is never frozen or aliased
            list.push(node);
            const same = byId.get(node.id);
            if (same) {
                // Identity is (type, id): the same id may exist once per type.
                if (same.some(n => n.type === node.type)) throw new Error(`Duplicate library node ${node.type ?? 'untyped'}:${node.id}`);
                same.push(node);
            } else byId.set(node.id, [node]);
            for (const tag of node.tags ?? []) {
                let ids = byTag.get(tag);
                if (!ids) byTag.set(tag, (ids = []));
                if (!ids.includes(node.id)) ids.push(node.id);
            }
        });
        index = {
            allIds: () => byId.keys(),
            hasId: id => byId.has(id),
            getNode: id => byId.get(id)?.[0],
            idsByTag: tag => byTag.get(tag),
        };
    };
    load(nodes);

    return {
        get size() { return list.length; },
        get: id => byId.get(id)?.[0],
        getTyped: (type, id) => byId.get(id)?.find(n => n.type === type),
        getAll: id => byId.get(id) ?? [],
        has: id => byId.has(id),
        all: () => list,
        idsByTag: tag => byTag.get(tag) ?? [],
        find(query: string | QueryAst) {
            const ast = typeof query === 'string' ? parseQuery(query) : query;
            const out: LibNode[] = [];
            for (const id of findInLibrary(ast, index)) {
                const n = byId.get(id)?.[0];
                if (n) out.push(n);
            }
            return out;
        },
        sources: () => sources,
        replace: load,
    };
}
