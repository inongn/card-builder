/* eslint-disable @typescript-eslint/no-explicit-any -- options are data-driven library nodes with open shapes */
import type { Character } from '../../engine/build';
import type { LogicalPath } from '../../engine/recipe';
import { isNodeConditionMet } from './nodes';
import type { RenderableItem } from './nodes';

type Opt = Record<string, any>;
export type SlotItem = RenderableItem;
export type GetSlotOptions = (slot: any) => Opt[];

/** A slot fill or clear (null `propertyId`), addressed by logical path. */
export interface SlotFillRequest { logicalPath: LogicalPath; propertyId: string | null }

/** Does the option satisfy the slot's tag expression (`a OR b`, `NOT`, parentheses, commas)? */
export function matchesSlotTagExpression(opt: Opt | null | undefined, slotNode: Opt | null | undefined): boolean {
    if (!opt || !slotNode) return false;
    const tagSource = slotNode.target || slotNode.tags;
    if (!tagSource) return true;

    const optTags = new Set<string>((opt.tags || []).map((t: unknown) => String(t).toLowerCase()));
    if (opt.id) optTags.add(String(opt.id).toLowerCase());

    const expr = (Array.isArray(tagSource) ? tagSource.join(' OR ') : String(tagSource))
        .replace(/\(/g, ' ( ')
        .replace(/\)/g, ' ) ')
        .replace(/,/g, ' OR ')
        .trim();

    const tokens = expr.split(/\s+/).filter(Boolean);
    let pos = 0;

    const parseOr = (): boolean => {
        let val = parseAnd();
        while (pos < tokens.length && tokens[pos].toUpperCase() === 'OR') {
            pos++;
            const right = parseAnd();
            val = val || right;
        }
        return val;
    };

    const parseAnd = (): boolean => {
        let val = parseNot();
        while (pos < tokens.length) {
            const tok = tokens[pos].toUpperCase();
            if (tok === 'OR' || tok === ')') break;
            if (tok === 'AND') pos++;
            const right = parseNot();
            val = val && right;
        }
        return val;
    };

    const parseNot = (): boolean => {
        if (pos < tokens.length && tokens[pos].toUpperCase() === 'NOT') {
            pos++;
            return !parseNot();
        }
        return parseAtom();
    };

    const parseAtom = (): boolean => {
        if (pos >= tokens.length) return false;
        const tok = tokens[pos];
        if (tok === '(') {
            pos++;
            const val = parseOr();
            if (pos < tokens.length && tokens[pos] === ')') pos++;
            return val;
        }
        pos++;
        return optTags.has(tok.toLowerCase());
    };

    return parseOr();
}

/** For each slot item, the ids of the options it may hold (its own options, its current fill, matching category options). */
export function getSlotAllowedMap(
    slotItems: readonly SlotItem[],
    allCategoryOptionsMap: Map<string, { option: Opt }>,
    getSlotOptions: GetSlotOptions | undefined,
    char: Character | null | undefined,
): Map<SlotItem, Set<string>> {
    const slotAllowedMap = new Map<SlotItem, Set<string>>();

    slotItems.forEach(item => {
        const allowed = new Set<string>();
        let opts = getSlotOptions ? getSlotOptions(item.node) : [];
        if (opts) opts = opts.filter(o => isNodeConditionMet(o as any, char));

        (opts || []).forEach(o => allowed.add(o.id));
        if (item.node.filled?.id) allowed.add(item.node.filled.id);

        for (const [optId, entry] of allCategoryOptionsMap.entries()) {
            if (!allowed.has(optId)) {
                if (isNodeConditionMet(entry.option as any, char) && matchesSlotTagExpression(entry.option, item.node)) allowed.add(optId);
            }
        }
        slotAllowedMap.set(item, allowed);
    });

    return slotAllowedMap;
}

/**
 * Assigns each chosen option to a distinct slot that may hold it (bipartite matching, keeping existing
 * assignments where possible). Returns option id -> slot item, or null when no assignment exists.
 */
export function findMatchingForChoices(
    choiceIds: readonly string[] | null | undefined,
    slotItems: readonly SlotItem[] | null | undefined,
    slotAllowedMap: Map<SlotItem, Set<string>>,
): Map<string, SlotItem> | null {
    if (!choiceIds || !slotItems) return null;
    if (choiceIds.length > slotItems.length) return null;
    if (choiceIds.length === 0) return new Map();

    const numChoices = choiceIds.length;
    const numSlots = slotItems.length;

    // choice index -> candidate slot indices
    const adj: number[][] = new Array(numChoices);
    for (let c = 0; c < numChoices; c++) {
        const cId = choiceIds[c];
        const allowedSlots: number[] = [];
        for (let s = 0; s < numSlots; s++) {
            const allowed = slotAllowedMap.get(slotItems[s]);
            if (allowed && allowed.has(cId)) {
                // A slot that already holds this choice goes first, to preserve existing assignments.
                if (slotItems[s].node?.filled?.id === cId) allowedSlots.unshift(s);
                else allowedSlots.push(s);
            }
        }
        if (allowedSlots.length === 0) return null;
        adj[c] = allowedSlots;
    }

    // Most constrained choices first.
    const choiceOrder = Array.from({ length: numChoices }, (_, i) => i).sort((a, b) => adj[a].length - adj[b].length);

    // matchSlot[s] = choice index assigned to slot s (-1 if none)
    const matchSlot: number[] = new Array(numSlots).fill(-1);
    const assignedChoices = new Set<number>();

    // Keep existing assignments where possible to avoid shuffling slots.
    for (let c = 0; c < numChoices; c++) {
        const cId = choiceIds[c];
        for (let s = 0; s < numSlots; s++) {
            if (matchSlot[s] === -1 && slotItems[s].node?.filled?.id === cId) {
                const allowed = slotAllowedMap.get(slotItems[s]);
                if (allowed && allowed.has(cId)) {
                    matchSlot[s] = c;
                    assignedChoices.add(c);
                    break;
                }
            }
        }
    }

    function dfs(c: number, visited: boolean[]): boolean {
        // Pass 1: an unassigned slot, without displacing anyone.
        for (const s of adj[c]) {
            if (!visited[s] && matchSlot[s] === -1) {
                visited[s] = true;
                matchSlot[s] = c;
                return true;
            }
        }
        // Pass 2: augmenting paths (displacements).
        for (const s of adj[c]) {
            if (!visited[s]) {
                visited[s] = true;
                if (dfs(matchSlot[s], visited)) {
                    matchSlot[s] = c;
                    return true;
                }
            }
        }
        return false;
    }

    const visited: boolean[] = new Array(numSlots);
    for (const c of choiceOrder) {
        if (assignedChoices.has(c)) continue;
        visited.fill(false);
        if (!dfs(c, visited)) return null;
    }

    const result = new Map<string, SlotItem>();
    for (let s = 0; s < numSlots; s++) {
        const c = matchSlot[s];
        if (c !== -1) result.set(choiceIds[c], slotItems[s]);
    }
    return result;
}

