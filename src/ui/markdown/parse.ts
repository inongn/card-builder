/**
 * A small Markdown parser for the constructs the game data, the locale files and the mechanic formatter produce:
 *
 *   blocks   paragraph, blockquote (`> `), bullet list (`- ` / `* `), ordered list (`1. `), GFM table
 *   inlines  text, strong (`**` / `__`), emphasis (`*` / `_`), backslash escapes
 *
 * It follows CommonMark for these (delimiter-run flanking rules for emphasis, list item content indentation, lazy
 * continuation, loose/tight lists). Anything else is plain text; `tests/unit/ui/markdown.test.ts` keeps the supported
 * set honest by parsing the whole corpus with a full parser and failing on any other construct.
 */

export type Inline = string | { kind: 'strong' | 'em'; children: Inline[] };

export type Align = 'left' | 'right' | 'center' | null;

export type Block =
    | { kind: 'p'; children: Inline[] }
    | { kind: 'blockquote'; children: Block[] }
    | { kind: 'list'; ordered: boolean; start: number; loose: boolean; items: { children: Block[] }[] }
    | { kind: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] };

// ── Inline ───────────────────────────────────────────────────────────────────

const ESCAPABLE = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
const isWhitespace = (c: string | undefined) => c === undefined || c === '' || /\s/u.test(c);
const isPunct = (c: string | undefined) => c !== undefined && c !== '' && /[\p{P}\p{S}]/u.test(c);

interface Delim { kind: 'delim'; char: string; count: number; orig: number; canOpen: boolean; canClose: boolean }
type Token = Inline | Delim;

const isDelim = (t: Token): t is Delim => typeof t === 'object' && t.kind === 'delim';

function tokenize(text: string): Token[] {
    const tokens: Token[] = [];
    let buf = '';
    const flush = () => { if (buf) { tokens.push(buf); buf = ''; } };
    for (let i = 0; i < text.length;) {
        const c = text[i];
        if (c === '\\' && i + 1 < text.length && ESCAPABLE.test(text[i + 1])) { buf += text[i + 1]; i += 2; continue; }
        if (c === '*' || c === '_') {
            let j = i;
            while (text[j] === c) j++;
            const before = i === 0 ? undefined : String.fromCodePoint(text.codePointAt(i - 1) ?? 32);
            const after = j >= text.length ? undefined : String.fromCodePoint(text.codePointAt(j) ?? 32);
            const left = !isWhitespace(after) && (!isPunct(after) || isWhitespace(before) || isPunct(before));
            const right = !isWhitespace(before) && (!isPunct(before) || isWhitespace(after) || isPunct(after));
            flush();
            tokens.push({
                kind: 'delim', char: c, count: j - i, orig: j - i,
                canOpen: c === '*' ? left : left && (!right || isPunct(before)),
                canClose: c === '*' ? right : right && (!left || isPunct(after)),
            });
            i = j;
            continue;
        }
        buf += c;
        i++;
    }
    flush();
    return tokens;
}

const literal = (t: Token): Inline => (isDelim(t) ? t.char.repeat(t.count) : t);

function mergeText(items: Inline[]): Inline[] {
    const out: Inline[] = [];
    for (const it of items) {
        if (it === '') continue;
        const last = out[out.length - 1];
        if (typeof it === 'string' && typeof last === 'string') out[out.length - 1] = last + it;
        else out.push(it);
    }
    return out;
}

