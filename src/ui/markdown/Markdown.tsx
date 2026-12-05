import { Fragment, createElement } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { parseMarkdown } from './parse';
import type { Block, Inline } from './parse';

type Part = ComponentType<{ children?: ReactNode }>;

/** Replacements for the elements the renderer produces; each receives the element's children, like react-markdown's `components`. */
export interface MarkdownComponents { p?: Part; li?: Part; blockquote?: Part }

// The newline text nodes between block children are part of the output (they are what react-markdown emitted).
const NL = '\n';

/** `[nl, a, nl, b, nl]` (loose) or `[a, nl, b]` (tight): children of a block container. */
function wrap(nodes: ReactNode[], loose: boolean): ReactNode[] {
    const out: ReactNode[] = loose ? [NL] : [];
    nodes.forEach((n, i) => { if (i > 0) out.push(NL); out.push(n); });
    if (loose && nodes.length > 0) out.push(NL);
    return out;
}

const childrenProp = (nodes: ReactNode[]): ReactNode => (nodes.length === 1 ? nodes[0] : nodes);

function inline(items: Inline[], key = 'i'): ReactNode[] {
    return items.map((it, i) => (typeof it === 'string' ? it : createElement(it.kind === 'strong' ? 'strong' : 'em', { key: `${key}${i}` }, ...inline(it.children, `${key}${i}.`))));
}

function element(tag: string | Part, key: string, children: ReactNode[], props: Record<string, unknown> = {}): ReactNode {
    return createElement(tag as string, { key, ...props }, ...(children.length === 0 ? [] : [childrenProp(children)]));
}

function blocks(list: Block[], components: MarkdownComponents, key: string): ReactNode[] {
    return list.map((b, i) => block(b, components, `${key}${i}`));
}

function block(b: Block, components: MarkdownComponents, key: string): ReactNode {
    switch (b.kind) {
        case 'p':
            return element(components.p ?? 'p', key, inline(b.children, key));
        case 'blockquote':
            return element(components.blockquote ?? 'blockquote', key, wrap(blocks(b.children, components, `${key}.`), true));
        case 'list': {
            const items = b.items.map((item, i) => {
                const rendered = item.children.map((c, j) => ({ node: block(c, components, `${key}.${i}.${j}`), paragraph: c }));
                const parts: ReactNode[] = [];
                rendered.forEach(({ node, paragraph }, j) => {
                    const isP = paragraph.kind === 'p';
                    // An eol before each child, except a tight item's first paragraph, which is unwrapped into the item.
                    if (b.loose || j > 0 || !isP) parts.push(NL);
                    if (isP && !b.loose) parts.push(...inline((paragraph as Extract<Block, { kind: 'p' }>).children, `${key}.${i}.${j}p`));
                    else parts.push(node);
                });
                const tail = item.children[item.children.length - 1];
                if (tail && (b.loose || tail.kind !== 'p')) parts.push(NL);
                return element(components.li ?? 'li', `${key}.${i}`, parts);
            });
            return element(b.ordered ? 'ol' : 'ul', key, wrap(items, true), b.ordered && b.start !== 1 ? { start: b.start } : {});
        }
        case 'table': {
            const cell = (tag: 'th' | 'td', content: Inline[], col: number, k: string) =>
                element(tag, k, inline(content, k), b.align[col] ? { style: { textAlign: b.align[col] } } : {});
            const head = element('thead', `${key}h`, [element('tr', `${key}hr`, b.head.map((c, col) => cell('th', c, col, `${key}h${col}`)))]);
            const rows = b.rows.map((row, r) => element('tr', `${key}r${r}`, row.map((c, col) => cell('td', c, col, `${key}r${r}c${col}`))));
            return element('table', key, rows.length > 0 ? [head, element('tbody', `${key}b`, rows)] : [head]);
        }
    }
}

/** Renders the Markdown subset described in `parse.ts`. Parsed blocks are cached per source string. */
const cache = new Map<string, Block[]>();
function parsed(source: string): Block[] {
    let b = cache.get(source);
    if (!b) {
        b = parseMarkdown(source);
        if (cache.size > 2000) cache.clear();
        cache.set(source, b);
    }
    return b;
}

export function Markdown({ children, components = {} }: { children?: string | null; components?: MarkdownComponents }) {
    if (typeof children !== 'string' || children === '') return null;
    const nodes = blocks(parsed(children), components, 'm');
    return <Fragment>{wrap(nodes, false)}</Fragment>;
}
