/**
 * TEMPORARY compat facade (deleted in Phase 4 when the store replaces it).
 *
 * Implements the legacy `CharacterBuilder` public surface on top of the pure `buildCharacter`, producing the
 * legacy property-tree and `characterData` shapes. Selection state is a `Recipe`; every mutation edits the
 * recipe and rebuilds.
 */
import { buildCharacter, findSubclassName, emptyCharacter, slotTagExpression } from '../build';
import type { BuildResult, Character, TreeNode } from '../build';
import { evalOrText } from '../build/expand';
import type { Library } from '../library';
import { cloneRecipe, emptyRecipe, pathEquals } from '../recipe';
import type { LogicalPath, PathStep, Recipe } from '../recipe';
import { cleanSubclassName } from '../rules';

type Obj = Record<string, unknown>;

/**
 * Legacy `PropertyLibrary` surface over the new library. Nodes are the source nodes with legacy top-level
 * defaults only (children are NOT normalized, as in the legacy library).
 */
export class LegacyLibraryView {
    private props?: Map<string, Obj>;
    /** Legacy `PropertyLibrary.rawStore` (debug drawer listing); always empty since data is precompiled. */
    readonly rawStore = new Map<string, string>();
    constructor(readonly lib: Library) {}

    /** Dev HMR: replaces (or adds) the given compiled nodes and rebuilds the underlying library. */
    replaceNodes(changed: readonly Obj[]): void {
        if (changed.length === 0) return;
        const next = [...this.lib.sources()] as Obj[];
        for (const node of changed) {
            const i = next.findIndex(n => n.id === node.id && n.type === node.type);
            if (i >= 0) next[i] = node;
            else next.push(node);
        }
        this.lib.replace(next as never);
        this.props = undefined;
    }
    getProperty(id: string): Obj | null { return this.properties.get(id) ?? null; }
    findByTags(expr: string): Obj[] {
        return this.lib.find(expr).map(n => this.properties.get(n.id) as Obj);
    }
    get properties(): Map<string, Obj> {
        if (!this.props) {
            this.props = new Map();
            for (const raw of this.lib.sources()) {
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

export interface SlotTarget { path?: unknown; logicalPath?: LogicalPath }

export class LegacyCharacterBuilder {
    library: LegacyLibraryView;
    propertyTree: TreeNode | null = null;
    characterData: Character = emptyCharacter();
    lastResult: BuildResult | null = null;
    private recipe: Recipe = emptyRecipe();
    private readonly lib: Library;

    constructor(library: Library | LegacyLibraryView) {
        this.lib = library instanceof LegacyLibraryView ? library.lib : library;
        this.library = library instanceof LegacyLibraryView ? library : new LegacyLibraryView(library);
    }

    async initialize(): Promise<void> {
        this.recipe = emptyRecipe();
        this.rebuild();
    }

    createEmptyCharacter(): Character { return emptyCharacter(); }
    cleanSubclassName(name: unknown): unknown { return cleanSubclassName(name); }

    applyRecipe(recipe: Recipe): void {
        this.recipe = cloneRecipe(recipe);
        this.rebuild();
    }

    getRecipe(): Recipe { return cloneRecipe(this.recipe); }
    getPropertyTree(): TreeNode | null { return this.propertyTree; }
    getCharacterData(): Character { return this.characterData; }

    rebuild(): void {
        const result = buildCharacter(this.lib, this.recipe);
        this.lastResult = result;
        this.recipe = result.recipe;
        this.characterData = result.character;
        this.propertyTree = this.legacyTree(result);
    }

    // ---- Node resolution (numeric or logical paths)

    /** Legacy `_resolveNode`, additionally returning the node's logical path. */
    private resolve(nodePath: unknown, logicalPath: unknown = null, expectedType: string | null = null): { node: TreeNode; logical: PathStep[] } | null {
        const tree = this.propertyTree;
        if (!tree) return null;
        let np = nodePath as unknown;
        let lp = logicalPath as PathStep[] | null;
        if (np && typeof np === 'object' && !Array.isArray(np)) {
            const o = np as SlotTarget;
            if (o.logicalPath) lp = o.logicalPath as PathStep[];
            np = o.path ?? null;
        }
        if (Array.isArray(np) && np.length > 0 && typeof np[0] === 'object') { lp = np as PathStep[]; np = null; }

        if (Array.isArray(np) && np.length > 0 && typeof np[0] === 'number') {
            let current: TreeNode | undefined = tree;
            const steps: PathStep[] = [];
            for (const idx of np as number[]) {
                if (!current || idx < 0 || idx >= current.children.length) { current = undefined; break; }
                current = current.children[idx];
                steps.push({ id: current.id, slotIndex: current.slotIndex });
            }
            if (current && (!expectedType || current.type === expectedType)) {
                if (lp && lp.length > 0) {
                    const last = lp[lp.length - 1];
                    if ((current.id === last.id || current.name === last.id) && (last.slotIndex === undefined || current.slotIndex === last.slotIndex)) return { node: current, logical: steps };
                } else return { node: current, logical: steps };
            }
        }
        if (lp && lp.length > 0) {
            let current: TreeNode = tree;
            let steps = lp;
            if (steps.length > 0 && (steps[0].id === current.id || steps[0].id === current.name)) steps = steps.slice(1);
            const logical: PathStep[] = [];
            for (const step of steps) {
                const child: TreeNode | undefined = current.children.find(c => {
                    const matchId = c.id === step.id || c.name === step.id;
                    return step.slotIndex !== undefined ? matchId && c.slotIndex === step.slotIndex : matchId;
                });
                if (!child) return null;
                current = child;
                logical.push({ id: child.id, slotIndex: child.slotIndex });
            }
            if (!expectedType || current.type === expectedType) return { node: current, logical };
            // A logical path that is not present in the (possibly stale) tree is still a valid selection address.
        }
        return null;
    }

    /** Logical path for a slot address that may not exist in the current tree (batched fills). */
    private addressOf(target: unknown, expectedType: string): PathStep[] | null {
        const found = this.resolve(target, null, expectedType);
        if (found) return found.logical;
        const t = target as SlotTarget | PathStep[];
        const lp = Array.isArray(t) ? (typeof t[0] === 'object' ? (t as PathStep[]) : null) : ((t as SlotTarget)?.logicalPath as PathStep[] | undefined) ?? null;
        if (lp && lp.length > 0) {
            const root = this.propertyTree;
            return root && (lp[0].id === root.id || lp[0].id === root.name) ? lp.slice(1) : lp;
        }
        return null;
    }

    fillSlot(slotPath: unknown, propertyId: string, shouldRebuild = true): void {
        if (!this.lib.get(propertyId)) return;
        const address = this.addressOf(slotPath, 'Slot');
        if (!address) return;
        const entry = { path: address, propertyId };
        const i = this.recipe.slots.findIndex(s => pathEquals(s.path, address));
        if (i >= 0) this.recipe.slots[i] = entry;
        else this.recipe.slots.push(entry);
        if (shouldRebuild) this.rebuild();
    }

    clearSlot(slotPath: unknown, shouldRebuild = true): void {
        const address = this.addressOf(slotPath, 'Slot');
        if (!address) return;
        this.recipe.slots = this.recipe.slots.filter(s => !pathEquals(s.path, address));
        if (shouldRebuild) this.rebuild();
    }

    updateInput(inputPath: unknown, value: unknown): void {
        const found = this.resolve(inputPath, null, 'Input');
        if (!found) return;
        const i = this.recipe.inputs.findIndex(s => pathEquals(s.path, found.logical));
        if (i >= 0) this.recipe.inputs[i] = { path: found.logical, value };
        else this.recipe.inputs.push({ path: found.logical, value });
        this.rebuild();
    }

    // ---- Queries

    getSubclassName(): unknown {
        return this.propertyTree ? cleanSubclassName(findSubclassName(this.propertyTree)) : null;
    }

    getSlotTagExpression(slot: { target?: unknown; tags?: unknown; variables?: Obj }): string | null {
        return slotTagExpression(slot, this.characterData);
    }

    getSlotOptions(slot: { target?: unknown; tags?: unknown; variables?: Obj; ignoreCondition?: unknown; filled?: { id: string } | null }): Obj[] {
        const expr = this.getSlotTagExpression(slot);
        if (!expr) return [];
        const ctx = this.characterData;
        const existing = this.activeIds(this.propertyTree);
        const out: Obj[] = [];
        for (const prop of this.lib.find(expr)) {
            if (prop.condition && !slot.ignoreCondition && !evalOrText(prop.condition, ctx, undefined)) continue;
            if (existing.has(prop.id) && !prop.repeatable && slot.filled?.id !== prop.id) continue;
            let isDisabled = (prop.isDisabled as boolean | undefined) || false;
            let disabledReason = (prop.disabledReason as string | undefined) || null;
            let requirementText: string | null = null;
            let isRequirementMet = true;
            if (prop.prerequisite || prop.prerequisiteCondition) {
                const raw = prop.prerequisite ? String(prop.prerequisite).trim() : null;
                requirementText = raw ? (/^(requires|prerequisite:?)/i.test(raw) ? raw : `Requires ${raw}`) : 'Prerequisites required';
                if (prop.prerequisiteCondition && !slot.ignoreCondition) {
                    isRequirementMet = Boolean(evalOrText(prop.prerequisiteCondition as string, ctx, undefined));
                    if (!isRequirementMet) { isDisabled = true; disabledReason = requirementText; }
                }
            }
            out.push({
                ...(prop as unknown as Obj),
                displayName: evalOrText(prop.name, ctx, undefined),
                requirementText,
                isRequirementMet,
                ...(isDisabled ? { isDisabled, disabledReason } : {}),
            });
        }
        return out;
    }

    private activeIds(node: TreeNode | null, ids = new Set<string>()): Set<string> {
        if (!node) return ids;
        if (node.id) ids.add(node.id);
        if (node.type === 'Reference') {
            const ref = (node.reference || node.target) as string | string[] | undefined;
            if (Array.isArray(ref)) ref.forEach(i => ids.add(i));
            else if (ref) ids.add(ref);
        }
        if (node.type === 'Slot' && node.filled) ids.add(node.filled.id);
        node.children.forEach(c => this.activeIds(c, ids));
        return ids;
    }

    // ---- Legacy tree shape

    /** Property tree with refreshed labels (legacy `refreshTreeLabels`): evaluated `displayName`, `description`, `target`. */
    private legacyTree(result: BuildResult): TreeNode {
        const ctx = result.character;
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
        return refresh(result.tree);
    }
}
