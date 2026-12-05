import type { Character, TreeNode } from '../../engine/build';
import type { LogicalPath, PathStep } from '../../engine/recipe';
import { isConditionMet } from '../../engine/sheet';

/** The six ability scores, in sheet order. */
export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Stat = typeof ABILITIES[number];

/** An Input or Slot of the tree as the builder addresses it: the node and its logical path (root step included). */
export interface RenderableItem {
    type: 'Slot' | 'Input';
    node: TreeNode;
    logicalPath: LogicalPath;
}

/** Display grouping of renderable items for one step of the builder. */
export interface StepItem {
    type: string;
    category: string;
    step?: string;
    id?: string;
    title?: string;
    allyType?: string;
    items?: RenderableItem[];
    node?: TreeNode;
    logicalPath?: LogicalPath;
}

/** True when the node is visible and its condition (if any) holds for the character. */
export function isNodeConditionMet(node: { visible?: boolean; condition?: unknown } | null | undefined, char: Character | null | undefined): boolean {
    if (!node) return false;
    // The engine already decided visibility while building.
    if (node.visible === false) return false;
    if (node.condition && char) return isConditionMet(char, node.condition as string);
    return true;
}

/** Every visible Input and Slot below `node`, in tree order. */
export function collectRenderableNodes(node: TreeNode, char: Character | null | undefined, logicalPath: PathStep[] = []): RenderableItem[] {
    const nodes: RenderableItem[] = [];
    if (!isNodeConditionMet(node, char)) return nodes;

    const here: PathStep[] = [...logicalPath, { id: node.id || node.name, slotIndex: node.slotIndex }];
    if (node.type === 'Input' || node.type === 'Slot') nodes.push({ type: node.type, node, logicalPath: here });
    for (const child of node.children ?? []) nodes.push(...collectRenderableNodes(child, char, here));
    return nodes;
}

type Item = Partial<StepItem> & { type?: string; node?: TreeNode; id?: string; items?: RenderableItem[] };

/** Stable identity of a step item (a slot, a group of slots, a merged step...). */
export function getItemUniqueId(item: Item | null | undefined): string {
    if (!item) return '';
    if (item.type === 'Abilities') return 'abilities-stats';
    if (item.type === 'Ally') return `ally-${item.allyType}`;
    if (item.type === 'MergedCategory') return `merged-${item.step || item.id || item.category}`;
    if (item.type === 'Group') return `group-${item.id}`;
    if (item.type === 'Input') return `input-${item.node?.id || item.node?.name || ''}`;
    if (item.type === 'Slot') {
        if (item.logicalPath) return `slot-${JSON.stringify(item.logicalPath)}`;
        return `slot-${item.node?.id || item.node?.name || ''}`;
    }
    return JSON.stringify(item);
}

export function isSameSlotItem(a: Item | null | undefined, b: Item | null | undefined): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    return getItemUniqueId(a) === getItemUniqueId(b);
}
