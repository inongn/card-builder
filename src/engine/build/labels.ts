import { evalOrText } from './expand';
import type { Character, TreeNode } from './types';

/**
 * Copy of the tree with display strings evaluated against the built character: `displayName` (with the
 * ` #n` suffix of multi-slot nodes), the filled option's `displayName`, `description` lines and dynamic
 * slot `target`s. The input tree is not modified.
 */
export function withDisplayLabels(tree: TreeNode, ctx: Character): TreeNode {
    const refresh = (node: TreeNode): TreeNode => {
        const vars = node.variables || {};
        const out: TreeNode = { ...node };
        if (node.name) {
            let dn = evalOrText(node.name, ctx, vars) as string;
            if (node.slotIndex !== undefined) dn = `${dn} #${node.slotIndex + 1}`;
            out.displayName = dn;
        }
        if (node.filled) out.filled = { ...node.filled, displayName: evalOrText(node.filled.name, ctx, vars) };
        if (node.description) {
            out.description = Array.isArray(node.description)
                ? node.description.map(l => evalOrText(l, ctx, vars))
                : typeof node.description === 'string' ? evalOrText(node.description, ctx, vars) : node.description;
        }
        if (node.target && typeof node.target === 'string') out.target = evalOrText(node.target, ctx, vars);
        out.children = node.children.map(refresh);
        return out;
    };
    return refresh(tree);
}
