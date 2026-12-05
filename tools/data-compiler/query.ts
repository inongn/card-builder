/**
 * Syntax checks for the two small query languages used by the data, mirroring the runtime
 * parsers (PropertyLibrary.findByTags, CharacterBuilder.resolvePaths, helpers.evaluateBoolean).
 * Each returns an error message, or null when the string parses.
 */

const OPERATOR_TOKEN = /^([^>=<!]+)(>=|<=|>|<|=)(.+)$/;

/** Boolean tag/filter query: AND / OR / NOT, parentheses, commas as OR, `key<op>value`, dotted paths. */
export function checkQuery(expr: string): string | null {
    const tokens = expr
        .replace(/\(/g, ' ( ')
        .replace(/\)/g, ' ) ')
        .replace(/,/g, ' OR ')
        .split(/\s+/)
        .filter(t => t.trim());
    if (tokens.length === 0) return 'empty query';
    let pos = 0;
    let err: string | null = null;
    const fail = (m: string): void => { if (!err) err = m; };

    const parseExpression = (): void => {
        parseTerm();
        while (pos < tokens.length && tokens[pos].toUpperCase() === 'OR') {
            pos++;
            parseTerm();
        }
    };
    const parseTerm = (): void => {
        parseFactor();
        while (pos < tokens.length) {
            const t = tokens[pos].toUpperCase();
            if (t === 'OR' || t === ')') break;
            if (t === 'AND' || t === 'NOT') pos++;
            parseFactor();
        }
    };
    const parseFactor = (): void => {
        if (pos >= tokens.length) { fail('missing operand'); return; }
        const token = tokens[pos];
        if (token === '(') {
            pos++;
            if (tokens[pos] === ')') { fail('empty parentheses'); }
            else parseExpression();
            if (tokens[pos] === ')') pos++;
            else fail('unbalanced parentheses: missing ")"');
            return;
        }
        if (token === ')') { fail('unbalanced parentheses: unexpected ")"'); pos++; return; }
        const up = token.toUpperCase();
        if (up === 'OR' || up === 'AND') { fail(`operator ${up} is missing its left operand`); pos++; return; }
        if (up === 'NOT') { pos++; parseFactor(); return; }
        pos++;
        if (/[<>=!]/.test(token) && !OPERATOR_TOKEN.test(token)) fail(`malformed comparison "${token}"`);
    };

    parseExpression();
    if (!err && pos < tokens.length) fail(`unexpected token "${tokens[pos]}"`);
    return err;
}

const SEGMENT = /^(\w+)(?:\[([^\]]+)\])?$/;

/**
 * Effect target: dot-separated segments, each `name` or `name[query]`, optional trailing
 * `["substring"]` on the whole path.
 */
export function checkEffectTarget(target: string): string | null {
    let path = target;
    const sub = /^([\s\S]+)\["([^"]+)"\]$/.exec(target);
    if (sub) path = sub[1];
    if (path.trim() === '') return 'empty target';
    const parts = path.split('.');
    for (let i = 0; i < parts.length; i++) {
        const m = SEGMENT.exec(parts[i]);
        if (!m) return `bad path segment "${parts[i]}"`;
        if (m[2] !== undefined) {
            const q = checkQuery(m[2]);
            if (q) return `bad filter in "${parts[i]}": ${q}`;
        }
    }
    return null;
}