export function canMatchChoicesToSlots(
    choiceIds: readonly string[] | null | undefined,
    slotItems: readonly SlotItem[] | null | undefined,
    slotAllowedMap: Map<SlotItem, Set<string>>,
): boolean {
    if (!choiceIds || !slotItems) return false;
    if (choiceIds.length > slotItems.length) return false;
    if (choiceIds.length === 0) return true;
    return findMatchingForChoices(choiceIds, slotItems, slotAllowedMap) !== null;
}

/**
 * The fills that turn the slots' current selections into `matching`: one entry per slot whose option changes
 * (null clears it). A null matching clears every filled slot.
 */
export function fillsForMatching(slotItems: readonly SlotItem[], matching: Map<string, SlotItem> | null): SlotFillRequest[] {
    const fills: SlotFillRequest[] = [];
    for (const slotItem of slotItems) {
        let matchedChoiceId: string | null = null;
        if (matching) {
            const key = JSON.stringify(slotItem.logicalPath);
            for (const [cId, targetSlot] of matching.entries()) {
                if (JSON.stringify(targetSlot.logicalPath) === key) {
                    matchedChoiceId = cId;
                    break;
                }
            }
        }
        if ((slotItem.node.filled?.id || null) !== matchedChoiceId) fills.push({ logicalPath: slotItem.logicalPath, propertyId: matchedChoiceId });
    }
    return fills;
}

/** A step item that holds slot items: a slot, a group of repeated slots or a merged step. */
export interface SelectableItem {
    type?: string;
    node?: SlotItem['node'];
    logicalPath?: LogicalPath;
    items?: SlotItem[];
}

/**
 * The fills a click on `option` causes in the displayed item (empty when nothing changes):
 * - merged step: the option is added to (or removed from) the chosen set and the choices are re-assigned to slots;
 * - single slot: toggles the option;
 * - group: removes the option from the slot holding it, else puts it in the first empty slot.
 */
export function planOptionSelection(
    item: SelectableItem,
    option: Opt,
    getSlotOptions: GetSlotOptions | undefined,
    getProperty: ((id: string) => Opt | null | undefined) | undefined,
    char: Character,
): SlotFillRequest[] {
    if (option.isHardcoded) return [];

    if (item.type === 'MergedCategory') {
        const slotItems = item.items || [];
        const currentChoiceIds = slotItems.map(i => i.node.filled?.id).filter((id): id is string => Boolean(id));

        const categoryOptionsMap = new Map<string, { option: Opt }>();
        const withLibraryData = (opt: Opt): Opt => {
            if (opt.tags || !getProperty) return opt;
            const fetched = getProperty(opt.id);
            return fetched ? { ...opt, ...fetched } : opt;
        };
        slotItems.forEach(slotItem => {
            for (const opt of (getSlotOptions ? getSlotOptions(slotItem.node) : []) || []) {
                if (!categoryOptionsMap.has(opt.id)) categoryOptionsMap.set(opt.id, { option: withLibraryData(opt) });
            }
            if (slotItem.node.filled) {
                const filled = withLibraryData(slotItem.node.filled as Opt);
                categoryOptionsMap.set(filled.id, { option: filled });
            }
        });
        const slotAllowedMap = getSlotAllowedMap(slotItems, categoryOptionsMap, getSlotOptions, char);

        if (option.isSelected) {
            return fillsForMatching(slotItems, findMatchingForChoices(currentChoiceIds.filter(id => id !== option.id), slotItems, slotAllowedMap));
        }
        if (option.isDisabled) return [];
        const matching = findMatchingForChoices([...currentChoiceIds, option.id], slotItems, slotAllowedMap);
        return matching ? fillsForMatching(slotItems, matching) : [];
    }

    if (item.type === 'Slot') {
        const { node, logicalPath } = item as { node: SlotItem['node']; logicalPath: LogicalPath };
        return [{ logicalPath, propertyId: node.filled?.id === option.id ? null : option.id }];
    }

    if (item.type === 'Group') {
        const items = item.items || [];
        const filledSlot = items.find(i => i.node.filled?.id === option.id);
        if (filledSlot) return [{ logicalPath: filledSlot.logicalPath, propertyId: null }];
        const unfilledSlot = items.find(i => !i.node.filled);
        return unfilledSlot ? [{ logicalPath: unfilledSlot.logicalPath, propertyId: option.id }] : [];
    }
    return [];
}
