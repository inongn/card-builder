import { parseExpressionAt } from 'acorn';

export interface TemplateExpr {
    body: string;
    /** Set when the body is not a single valid JavaScript expression, or the `$(` is unbalanced. */
    error?: string;
}

/**
 * Split a template string into its `$(...)` bodies using the same inside-out balanced-paren
 * scan as ExpressionEvaluator.evaluate (innermost `$(` first; an evaluated inner expression
 * is replaced by a placeholder value in its parent).
 */
export function extractExpressions(text: string): TemplateExpr[] {
    const out: TemplateExpr[] = [];
    let result = text;
    for (;;) {
        const start = result.lastIndexOf('$(');
        if (start === -1) break;
        let end = -1;
        let depth = 1;
        for (let i = start + 2; i < result.length; i++) {
            if (result[i] === '(') depth++;
            else if (result[i] === ')') depth--;
            if (depth === 0) { end = i + 1; break; }
        }
        if (end === -1) {
            out.push({ body: result.slice(start + 2), error: 'unbalanced parentheses in $( ... )' });
            break;
        }
        const body = result.slice(start + 2, end - 1);
        out.push({ body, error: checkExpression(body) ?? undefined });
        result = result.slice(0, start) + '0' + result.slice(end);
    }
    return out.reverse();
}

/** null when `body` is exactly one JavaScript expression. */
export function checkExpression(body: string): string | null {
    if (body.trim() === '') return 'empty expression';
    try {
        const node = parseExpressionAt(body, 0, { ecmaVersion: 'latest' });
        const rest = body.slice(node.end).trim();
        if (rest !== '') return `unexpected text after expression: "${rest.slice(0, 30)}"`;
        return null;
    } catch (e) {
        return (e as Error).message;
    }
}
