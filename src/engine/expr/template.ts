import type { ExprSegment, RootName, Segment, Template } from './types';

const MAX_PARSE_CACHE = 4096;
const parseCache = new Map<string, Template>();

/** Finds the index just past the `)` closing a `$(` opened at `start`, or -1. Legacy scan: counts every paren, ignores quotes. */
function findClose(src: string, start: number): number {
    let depth = 1;
    for (let i = start + 2; i < src.length; i++) {
        const c = src[i];
        if (c === '(') depth++;
        else if (c === ')') depth--;
        if (depth === 0) return i + 1;
    }
    return -1;
}

function parseSegments(src: string, state: { malformed: boolean }): Segment[] {
    const segments: Segment[] = [];
    let literal = '';
    let i = 0;
    while (i < src.length) {
        if (src[i] === '$' && src[i + 1] === '(') {
            const end = findClose(src, i);
            if (end === -1) {
                // Unbalanced: legacy leaves the text as is. Keep it literal and flag the template.
                state.malformed = true;
                literal += src.slice(i);
                break;
            }
            if (literal) { segments.push({ kind: 'literal', text: literal }); literal = ''; }
            const body = src.slice(i + 2, end - 1);
            segments.push({
                kind: 'expr',
                source: src.slice(i, end),
                body,
                parts: body.includes('$(') ? parseSegments(body, state) : [{ kind: 'literal', text: body }],
            });
            i = end;
        } else {
            literal += src[i];
            i++;
        }
    }
    if (literal) segments.push({ kind: 'literal', text: literal });
    return segments;
}

/** Parses `src` once into literal and `$(...)` segments. Results are cached (bounded) by source text. */
export function parseTemplate(src: string): Template {
    const hit = parseCache.get(src);
    if (hit) return hit;
    const state = { malformed: false };
    const segments = src.includes('$(') ? parseSegments(src, state) : (src === '' ? [] : [{ kind: 'literal', text: src } as Segment]);
    const template: Template = { source: src, segments, malformed: state.malformed };
    if (parseCache.size >= MAX_PARSE_CACHE) parseCache.delete(parseCache.keys().next().value as string);
    parseCache.set(src, template);
    return template;
}

/** True when the template has no `$(...)` expression at all. */
export function isStatic(template: Template): boolean {
    return !template.segments.some(s => s.kind === 'expr');
}

/** True when the whole template is exactly one `$(...)` (evaluation returns the raw value, not a string). */
export function isSingleExpression(template: Template): boolean {
    return !template.malformed && template.segments.length === 1 && template.segments[0].kind === 'expr';
}

const ROOT_RE = /(?<![\w$.])(stats|attributes|meta|skills|saves|activities|local|mechanic|progression)\b/g;

/**
 * Which context roots the expression bodies mention. Conservative textual scan
 * (string literals are not excluded, so it may over-report). `progression(...)`
 * implies `meta` (it reads `meta.level`). For diagnostics, not correctness.
 */
export function referencedRoots(template: Template): ReadonlySet<RootName> {
    const roots = new Set<RootName>();
    const visit = (segs: readonly Segment[]): void => {
        for (const s of segs) {
            if (s.kind !== 'expr') continue;
            for (const part of s.parts) if (part.kind === 'expr') visit([part]);
            const literalText = s.parts.map(p => (p.kind === 'literal' ? p.text : '')).join(' ');
            for (const m of literalText.matchAll(ROOT_RE)) {
                if (m[1] === 'progression') roots.add('meta');
                else roots.add(m[1] as RootName);
            }
        }
    };
    visit(template.segments);
    return roots;
}

export type { ExprSegment };
