import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';
import { compileData } from '../../../tools/data-compiler/index.js';
import { Markdown } from '../../../src/ui/markdown/Markdown';

/*
 * The renderer replaces react-markdown, so this file holds it to account:
 *  1. every string the app can render (data YAML, locale files, the formatter corpus in both languages) is parsed with a
 *     full CommonMark + GFM parser, and any construct the renderer does not implement fails the test;
 *  2. the renderer's HTML is byte-identical to react-markdown's for every one of those strings.
 * react-markdown, remark-gfm, unified and remark-parse are therefore devDependencies, not part of the bundle.
 */

const ROOT = join(__dirname, '../../..');

/** The constructs `src/ui/markdown` implements, as mdast node types. */
const SUPPORTED = new Set(['root', 'paragraph', 'text', 'strong', 'emphasis', 'blockquote', 'list', 'listItem', 'table', 'tableRow', 'tableCell']);

function corpus(): string[] {
    const found = new Set<string>();
    const walk = (v: unknown): void => {
        if (typeof v === 'string') { if (v.length > 1) found.add(v); } else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    // Formatter corpus: the mechanic text of every sample, both languages, as the sheets render it.
    const dir = join(ROOT, 'tests/golden/formatter');
    for (const f of readdirSync(join(dir, 'samples'))) walk(JSON.parse(gunzipSync(readFileSync(join(dir, 'samples', f))).toString()));
    walk(JSON.parse(gunzipSync(readFileSync(join(dir, 'debug-all-activities.json.gz'))).toString()));
    // Authored data (descriptions, summaries, mechanic texts) and the locale files.
    for (const n of compileData({ root: ROOT }).db) walk(n);
    for (const lang of ['en', 'es']) for (const f of readdirSync(join(ROOT, 'locales', lang))) walk(JSON.parse(readFileSync(join(ROOT, 'locales', lang, f), 'utf8')));
    // Constructs the authored data no longer uses (the long prose descriptions are gone) but the renderer still supports.
    for (const md of ['- one\n- two\n  - nested two', '- **bold** item\n- plain item', '| Tool | Item |\n| --- | --- |\n| Smith | Bucket |']) found.add(md);
    return [...found];
}

type MdNode = { type: string; ordered?: boolean; start?: number | null; checked?: boolean | null; children?: MdNode[] };

const parser = unified().use(remarkParse).use(remarkGfm);

/** Reasons a node is outside what the renderer implements (empty when it is covered). */
function unsupported(node: MdNode, out: Set<string>): void {
    if (!SUPPORTED.has(node.type)) out.add(node.type);
    if (node.type === 'listItem' && typeof node.checked === 'boolean') out.add('task list item');
    node.children?.forEach(c => unsupported(c, out));
}

const strings = corpus();

// The corpus loops parse 10k+ strings; shared CI runners need far more than the 5 s default.
const CORPUS = { timeout: 60_000 };

describe('markdown corpus', CORPUS, () => {
    it('is the real thing', () => {
        expect(strings.length).toBeGreaterThan(10000);
        expect(strings.some(s => s.includes('**'))).toBe(true);
        expect(strings.some(s => /^> /m.test(s))).toBe(true);
        expect(strings.some(s => /^- /m.test(s))).toBe(true);
        expect(strings.some(s => /^\d+\. /m.test(s))).toBe(true);
        expect(strings.some(s => /^\|.*\|$/m.test(s))).toBe(true);
    });

    it('uses only constructs the renderer implements', () => {
        const bad = new Map<string, string>();
        for (const s of strings) {
            const kinds = new Set<string>();
            unsupported(parser.parse(s) as MdNode, kinds);
            for (const k of kinds) if (!bad.has(k)) bad.set(k, s.slice(0, 160));
        }
        // A failure names the construct and a string that uses it: implement it in src/ui/markdown or change the text.
        expect([...bad.entries()]).toEqual([]);
    });
});

const Part = (tag: string, className: string) => ({ children }: { children?: unknown }) => createElement(tag, { className }, children as never);
const custom = { p: Part('div', 'line'), li: Part('li', 'item'), blockquote: Part('div', 'extra') };

const html = (source: string, components?: typeof custom) => renderToStaticMarkup(createElement(Markdown, { components }, source));
const reference = (source: string, components?: typeof custom) =>
    renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], components }, source));

describe('Markdown renders what react-markdown rendered', CORPUS, () => {
    it('matches on every string of the corpus', () => {
        const diffs: string[] = [];
        for (const s of strings) {
            if (html(s) !== reference(s)) diffs.push(JSON.stringify(s.slice(0, 200)));
            if (diffs.length >= 5) break;
        }
        expect(diffs).toEqual([]);
    });

    it('matches with the element overrides the sheets use', () => {
        const diffs: string[] = [];
        for (const s of strings) {
            if (!/[*_>|]|^\d+\. |^- /m.test(s)) continue;
            if (html(s, custom) !== reference(s, custom)) diffs.push(JSON.stringify(s.slice(0, 200)));
            if (diffs.length >= 5) break;
        }
        expect(diffs).toEqual([]);
    });

    const cases = [
        '**bold** and _em_ and *em* and __strong__',
        '***both*** and **_nested_** and *a **b** c*',
        'snake_case_word and 2*3*4 and a * b * c',
        '**Name.** _Hit:_ 1d8+3 Slashing damage.',
        'line one\nline two\n   indented',
        'para\n\nother para',
        '- a\n- b\n- c',
        '* a\n* b',
        '- a\n\n- b',
        '- a\n  - nested\n  - more\n- b',
        '1. one\n2. two',
        '3. three\n4. four',
        'intro:\n- a\n- b',
        '> quote\n> more',
        '> **1. Healing**: x\n\n> **2. Swiftness**: y',
        '> a\nlazy',
        '| A | B |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |',
        'Table:\n\n| A | B |\n|---|---|\n| x | **y** |',
        '\\*not em\\* and \\_x\\_',
        '*unclosed and **unclosed',
        '',
        '   ',
    ];
    it.each(cases)('matches on %j', (source) => {
        expect(html(source)).toBe(reference(source));
        expect(html(source, custom)).toBe(reference(source, custom));
    });
});
