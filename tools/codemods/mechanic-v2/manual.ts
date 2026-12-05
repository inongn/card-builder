/**
 * Manual conversions of the mechanic-v2 migration: sites the dry-run parsers cannot match exactly (normalized wording,
 * compound sentences split into several payloads). Each entry names the file and the exact original text of one free-text
 * site and what replaces the object that owns it:
 *   - a payload (`to` is one payload object, or a list when the sentence is split into several payloads),
 *   - a trigger (`kind: 'trigger'`),
 *   - a block patch (`kind: 'patch'`: `remove` keys are replaced by the `to` entries).
 *   npx tsx tools/codemods/mechanic-v2/manual.ts [--dry] conversions/<file>.json
 * The edit is a text splice of exactly the replaced node (like write.ts), so comments and formatting survive.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMap, isSeq, type Document, type Node, type YAMLMap } from 'yaml';
import { loadAll } from '../../data-compiler/load.js';
import { blockYaml, columnOf, patchBlockEdit, replaceEdit, type Edit } from './write.js';
import { collectSites } from './sites.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

type Obj = Record<string, unknown>;
export interface Conversion {
    file: string;
    /** Exact original text of the site (the `text` of the owning object, or `trigger.text`). */
    text: string;
    /** Which occurrence when the text repeats inside the file (0-based). */
    nth?: number;
    kind?: 'payload' | 'trigger' | 'patch';
    /** payload/trigger: the replacement(s). patch: the entries added. */
    to: Obj | Obj[];
    /** patch: the keys of the block removed (default `['text']`). */
    remove?: string[];
}

/** Replaces a payload map by one or several payload maps (a single map under a key becomes a sequence). */
function payloadEdit(doc: Document, src: string, p: Array<string | number>, items: Obj[]): Edit[] {
    if (items.length === 1) return replaceEdit(doc, src, p, items[0]);
    const node = doc.getIn(p, true) as YAMLMap;
    if (!isMap(node)) throw new Error(`not a map: ${p.join('.')}`);
    if (node.flow) throw new Error(`flow map not supported: ${p.join('.')}`);
    const parent = doc.getIn(p.slice(0, -1), true);
    const inSeq = typeof p[p.length - 1] === 'number' && isSeq(parent);
    const r = node.range!;
    const last = node.items[node.items.length - 1];
    const end = (last.value as Node | null)?.range?.[1] ?? r[1];
    const col = columnOf(src, r[0]);
    if (inSeq) {
        const text = items.map((it, i) => (i === 0 ? '' : `\n${' '.repeat(col - 2)}- `) + blockYaml(it, col)).join('');
        return [{ start: r[0], end, text }];
    }
    // single map under a key: becomes a sequence at the same indentation
    const text = items.map((it, i) => (i === 0 ? '- ' : `\n${' '.repeat(col)}- `) + blockYaml(it, col + 2)).join('');
    return [{ start: r[0], end, text }];
}

export function applyConversions(list: Conversion[], root = ROOT, dry = false): number {
    const { sites } = collectSites(root);
    const loaded = new Map(loadAll(root).map(f => [f.file, f]));
    const edits = new Map<string, Edit[]>();
    for (const c of list) {
        const file = c.file.startsWith('data/') ? c.file : `data/${c.file}`;
        const f = loaded.get(file);
        if (!f) throw new Error(`no such file: ${file}`);
        const kind = c.kind ?? 'payload';
        const wantTrigger = kind === 'trigger';
        const cands = sites.filter(s => s.file === file && s.original === c.text
            && (wantTrigger ? s.kind === 'trigger-text' : s.kind !== 'trigger-text'));
        const site = cands[c.nth ?? 0];
        if (!site) throw new Error(`site not found in ${file}: ${JSON.stringify(c.text)} (${cands.length} candidate(s))`);
        const doc = f.doc as Document;
        const dp = site.docPath.slice(0, -1);
        const out = edits.get(file) ?? [];
        if (kind === 'trigger') out.push(...replaceEdit(doc, f.content, dp, c.to as Obj));
        else if (kind === 'patch') {
            const remove = c.remove ?? ['text'];
            out.push(...patchBlockEdit(doc, f.content, dp, remove, c.to as Obj));
        } else out.push(...payloadEdit(doc, f.content, dp, Array.isArray(c.to) ? c.to : [c.to]));
        edits.set(file, out);
    }
    for (const [file, es] of edits) {
        let src = loaded.get(file)!.content;
        for (const e of es.sort((a, b) => b.start - a.start)) src = src.slice(0, e.start) + e.text + src.slice(e.end);
        if (!dry) fs.writeFileSync(path.join(root, file), src);
    }
    return list.length;
}

function main(): void {
    const args = process.argv.slice(2);
    const dry = args.includes('--dry');
    const file = args.find(a => !a.startsWith('--'));
    if (!file) { console.error('usage: manual.ts [--dry] <conversions.json>'); process.exitCode = 2; return; }
    const list = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')) as Conversion[];
    console.log(`${dry ? 'would apply' : 'applied'} ${applyConversions(list, ROOT, dry)} conversion(s)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
