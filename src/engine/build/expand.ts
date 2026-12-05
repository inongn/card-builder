import { bakeLocals, legacyEvaluate } from '../expr';
import type { ExprContext } from '../expr';
import type { LibNode, Library } from '../library';
import { pathKey } from '../recipe';
import type { PathStep, Recipe } from '../recipe';
import type { FilledInfo, Obj, Scope, TreeNode } from './types';
import { DiagnosticSink } from './types';

export { evalOrTextBase as evalOrText };

/** `ExpressionEvaluator.evaluate` semantics for expansion: unresolved results fall back to the baked text. */
export function evalOrTextBase(val: unknown, ctx: ExprContext, scope: Scope | undefined, diag?: DiagnosticSink, nodeId?: string, field?: string): unknown {
    if (typeof val !== 'string') return val;
    const r = legacyEvaluate(val, ctx, scope, { nodeId, field });
    if (r.ok) return r.value;
    if (diag && (r.reason === 'throw' || r.reason === 'syntax')) {
        diag.add({ severity: 'warning', code: `expand-${r.reason}`, message: `Cannot evaluate "${r.source}" during expansion`, nodeId, field });
    }
    return bakeLocals(val, scope ?? {}, ctx);
}

/** Library data is frozen: values copied into derived structures must be owned. */
export const own = <T,>(v: T): T => (v && typeof v === 'object' ? structuredClone(v) : v);

export interface ExpandEnv {
    lib: Library;
    prev: ExprContext;
    diag: DiagnosticSink;
    inputs: Map<string, unknown>;
    slots: Map<string, string>;
    /** Results of every evaluation against the previous character plus every filled slot: equal signature = equal tree. */
    sig: string[];
}

export function indexRecipe(recipe: Recipe): { inputs: Map<string, unknown>; slots: Map<string, string> } {
    const inputs = new Map<string, unknown>();
    for (const i of recipe.inputs ?? []) inputs.set(pathKey(i.path), i.value);
    const slots = new Map<string, string>();
    for (const s of recipe.slots ?? []) slots.set(pathKey(s.path), s.propertyId);
    return { inputs, slots };
}

const asTagList = (t: unknown): unknown[] => (Array.isArray(t) ? t : t !== undefined && t !== null ? [t] : []);

/** Expands the library `base` node into the resolved tree for a recipe (legacy `processChildren` + fill + inputs). */
export function expand(env: ExpandEnv): TreeNode | null {
    const base = env.lib.get('base');
    if (!base) return null;
    return {
        ...(base as unknown as Obj),
        id: base.id,
        name: base.name,
        expanded: true,
        variables: {},
        children: expandChildren(env, base.children ?? [], {}, 'base', []),
    } as TreeNode;
}

