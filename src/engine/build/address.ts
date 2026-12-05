import type { LogicalPath, PathStep } from '../recipe';
import type { TreeNode } from './types';

/**
 * Logical-path addressing of tree nodes. A path may start with the root step (as paths collected by walking
 * the tree do) or omit it (as recipe paths do).
 */

const stepMatches = (node: TreeNode, step: PathStep): boolean => {
    const matchId = node.id === step.id || node.name === step.id;
    return step.slotIndex !== undefined ? matchId && node.slotIndex === step.slotIndex : matchId;
};

/** The recipe form of a path: without the root step. */
export function stripRoot(tree: TreeNode | null, path: LogicalPath): PathStep[] {
    return tree && path.length > 0 && (path[0].id === tree.id || path[0].id === tree.name) ? path.slice(1) : [...path];
}

/** The node a path addresses, with the path normalized to the tree's own ids; null when absent. */
export function resolveNode(tree: TreeNode | null, path: LogicalPath): { node: TreeNode; path: PathStep[] } | null {
    if (!tree || path.length === 0) return null;
    let current = tree;
    const steps: PathStep[] = [];
    for (const step of stripRoot(tree, path)) {
        const child = current.children.find(c => stepMatches(c, step));
        if (!child) return null;
        current = child;
        steps.push({ id: child.id, slotIndex: child.slotIndex });
    }
    return steps.length > 0 ? { node: current, path: steps } : null;
}

/**
 * Recipe path for a slot or input address: normalized through the tree when the node exists, else taken as
 * given (a batch may fill a slot that only appears once an earlier fill is applied).
 */
export function recipeAddress(tree: TreeNode | null, path: LogicalPath, type: 'Slot' | 'Input'): PathStep[] | null {
    const found = resolveNode(tree, path);
    if (found && found.node.type === type) return found.path;
    const stripped = stripRoot(tree, path);
    return stripped.length > 0 && type === 'Slot' ? stripped : null;
}
