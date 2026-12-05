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

/** Cheap structural fingerprint of a round: tree shape, selections, visibility and scalar cells. */
function fingerprint(tree: TreeNode, char: Character): string {
    const parts: string[] = [];
    const walk = (n: TreeNode): void => {
        parts.push(`${n.id}${n.slotIndex ?? ''}${n.filled ? '=' + n.filled.id : ''}${n.visible === false ? '!' : ''}`);
        for (const c of n.children) walk(c);
        parts.push(')');
    };
    walk(tree);
    return `${parts.join(',')}|${JSON.stringify([char.meta, char.stats, char.attributes, char.skills, char.saves])}|${char.activities.length}.${char.traits.length}.${char.statblocks.length}.${char.resources.length}`;
}

/**
 * Pure: builds a character from a library and a recipe.
 * Expand -> visibility -> compute -> validate/prune, repeated until the tree shape, the selections and the
 * character are stable (the real circularity: slot quantities and conditions depend on the character).
 */
export function buildCharacter(lib: Library, recipe: Recipe): BuildResult {
    let current = cloneRecipe(recipe);
    let prev: Character = emptyCharacter();
    let lastFp: string | null = null;
    const pruneLog = new DiagnosticSink();
    let result: { tree: TreeNode; character: Character; sink: DiagnosticSink } | null = null;
    let iterations = 0;
    let converged = false;

    for (let i = 0; i < MAX_ITER; i++) {
        iterations = i + 1;
        const sink = new DiagnosticSink();
        const { inputs, slots } = indexRecipe(current);
        const tree = expand({ lib, prev, diag: sink, inputs, slots });
        if (!tree) throw new Error('Base property not found');
        const { character } = computeCharacter(tree, sink);
        syncVisibility(tree, character);

        result = { tree, character, sink };
        const fp = fingerprint(tree, character);
        if (fp !== lastFp) {
            // Not yet stable: pruning now would judge selections against a tree built from a stale character.
            lastFp = fp;
            prev = character;
            continue;
        }
        const inherent = new Set<string>();
        collectInherentIds(lib, tree, inherent);
        if (pruneSlots({ lib, ctx: character }, tree, inherent, new Set())) {
            current = extractRecipe(tree);
            pruneLog.add({ severity: 'info', code: 'pruned-selection', message: `Invalid selections removed (round ${i + 1})` });
            prev = character;
            lastFp = null;
            continue;
        }
        converged = true;
        break;
    }

    if (!result) throw new Error('unreachable');
    const { tree, character, sink } = result;
    if (!converged) sink.add({ severity: 'error', code: 'no-converge', message: `Build did not converge after ${MAX_ITER} rounds` });
    roundDistancesInObject(character as Obj);
    return {
        tree,
        character,
        recipe: extractRecipe(tree),
        diagnostics: [...sink.list, ...pruneLog.list],
        iterations,
    };
}