/** CommonMark "process emphasis": pairs delimiter runs into strong/em nodes. */
function processEmphasis(tokens: Token[]): Token[] {
    let closer = 0;
    while (closer < tokens.length) {
        const cl = tokens[closer];
        if (!isDelim(cl) || !cl.canClose || cl.count === 0) { closer++; continue; }
        let opener = closer - 1;
        for (; opener >= 0; opener--) {
            const op = tokens[opener];
            if (!isDelim(op) || op.char !== cl.char || !op.canOpen || op.count === 0) continue;
            const rule3 = (op.canClose || cl.canOpen) && (op.orig + cl.orig) % 3 === 0 && !(op.orig % 3 === 0 && cl.orig % 3 === 0);
            if (!rule3) break;
        }
        if (opener < 0) { closer++; continue; }
        const op = tokens[opener] as Delim;
        const use = op.count >= 2 && cl.count >= 2 ? 2 : 1;
        const inner = mergeText(tokens.slice(opener + 1, closer).map(literal));
        op.count -= use;
        cl.count -= use;
        tokens.splice(opener + 1, closer - opener - 1, { kind: use === 2 ? 'strong' : 'em', children: inner });
        closer = opener + 2; // just past the new node: the same closer again when it has delimiters left
    }
    return tokens;
}

/** Inline content of a paragraph or table cell. Soft line breaks keep their `\n`; line indentation is stripped. */
export function parseInline(raw: string): Inline[] {
    const lines = raw.split('\n');
    const text = lines.map((l, i) => {
        const stripped = i === 0 ? l : l.replace(/^[ \t]+/, '');
        return i < lines.length - 1 ? stripped.replace(/[ \t]+$/, '') : stripped;
    }).join('\n').replace(/^[ \t]+|[ \t]+$/g, '');
    return mergeText(processEmphasis(tokenize(text)).map(literal));
}

// ── Blocks ───────────────────────────────────────────────────────────────────

const BLOCKQUOTE = /^ {0,3}>/;
const BULLET = /^( {0,3})([-*+])( +|$)/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])( +|$)/;
const DELIMITER_ROW = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

interface Marker { ordered: boolean; char: string; start: number; indent: number; blankFirst: boolean }

function listMarker(line: string): Marker | null {
    const bullet = BULLET.exec(line);
    const ordered = bullet ? null : ORDERED.exec(line);
    const m = bullet ?? ordered;
    if (!m) return null;
    const lead = m[1].length;
    const markerWidth = ordered ? m[2].length + 1 : 1;
    const spaces = ordered ? m[4] : m[3];
    const blankFirst = line.slice(lead + markerWidth).trim() === '';
    // 1-4 spaces after the marker belong to it; 5 or more means indented code inside the item, so only 1 does.
    const gap = blankFirst || spaces.length > 4 ? 1 : spaces.length;
    return {
        ordered: !!ordered, char: ordered ? m[3] : m[2], start: ordered ? parseInt(m[2], 10) : 1,
        indent: lead + markerWidth + gap, blankFirst,
    };
}

const isBlank = (l: string) => l.trim() === '';

/** True when `line` begins a block that may interrupt a paragraph. */
function interruptsParagraph(line: string): boolean {
    if (BLOCKQUOTE.test(line)) return true;
    const m = listMarker(line);
    // A list can interrupt a paragraph only when its first item is not empty, and an ordered one only when it starts at 1.
    return !!m && !m.blankFirst && (!m.ordered || m.start === 1);
}

function splitRow(line: string): string[] {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    const cells: string[] = [];
    let cur = '';
    for (let i = 0; i < s.length; i++) {
        if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; } else if (s[i] === '|') { cells.push(cur.trim()); cur = ''; } else cur += s[i];
    }
    cells.push(cur.trim());
    return cells;
}

function parseAlign(cell: string): Align {
    const l = cell.startsWith(':'), r = cell.endsWith(':');
    return l && r ? 'center' : l ? 'left' : r ? 'right' : null;
}

interface Positioned { block: Block; start: number; end: number }

