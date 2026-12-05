import type { Library } from '../library';
import { cloneRecipe } from '../recipe';
import type { InputEntry, PathStep, Recipe, SlotEntry } from '../recipe';
import { roundDistancesInObject } from '../rules';
import { computeCharacter } from './compute';
import { emptyCharacter } from './compute';
import { expand, indexRecipe } from './expand';
import { collectInherentIds, pruneSlots, syncVisibility } from './slots';
import type { BuildResult, Character, Obj, TreeNode } from './types';
import { DiagnosticSink } from './types';

/** Upper bound of expand/compute rounds before `no-converge` is reported. */
export const MAX_ITER = 8;

/** Recipe of a tree: inputs and filled slots in DFS order (legacy `getRecipe`). */
export function extractRecipe(root: TreeNode): Recipe {
    const inputs: InputEntry[] = [];
    const slots: SlotEntry[] = [];
    const walk = (node: TreeNode, path: PathStep[]): void => {
        for (const child of node.children) {
            const here = [...path, { id: child.id, slotIndex: child.slotIndex }];
            if (child.type === 'Input') inputs.push({ path: here, value: child.value });
            if (child.type === 'Slot' && child.filled) slots.push({ path: here, propertyId: child.filled.id });
            walk(child, here);
        }
    };
    walk(root, []);
    return { inputs, slots };
}

/**
 * Pure: builds a character from a library and a recipe.
 * Expand -> visibility -> compute -> validate/prune, repeated until the tree shape, the selections and the
 * character are stable (the real circularity: slot quantities and conditions depend on the character).
 */
export function buildCharacter(lib: Library, recipe: Recipe): BuildResult {
    let current = cloneRecipe(recipe);
    const prev0 = emptyCharacter();
    // Seed the inputs (legacy `applyInputs` does the same) so level-dependent quantities are right in round one.
    for (const i of current.inputs) {
        if (i.path.length === 1 && i.value !== undefined) {
            const raw = i.path[0].id.replace(/^ui\./i, '');
            prev0.meta[raw.toLowerCase()] = i.value;
            prev0.meta[raw] = i.value;
        }
    }
    let prev: Character = prev0;
    let lastSig: string | null = null;
    let lastChar: Character | null = null;
    let lastCompute = new DiagnosticSink();
    const pruneLog = new DiagnosticSink();
    let result: { tree: TreeNode; character: Character; sink: DiagnosticSink; compute: DiagnosticSink } | null = null;
    let iterations = 0;
    let converged = false;

    for (let i = 0; i < MAX_ITER; i++) {
        iterations = i + 1;
        const sink = new DiagnosticSink();
        const { inputs, slots } = indexRecipe(current);
        const sigParts: string[] = [];
        const tree = expand({ lib, prev, diag: sink, inputs, slots, sig: sigParts });
        if (!tree) throw new Error('Base property not found');
        const sig = sigParts.join('\u0001');
        let character: Character;
        if (lastChar && sig === lastSig) {
            // Same tree as the previous round: the character computed from it is final (compute depends on the tree only).
            character = lastChar;
        } else {
            lastCompute = new DiagnosticSink();
            character = computeCharacter(tree, lastCompute).character;
            lastSig = sig;
            lastChar = character;
            prev = character;
            result = { tree, character, sink, compute: lastCompute };
            // The tree may still change once it sees this character: confirm with another expansion.
            continue;
        }
        syncVisibility(tree, character);
        result = { tree, character, sink, compute: lastCompute };
        const inherent = new Set<string>();
        collectInherentIds(lib, tree, inherent);
        if (pruneSlots({ lib, ctx: character }, tree, inherent, new Set())) {
            current = extractRecipe(tree);
            pruneLog.add({ severity: 'info', code: 'pruned-selection', message: `Invalid selections removed (round ${i + 1})` });
            lastSig = null;
            lastChar = null;
            prev = character;
            continue;
        }
        converged = true;
        break;
    }

    if (!result) throw new Error('unreachable');
    const { tree, character, sink, compute } = result;
    if (!converged) sink.add({ severity: 'error', code: 'no-converge', message: `Build did not converge after ${MAX_ITER} rounds` });
    roundDistancesInObject(character as Obj);
    return {
        tree,
        character,
        recipe: extractRecipe(tree),
        diagnostics: [...sink.list, ...compute.list, ...pruneLog.list],
        iterations,
    };
}
