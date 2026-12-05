import type { ComparisonOperator, QueryAst, QueryAtom, QueryNode } from './ast';

/** Legacy tokenization: parens padded, `,` becomes OR, split on whitespace. */
export function tokenizeQuery(src: string): string[] {
  return src
    .replace(/\(/g, ' ( ')
    .replace(/\)/g, ' ) ')
    .replace(/,/g, ' OR ')
    .split(/\s+/)
    .filter((t) => t.trim());
}

/** Identical to the legacy regex (`PropertyLibrary.findByTags`, `resolvePaths`). */
const COMPARISON = /^([^>=<!]+)(>=|<=|>|<|=)(.+)$/;

export function parseAtom(token: string): QueryAtom {
  const m = token.match(COMPARISON);
  if (m) {
    return {
      kind: 'comparison',
      key: m[1],
      operator: m[2] as ComparisonOperator,
      value: m[3].replace(/^['"]|['"]$/g, ''),
    };
  }
  return { kind: 'token', token, isPath: token.includes('.') };
}

const EMPTY: QueryNode = { kind: 'empty' };

class Parser {
  private pos = 0;
  constructor(private readonly tokens: readonly string[]) {}

  // expression = term (OR term)*
  expression(): QueryNode {
    let result = this.term();
    while (this.pos < this.tokens.length && this.tokens[this.pos].toUpperCase() === 'OR') {
      this.pos++;
      result = { kind: 'or', left: result, right: this.term() };
    }
    return result;
  }

  // term = factor ((AND factor) | (NOT factor) | factor)*
  private term(): QueryNode {
    let result = this.factor();
    while (this.pos < this.tokens.length) {
      const token = this.tokens[this.pos].toUpperCase();
      if (token === 'OR' || token === ')') break;
      if (token === 'AND') {
        this.pos++;
        result = { kind: 'and', left: result, right: this.factor() };
      } else if (token === 'NOT') {
        this.pos++;
        result = { kind: 'andNot', left: result, right: this.factor() };
      } else {
        result = { kind: 'and', left: result, right: this.factor() };
      }
    }
    return result;
  }

  // factor = '(' expression ')' | NOT factor | atom
  private factor(): QueryNode {
    if (this.pos >= this.tokens.length) return EMPTY;
    const token = this.tokens[this.pos];
    if (token === '(') {
      this.pos++;
      const result = this.expression();
      if (this.pos < this.tokens.length && this.tokens[this.pos] === ')') this.pos++;
      return result;
    }
    if (token.toUpperCase() === 'NOT') {
      this.pos++;
      return { kind: 'not', operand: this.factor() };
    }
    this.pos++;
    return { kind: 'atom', atom: parseAtom(token) };
  }
}

/**
 * Parse a query. Never throws. Legacy quirks are kept on purpose: a stray `)`
 * or a leading `OR`/`AND` is parsed as a bare token, and trailing tokens after
 * an unbalanced `)` are ignored.
 */
export function parseQuery(src: string): QueryAst {
  if (!src) return { source: src, root: null };
  return { source: src, root: new Parser(tokenizeQuery(src)).expression() };
}

/** Same join the legacy `getSlotTagExpression` applies to array `tags`/`target`. */
export function joinTagSource(source: string | readonly string[]): string {
  return typeof source === 'string' ? source : source.join(' OR ');
}
