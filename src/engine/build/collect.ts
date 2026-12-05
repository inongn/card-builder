import type { Obj, Scope, TreeNode } from './types';

export interface AncestryEntry {
    id: string;
    type?: string;
    tags: unknown[];
    filledTags: unknown[];
}

/** A tree node together with what it inherits from its ancestors (legacy `collectAllProperties` entry). */
export interface Prop {
    node: TreeNode;
    priority: number;
    /** Variables merged down the tree. */
    variables: Scope;
    ignoreCondition: boolean;
    /** Condition templates that must all hold (ancestors first). Empty when `ignoreCondition`. */
    conds: string[];
    ancestry: AncestryEntry[];
}

const TYPELESS_SKIPPED = new Set(['Folder', 'Slot', 'Reference']);
const toList = (t: unknown): unknown[] => (Array.isArray(t) ? [...t] : t ? [t] : []);

/** Collects every applicable node of the tree, in tree order, with merged conditions kept as a list. */
export function collectProps(root: TreeNode): Prop[] {
    const out: Prop[] = [];
    const visit = (node: TreeNode, priority: number, variables: Scope, ignore: boolean, inherited: string[], ancestry: AncestryEntry[]): void => {
        const prio = (node.priority as number | undefined) !== undefined ? (node.priority as number) : priority;
        const vars = node.variables ? { ...variables, ...node.variables } : variables;
        const ign = !!node.ignoreCondition || ignore;
        const here: AncestryEntry[] = [
            ...ancestry,
            { id: node.id, type: node.type, tags: toList(node.tags), filledTags: toList(node.filled?.tags) },
        ];
        let conds: string[];
        if (ign) conds = [];
        else if (node.condition) conds = [...inherited, node.condition as string];
        else conds = inherited;

        if (node.type && !TYPELESS_SKIPPED.has(node.type)) {
            out.push({ node, priority: prio, variables: vars, ignoreCondition: ign, conds, ancestry: here });
        }
        for (const child of node.children) visit(child, prio, vars, ign, conds, here);
    };
    visit(root, 0, {}, false, [], []);
    return out;
}

/** Legacy merged-condition text (`$(a && b)`), used only to reproduce legacy output fields. */
export function mergedConditionText(conds: readonly string[]): string | null {
    if (conds.length === 0) return null;
    return conds.reduce((acc, c, i) => (i === 0 ? c : `$(${acc} && ${c})`));
}

export type { Obj };
