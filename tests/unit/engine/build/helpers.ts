import { buildCharacter } from '../../../../src/engine/build';
import type { BuildResult, TreeNode } from '../../../../src/engine/build';
import { createLibrary } from '../../../../src/engine/library';
import type { RawNode } from '../../../../src/engine/library';
import type { Recipe } from '../../../../src/engine/recipe';

export type Node = RawNode;

/** A tiny library: `base` folder with the given children, plus extra top-level nodes. */
export function mini(children: Node[], extra: Node[] = []) {
  return createLibrary([{ id: 'base', type: 'Folder', children }, ...extra]);
}

export const noRecipe = (): Recipe => ({ inputs: [], slots: [] });

export function build(children: Node[], extra: Node[] = [], recipe: Recipe = noRecipe()): BuildResult {
  return buildCharacter(mini(children, extra), recipe);
}

export const codes = (r: BuildResult): string[] => r.diagnostics.map((d) => d.code);

export function findNode(tree: TreeNode, pred: (n: TreeNode) => boolean): TreeNode | undefined {
  if (pred(tree)) return tree;
  for (const c of tree.children) {
    const f = findNode(c, pred);
    if (f) return f;
  }
  return undefined;
}
