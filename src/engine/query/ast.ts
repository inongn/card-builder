/**
 * Query language AST.
 *
 * One grammar (legacy `helpers.evaluateBoolean`, `PropertyLibrary.findByTags`,
 * and the matcher inside `CharacterBuilder.resolvePaths`), one AST, two
 * consumers with deliberately different match semantics (see matchItem.ts and
 * findInLibrary.ts).
 */

export type ComparisonOperator = '>=' | '<=' | '>' | '<' | '=';

/** `key>=value`. `value` has one leading/trailing quote stripped. */
export interface ComparisonAtom {
  readonly kind: 'comparison';
  readonly key: string;
  readonly operator: ComparisonOperator;
  readonly value: string;
}

/**
 * A bare token. For collection matching it is "id equals or tags includes";
 * for library lookup a token containing a `.` is a dotted node-field path
 * (`movement.fly`), otherwise tag index union id.
 */
export interface TokenAtom {
  readonly kind: 'token';
  readonly token: string;
  readonly isPath: boolean;
}

export type QueryAtom = ComparisonAtom | TokenAtom;

export type QueryNode =
  | { readonly kind: 'empty' } // missing factor: false / empty set
  | { readonly kind: 'atom'; readonly atom: QueryAtom }
  | { readonly kind: 'not'; readonly operand: QueryNode }
  | { readonly kind: 'or'; readonly left: QueryNode; readonly right: QueryNode }
  | { readonly kind: 'and'; readonly left: QueryNode; readonly right: QueryNode }
  | { readonly kind: 'andNot'; readonly left: QueryNode; readonly right: QueryNode };

export interface QueryAst {
  readonly source: string;
  /**
   * `null` when the source is the empty string (legacy: `evaluateBoolean('')`
   * is true, `findByTags('')` is []). A whitespace-only source parses to an
   * `empty` node instead (false / empty set).
   */
  readonly root: QueryNode | null;
}
