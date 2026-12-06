import type { Library } from '../engine/library';

type Obj = Record<string, unknown>;

/**
 * Id-keyed view of the library for the UI (option lookups, the property explorer, the debug side sheet): the source
 * nodes with `name` and `description` defaulted at the top level; children are left as authored.
 */
export class PropertyIndex {
    private props?: Map<string, Obj>;
    /** Listing for the debug side sheet; always empty since the data is precompiled. */
    readonly rawStore = new Map<string, string>();
    constructor(readonly library: Library) {}

    /** Dev HMR: replaces (or adds) the given compiled nodes and rebuilds the underlying library. */
    replaceNodes(changed: readonly Obj[]): void {
        if (changed.length === 0) return;
        const next = [...this.library.sources()] as Obj[];
        for (const node of changed) {
            const i = next.findIndex(n => n.id === node.id && n.type === node.type);
            if (i >= 0) next[i] = node;
            else next.push(node);
        }
        this.library.replace(next as never);
        this.props = undefined;
    }

    getProperty(id: string): Obj | null {
        return this.properties.get(id) ?? null;
    }

    get properties(): Map<string, Obj> {
        if (!this.props) {
            this.props = new Map();
            for (const raw of this.library.sources()) {
                if (!raw.id) continue;
                const node: Obj = { ...raw };
                if (!node.name) node.name = raw.id;
                if (!node.description) node.description = '';
                this.props.set(raw.id, node);
            }
        }
        return this.props;
    }
}
