import { legacyEvaluate } from '../expr';
import type { ExprContext } from '../expr';
import type { LibNode, Library } from '../library';
import { ruleset } from '../ruleset';
import { evalOrText } from './expand';
import type { FilledInfo, Obj, TreeNode } from './types';

function findFilledSlot(node: TreeNode, key: string): FilledInfo | null {
    for (const child of node.children) {
        if (child.type === 'Slot' && child.filled) {
            const filledTags = (child.filled.tags ?? []) as unknown[];
            const slotTarget = (child.target as string) || child.id || '';
            const isMatch =
                child.id === key ||
                slotTarget === key ||
                filledTags.includes(key) ||
                (key === 'sub' && filledTags.some(ruleset().isSubclassTag));
            if (isMatch) return child.filled;
        }
        const found = findFilledSlot(child, key);
        if (found) return found;
    }
    return null;
}

const nameOf = (f: FilledInfo): unknown => f.displayName || f.name || f.id || null;

/** Meta entries implied by the filled slots (legacy `syncSlotMetadata`). */
export function slotMetadata(tree: TreeNode): Obj {
    const meta: Obj = {};
    const species = findFilledSlot(tree, 'species');
    if (species) { meta.species = nameOf(species); meta.speciesId = species.id; }
    const background = findFilledSlot(tree, 'background');
    if (background) { meta.background = nameOf(background); meta.backgroundId = background.id; }
    const cls = findFilledSlot(tree, 'class');
    if (cls) { meta.class = nameOf(cls); meta.classId = cls.id; }
    const sub = findFilledSlot(tree, 'sub');
    if (sub) { meta.sub = ruleset().cleanSubclassName(sub.displayName || sub.name || sub.id); meta.subId = sub.id; }
    return meta;
}

/** Display name of the active subclass: the first filled slot whose filled tags include a `*Subclass` tag. */
export function findSubclassName(node: TreeNode): unknown {
    for (const child of node.children) {
        if (child.type === 'Slot' && child.filled) {
            const tags = (child.filled.tags ?? []) as unknown[];
            if (tags.some(ruleset().isSubclassTag)) return child.filled.displayName || child.filled.name || null;
        }
        const found = findSubclassName(child);
        if (found) return found;
    }
    return null;
}

/** Legacy `getSlotTagExpression`: the slot's `target` (else `tags`), evaluated when dynamic. */
export function slotTagExpression(slot: { target?: unknown; tags?: unknown; variables?: Obj }, ctx: ExprContext): string | null {
    const source = (slot.target || slot.tags) as unknown;
    if (!source) return null;
    let expr = Array.isArray(source) ? source.join(' OR ') : String(source);
    if (expr.includes('$')) expr = String(evalOrText(expr, ctx, slot.variables ?? {}));
    return expr;
}

/** Sets `visible` on every node: a node is visible when its parent is and its own condition holds. */
export function syncVisibility(node: TreeNode, ctx: ExprContext, parentVisible = true): void {
    if (!parentVisible) node.visible = false;
    else if (node.condition) {
        const r = legacyEvaluate(node.condition, ctx);
        node.visible = r.ok && !!r.value && !(typeof r.value === 'string' && r.value.includes('$('));
    } else node.visible = true;
    for (const child of node.children) syncVisibility(child, ctx, node.visible);
}

/** Copy of a subtree with `visible` set (the tree itself is left untouched). */
export function withVisibility(node: TreeNode, ctx: ExprContext, parentVisible = true): TreeNode {
    const copy: TreeNode = { ...node };
    if (!parentVisible) copy.visible = false;
    else if (node.condition) {
        const r = legacyEvaluate(node.condition, ctx);
        copy.visible = r.ok && !!r.value && !(typeof r.value === 'string' && r.value.includes('$('));
    } else copy.visible = true;
    copy.children = node.children.map(c => withVisibility(c, ctx, copy.visible));
    return copy;
}

// ---------------------------------------------------------------------------
// Validation / pruning (legacy collectInherentIds + validateAndPruneSlotsRecursive)
// ---------------------------------------------------------------------------

export function collectInherentIds(lib: Library, node: TreeNode, inherent: Set<string>, parentSlotFilledId: string | null = null): void {
    if (node.visible === false && node.type !== 'Meta' && node.type !== 'Input') return;
    let current = parentSlotFilledId;
    if (node.type === 'Slot' && node.filled) current = node.filled.id;

    if (node.type !== 'Slot') {
        if (node.id && node.id !== parentSlotFilledId) inherent.add(node.id);
        if (node.type === 'Reference') {
            const refId = (node.reference || node.target) as unknown;
            if (Array.isArray(refId)) refId.forEach((id: string) => { if (id !== parentSlotFilledId) inherent.add(id); });
            else if (refId && refId !== parentSlotFilledId) inherent.add(refId as string);
        }
        for (const child of node.children) collectInherentIds(lib, child, inherent, current);
    } else if (node.filled) {
        const prop = lib.get(node.filled.id);
        if (prop && prop.type === 'Folder') for (const child of node.children) collectInherentIds(lib, child, inherent, current);
    }
}

export interface PruneEnv {
    lib: Library;
    ctx: ExprContext;
}

/** Clears invalid selections in place. Returns true when something was pruned. */
export function pruneSlots(env: PruneEnv, node: TreeNode, inherent: Set<string>, chosen: Set<string>): boolean {
    if (node.visible === false) return false;
    if (node.type === 'Slot' && node.filled) {
        const propId = node.filled.id;
        const prop: LibNode | undefined = env.lib.get(propId);
        if (prop) {
            let clear = false;
            if (!node.ignoreCondition) {
                const scope = { ...node.variables, ...((prop.variables as Obj) || {}) };
                if (prop.condition && !truthy(evalOrText(prop.condition, env.ctx, scope))) clear = true;
                if (!clear && prop.prerequisiteCondition && !truthy(evalOrText(prop.prerequisiteCondition as string, env.ctx, scope))) clear = true;
            }
            if (!clear && !prop.repeatable) {
                if (inherent.has(propId) || chosen.has(propId)) clear = true;
            }
            if (!clear) {
                const expr = slotTagExpression(node, env.ctx);
                if (expr) {
                    if (!env.lib.find(expr).some(o => o.id === propId)) clear = true;
                }
            }
            if (clear) {
                node.filled = null;
                node.children = [];
                return true;
            }
            chosen.add(propId);
        }
    }
    let modified = false;
    for (const child of node.children) if (pruneSlots(env, child, inherent, chosen)) modified = true;
    return modified;
}

/** Legacy truthiness of an `evaluate` result: unresolved `$(...)` text is not true (visibility), plain falsy otherwise. */
const truthy = (v: unknown): boolean => !!v;
