import type { Library } from '../library';
import { evalOrText } from './expand';
import { slotTagExpression } from './slots';
import type { Character, Obj, TreeNode } from './types';

/** What `getSlotOptions` needs to know about a slot (a tree node, or any object with the same fields). */
export interface SlotLike {
    target?: unknown;
    tags?: unknown;
    variables?: Obj;
    ignoreCondition?: unknown;
    filled?: { id: string } | null;
}

/** Ids already granted somewhere in the tree: node ids, referenced ids and filled-slot ids. */
export function activeIds(node: TreeNode | null, ids = new Set<string>()): Set<string> {
    if (!node) return ids;
    if (node.id) ids.add(node.id);
    if (node.type === 'Reference') {
        const ref = (node.reference || node.target) as string | string[] | undefined;
        if (Array.isArray(ref)) ref.forEach(i => ids.add(i));
        else if (ref) ids.add(ref);
    }
    if (node.type === 'Slot' && node.filled) ids.add(node.filled.id);
    node.children.forEach(c => activeIds(c, ids));
    return ids;
}

/**
 * The library nodes a slot may be filled with, as `{ ...node, displayName, requirementText, isRequirementMet }`
 * plus `isDisabled` / `disabledReason` when a prerequisite fails. Nodes whose condition fails and (unless
 * repeatable) nodes already active elsewhere are left out; the slot's own selection stays.
 */
export function getSlotOptions(lib: Library, character: Character, tree: TreeNode | null, slot: SlotLike): Obj[] {
    const expr = slotTagExpression(slot, character);
    if (!expr) return [];
    const existing = activeIds(tree);
    const out: Obj[] = [];
    for (const prop of lib.find(expr)) {
        if (prop.condition && !slot.ignoreCondition && !evalOrText(prop.condition, character, undefined)) continue;
        if (existing.has(prop.id) && !prop.repeatable && slot.filled?.id !== prop.id) continue;
        let isDisabled = (prop.isDisabled as boolean | undefined) || false;
        let disabledReason = (prop.disabledReason as string | undefined) || null;
        let requirementText: string | null = null;
        let isRequirementMet = true;
        if (prop.prerequisite || prop.prerequisiteCondition) {
            const raw = prop.prerequisite ? String(prop.prerequisite).trim() : null;
            requirementText = raw ? (/^(requires|prerequisite:?)/i.test(raw) ? raw : `Requires ${raw}`) : 'Prerequisites required';
            if (prop.prerequisiteCondition && !slot.ignoreCondition) {
                isRequirementMet = Boolean(evalOrText(prop.prerequisiteCondition as string, character, undefined));
                if (!isRequirementMet) { isDisabled = true; disabledReason = requirementText; }
            }
        }
        out.push({
            ...(prop as unknown as Obj),
            displayName: evalOrText(prop.name, character, undefined),
            requirementText,
            isRequirementMet,
            ...(isDisabled ? { isDisabled, disabledReason } : {}),
        });
    }
    return out;
}
