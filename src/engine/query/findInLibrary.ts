import type { QueryAst, QueryAtom, QueryNode } from './ast';

/** What `findInLibrary` needs from a library. */
export interface LibraryIndex {
  /** All node ids, in library insertion order. */
  allIds(): Iterable<string>;
  hasId(id: string): boolean;
  /** Node by id, for field comparisons. */
  getNode(id: string): unknown;
  /** Ids carrying a tag, in insertion order. */
  idsByTag(tag: string): readonly string[] | undefined;
}

/** Minimal indexed library over plain nodes (same indexing as legacy `addParsedProperty`). */
export function createLibraryIndex(nodes: Iterable<{ id: string; tags?: unknown }>): LibraryIndex {
  const byId = new Map<string, unknown>();
  const byTag = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.id) continue;
    byId.set(node.id, node);
    if (node.tags) {
      const tags = Array.isArray(node.tags) ? node.tags : [node.tags];
      for (const tag of tags as string[]) {
        let list = byTag.get(tag);
        if (!list) byTag.set(tag, (list = []));
        if (!list.includes(node.id)) list.push(node.id);
      }
    }
  }
  return {
    allIds: () => byId.keys(),
    hasId: (id) => byId.has(id),
    getNode: (id) => byId.get(id),
    idsByTag: (tag) => byTag.get(tag),
  };
}

const jsIsNaN = (v: unknown): boolean => isNaN(v as number);

function getFieldPath(obj: unknown, path: string): unknown {
  if (!obj || !path) return undefined;
  let current: unknown = obj;
  for (const part of path.split('.')) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function atomIds(atom: QueryAtom, index: LibraryIndex): Set<string> {
  const matches = new Set<string>();

  if (atom.kind === 'comparison') {
    const { key, operator } = atom;
    const expected = atom.value;
    for (const id of index.allIds()) {
      const actual = getFieldPath(index.getNode(id), key);
      const val1: unknown =
        jsIsNaN(actual) || actual === '' || actual === null || actual === undefined ? actual : Number(actual);
      const val2: unknown = jsIsNaN(expected) || expected === '' ? expected : Number(expected);
      let result = false;
      switch (operator) {
        case '>=':
          result = (val1 as number) >= (val2 as number);
          break;
        case '<=':
          result = (val1 as number) <= (val2 as number);
          break;
        case '>':
          result = (val1 as number) > (val2 as number);
          break;
        case '<':
          result = (val1 as number) < (val2 as number);
          break;
        case '=':
          result = String(val1 ?? '') === String(val2);
          break;
      }
      if (result) matches.add(id);
    }
    return matches;
  }

  if (atom.isPath) {
    for (const id of index.allIds()) {
      if (getFieldPath(index.getNode(id), atom.token)) matches.add(id);
    }
    return matches;
  }

  for (const id of index.idsByTag(atom.token) ?? []) matches.add(id);
  if (index.hasId(atom.token)) matches.add(atom.token);
  return matches;
}

function evalNode(node: QueryNode, index: LibraryIndex): Set<string> {
  switch (node.kind) {
    case 'empty':
      return new Set();
    case 'atom':
      return atomIds(node.atom, index);
    case 'not': {
      const all = new Set<string>(index.allIds());
      for (const id of evalNode(node.operand, index)) all.delete(id);
      return all;
    }
    case 'or': {
      const result = evalNode(node.left, index);
      for (const id of evalNode(node.right, index)) result.add(id);
      return result;
    }
    case 'and': {
      const left = evalNode(node.left, index);
      const next = new Set<string>();
      for (const id of evalNode(node.right, index)) if (left.has(id)) next.add(id);
      return next;
    }
    case 'andNot': {
      const result = evalNode(node.left, index);
      for (const id of evalNode(node.right, index)) result.delete(id);
      return result;
    }
  }
}

/**
 * Library lookup with legacy `PropertyLibrary.findByTags` semantics: set
 * algebra over node ids (NOT = complement of all ids; `AND` iterates the right
 * operand so result ORDER matches legacy too). Empty source returns [].
 */
export function findInLibrary(ast: QueryAst, index: LibraryIndex): string[] {
  if (ast.root === null) return [];
  return [...evalNode(ast.root, index)].filter((id) => index.hasId(id));
}
