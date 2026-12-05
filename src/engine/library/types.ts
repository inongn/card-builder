import type { QueryAst } from '../query';

/** A node as emitted by the data compiler (today: an entry of public/db.json, nested children included). */
export interface RawNode {
    id?: string;
    type?: string;
    name?: string;
    description?: unknown;
    tags?: unknown;
    children?: RawNode[];
    [key: string]: unknown;
}

/** A normalized, read-only library node. Every node has `id`, `name`, `description`; `tags` is an array when present. */
export interface LibNode {
    readonly id: string;
    readonly type?: string;
    readonly name: string;
    readonly description: unknown;
    readonly tags?: readonly string[];
    readonly children?: readonly LibNode[];
    readonly [key: string]: unknown;
}

export interface Library {
    /** Node count. */
    readonly size: number;
    /** First node with this id (library order); identity is `(type, id)`, see `getTyped`. */
    get(id: string): LibNode | undefined;
    /** Node by identity `(type, id)`. */
    getTyped(type: string | undefined, id: string): LibNode | undefined;
    /** All nodes sharing an id (different types). */
    getAll(id: string): readonly LibNode[];
    has(id: string): boolean;
    all(): readonly LibNode[];
    /** Ids carrying a tag, library order. */
    idsByTag(tag: string): readonly string[];
    /** Query (string or parsed AST) lookup, legacy `findByTags` semantics. */
    find(query: string | QueryAst): readonly LibNode[];
    /** Original un-normalized nodes, in order (for legacy views). */
    sources(): readonly RawNode[];
    /** Dev HMR: replaces the content of the library. */
    replace(nodes: readonly RawNode[]): void;
}