/** A list starting at `lines[i]`; returns it and the index of the first line after it. */
function parseList(lines: string[], from: number, marker: Marker): { block: Block; next: number } {
    const items: { children: Block[] }[] = [];
    let i = from;
    let spread = false;
    while (i < lines.length) {
        const m = listMarker(lines[i]);
        if (!m || m.ordered !== marker.ordered || m.char !== marker.char) break;
        const itemLines = [lines[i].slice(m.indent)];
        i++;
        let blanks = 0;
        while (i < lines.length) {
            const l = lines[i];
            if (isBlank(l)) {
                if (m.blankFirst && itemLines.length === 1) break; // an item that starts with a blank line cannot continue past one
                blanks++;
                i++;
                continue;
            }
            const lead = l.length - l.trimStart().length;
            if (lead >= m.indent) {
                for (; blanks > 0; blanks--) itemLines.push('');
                itemLines.push(l.slice(m.indent));
                i++;
            } else if (blanks === 0 && !isBlank(itemLines[itemLines.length - 1]) && !interruptsParagraph(l) && !listMarker(l)) {
                itemLines.push(l.trimStart()); // lazy continuation of the item's paragraph
                i++;
            } else break;
        }
        const positioned = parsePositioned(itemLines);
        if (positioned.some((p, k) => k > 0 && p.start > positioned[k - 1].end + 1)) spread = true; // blank line between children
        items.push({ children: positioned.map(p => p.block) });
        const next = i < lines.length ? listMarker(lines[i]) : null;
        if (blanks > 0 && next && next.ordered === marker.ordered && next.char === marker.char) spread = true; // blank line between items
    }
    return { block: { kind: 'list', ordered: marker.ordered, start: marker.start, loose: spread, items }, next: i };
}

function parsePositioned(lines: string[]): Positioned[] {
    const out: Positioned[] = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (isBlank(line)) { i++; continue; }
        const start = i;

        if (BLOCKQUOTE.test(line)) {
            const inner: string[] = [];
            while (i < lines.length && !isBlank(lines[i])) {
                if (BLOCKQUOTE.test(lines[i])) inner.push(lines[i].replace(/^ {0,3}> ?/, ''));
                else if (inner.length > 0 && !isBlank(inner[inner.length - 1]) && !interruptsParagraph(lines[i])) inner.push(lines[i]); // lazy continuation
                else break;
                i++;
            }
            out.push({ block: { kind: 'blockquote', children: parseBlocks(inner) }, start, end: i - 1 });
            continue;
        }

        const marker = listMarker(line);
        if (marker) {
            const { block, next } = parseList(lines, i, marker);
            i = next;
            let end = i - 1;
            while (end > start && isBlank(lines[end])) end--;
            out.push({ block, start, end });
            continue;
        }

        // GFM table: a header row immediately followed by a delimiter row with as many cells.
        if (line.includes('|') && i + 1 < lines.length && DELIMITER_ROW.test(lines[i + 1]) && lines[i + 1].includes('-')) {
            const head = splitRow(line);
            const delim = splitRow(lines[i + 1]);
            if (head.length === delim.length) {
                const rows: Inline[][][] = [];
                i += 2;
                while (i < lines.length && !isBlank(lines[i]) && !BLOCKQUOTE.test(lines[i])) {
                    const cells = splitRow(lines[i]);
                    while (cells.length < head.length) cells.push('');
                    rows.push(cells.slice(0, head.length).map(parseInline));
                    i++;
                }
                out.push({ block: { kind: 'table', align: delim.map(parseAlign), head: head.map(parseInline), rows }, start, end: i - 1 });
                continue;
            }
        }

        const para = [line];
        i++;
        while (i < lines.length && !isBlank(lines[i]) && !interruptsParagraph(lines[i])) { para.push(lines[i]); i++; }
        out.push({ block: { kind: 'p', children: parseInline(para.join('\n')) }, start, end: i - 1 });
    }
    return out;
}

export function parseBlocks(lines: string[]): Block[] {
    return parsePositioned(lines).map(p => p.block);
}

export function parseMarkdown(source: string): Block[] {
    return parseBlocks(source.replace(/\r\n?/g, '\n').split('\n'));
}