function expandChildren(env: ExpandEnv, children: readonly (LibNode | Obj)[], inherited: Scope, parentId: string | null, path: PathStep[]): TreeNode[] {
    const { prev, diag } = env;
    const processed: TreeNode[] = [];
    const evalOrText = (val: unknown, ctx: ExprContext, scope: Scope | undefined, d?: DiagnosticSink, nodeId?: string, field?: string): unknown => {
        const r = evalOrTextBase(val, ctx, scope, d, nodeId, field);
        if (typeof val === 'string' && (val.includes('$') || val.includes('local.'))) env.sig.push(typeof r === 'object' ? JSON.stringify(r) : `${typeof r}:${String(r)}`);
        return r;
    };

    for (const raw of children) {
        const child = { ...(raw as Obj) } as Obj & { id: string };

        // Evaluate variables first so they can be used by both References and Slots.
        const nodeVariables: Scope = { ...inherited };
        if (child.variables) {
            for (const [key, val] of Object.entries(child.variables as Obj)) nodeVariables[key] = own(evalOrText(val, prev, undefined, diag, child.id, `variables.${key}`));
        } else if (Object.keys(inherited).length > 0) {
            for (const [key, val] of Object.entries(inherited)) {
                if (typeof val === 'string' && val.includes('$')) nodeVariables[key] = own(evalOrText(val, prev, undefined, diag, child.id, `variables.${key}`));
            }
        }

        // Overwrites.
        let effective: Obj = child;
        const applied: Obj = {};
        if (child.overwrite) {
            for (const [key, val] of Object.entries(child.overwrite as Obj)) {
                applied[key] = typeof val === 'string' && val.includes('$') ? evalOrText(val, prev, nodeVariables, diag, child.id, `overwrite.${key}`) : own(val);
            }
            // Slot/Reference overwrites are for the content they fill or resolve, not the node itself.
            if (child.type !== 'Slot' && child.type !== 'Reference') {
                const childVars: Obj = { ...((child.variables as Obj) || {}) };
                let hasVar = false;
                for (const [key, val] of Object.entries(applied)) {
                    if (key.startsWith('variables.')) {
                        childVars[key.substring('variables.'.length)] = val;
                        hasVar = true;
                    }
                }
                effective = { ...child, ...applied };
                if (hasVar) effective.variables = childVars;
                if ('tags' in applied) effective.tags = [...asTagList(child.tags), ...asTagList(applied.tags)];
            }
        }
        const currentId = (effective.id as string) || parentId;

        // References are flattened into the tree.
        if (effective.type === 'Reference') {
            const refKey = (effective.reference || effective.target || effective.value) as unknown;
            const refIdsRaw = Array.isArray(refKey) ? refKey : [refKey];
            const refIds = refIdsRaw.map(id => evalOrText(id, prev, nodeVariables, diag, child.id, 'reference'));
            for (const refId of refIds) {
                if (!refId) continue;
                const prop = env.lib.get(String(refId));
                if (!prop) {
                    diag.add({ severity: 'warning', code: 'missing-reference', message: `Reference to unknown node "${String(refId)}"`, nodeId: child.id, field: 'reference' });
                    continue;
                }
                const shouldIgnore = effective.ignoreCondition || prop.ignoreCondition;
                let finalCondition = prop.condition as unknown;
                if (shouldIgnore) {
                    finalCondition = effective.condition;
                } else if (effective.condition && prop.condition) {
                    finalCondition = `$(${effective.condition} && ${prop.condition})`;
                } else {
                    finalCondition = effective.condition || prop.condition;
                }
                const contentVars: Obj = { ...nodeVariables, ...((prop.variables as Obj) || {}) };
                for (const [key, val] of Object.entries(applied)) {
                    if (key.startsWith('variables.')) contentVars[key.substring('variables.'.length)] = val;
                }
                const content: Obj = {
                    ...(prop as unknown as Obj),
                    ...applied,
                    priority: effective.priority !== undefined ? effective.priority : prop.priority,
                    variables: contentVars,
                    condition: finalCondition,
                    form: effective.form || prop.form,
                    ignoreCondition: false,
                    expanded: true,
                };
                if ('tags' in applied) content.tags = [...asTagList(prop.tags), ...asTagList(applied.tags)];
                processed.push(...expandChildren(env, [content], nodeVariables, prop.id, path));
            }
            continue;
        }

        let quantity = effective.quantity;
        if (typeof quantity === 'string' && /^\$\(/.test(quantity)) quantity = evalOrText(quantity, prev, nodeVariables, diag, child.id, 'quantity');

        const make = (extra: Obj): TreeNode => {
            const stepPath: PathStep[] = [...path, { id: effective.id as string, slotIndex: extra.slotIndex as number | undefined }];
            const node: Obj = {
                ...effective,
                displayName: effective.name,
                ...extra,
                variables: nodeVariables,
                expanded: true,
                children: effective.children && !effective.filled ? expandChildren(env, effective.children as Obj[], nodeVariables, currentId, stepPath) : [],
            };
            if (node.type === 'Slot') fillSlot(env, node as unknown as TreeNode, stepPath);
            else if (node.type === 'Input') {
                const key = pathKey(stepPath);
                if (env.inputs.has(key)) node.value = env.inputs.get(key);
            }
            return node as unknown as TreeNode;
        };

        if (effective.type === 'Slot' && quantity && (quantity as number) > 1) {
            for (let i = 0; i < (quantity as number); i++) {
                processed.push(make({ displayName: `${effective.name} #${i + 1}`, slotIndex: i }));
            }
        } else {
            processed.push(make({}));
        }
    }
    return processed;
}

/** Fills a slot from the recipe (legacy `reapplyFilledSlots` for one slot). */
function sigEval(env: ExpandEnv, val: unknown, scope: Scope, id: string): unknown {
    const r = evalOrTextBase(val, env.prev, scope, env.diag, id, 'name');
    if (typeof val === 'string' && val.includes('$')) env.sig.push(`n:${String(r)}`);
    return r;
}

function fillSlot(env: ExpandEnv, slot: TreeNode, slotPath: PathStep[]): void {
    const propertyId = env.slots.get(pathKey(slotPath));
    if (!propertyId) return;
    env.sig.push(`fill:${pathKey(slotPath)}=${propertyId}`);
    const property = env.lib.get(propertyId);
    if (!property) {
        env.diag.add({ severity: 'warning', code: 'unknown-selection', message: `Recipe selects unknown node "${propertyId}"`, nodeId: slot.id });
        return;
    }
    const filled: FilledInfo = {
        id: property.id,
        name: property.name,
        displayName: sigEval(env, property.name, slot.variables, property.id),
        type: property.type,
        tags: property.tags,
    };
    slot.filled = filled;

    let items: Obj[] = property.type === 'Reference' ? [property as unknown as Obj] : property.type === 'Folder' ? [...((property.children as unknown as Obj[]) ?? [])] : [property as unknown as Obj];
    const overwrite = slot.overwrite as Obj | undefined;
    if (overwrite) items = items.map(item => ({ ...item, overwrite: { ...((item.overwrite as Obj) || {}), ...overwrite } }));

    let kids = expandChildren(env, items, slot.variables, property.id, slotPath);
    if (slot.ignoreCondition) kids = kids.map(c => ({ ...c, ignoreCondition: true }) as TreeNode);
    slot.children = kids;
}
