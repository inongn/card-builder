import type { Recipe } from '../recipe';

export type Obj = Record<string, unknown>;
export type Scope = Record<string, unknown>;

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
    severity: DiagnosticSeverity;
    /** Stable machine-readable code, e.g. `cycle`, `unresolved`, `no-converge`. */
    code: string;
    message: string;
    nodeId?: string;
    field?: string;
    /** Character path or dependency chain the diagnostic is about. */
    path?: string;
}

/** Collects diagnostics, de-duplicated by (code, nodeId, field, message). */
export class DiagnosticSink {
    readonly list: Diagnostic[] = [];
    private readonly seen = new Set<string>();
    add(d: Diagnostic): void {
        const key = `${d.code}|${d.nodeId ?? ''}|${d.field ?? ''}|${d.message}`;
        if (this.seen.has(key)) return;
        this.seen.add(key);
        this.list.push(d);
    }
}

/** A node of the resolved tree: library fields plus derived data. Legacy-compatible shape. */
export interface TreeNode extends Obj {
    id: string;
    type?: string;
    name: string;
    displayName?: string;
    children: TreeNode[];
    variables: Scope;
    slotIndex?: number;
    filled?: FilledInfo | null;
    value?: unknown;
    visible?: boolean;
    expanded?: boolean;
}

export interface FilledInfo {
    id: string;
    name: string;
    displayName: unknown;
    type?: string;
    tags?: readonly string[];
}

export type ResolvedTree = TreeNode;

/** The built character. Legacy `characterData` shape. */
export interface Character extends Obj {
    meta: Obj;
    stats: Obj;
    attributes: Obj;
    skills: Obj;
    saves: Obj;
    resources: Obj[];
    features: unknown[];
    activities: Obj[];
    statblocks: Obj[];
    traits: Obj[];
    forms: Obj;
    transformations: Obj;
}

export interface BuildResult {
    tree: ResolvedTree;
    character: Character;
    /** The recipe after pruning invalid selections, ordered as legacy `getRecipe()`. */
    recipe: Recipe;
    diagnostics: Diagnostic[];
    iterations: number;
}
