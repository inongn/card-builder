/**
 * Write mode of the mechanic-v2 codemod: applies the proposals of the given clusters to the YAML data.
 *   npx tsx tools/codemods/mechanic-v2/write.ts [--dry] <cluster>[,<cluster>...]   e.g. narrative-summary
 * Cluster names are those of parse.ts (`narrative-summary`, `duration`, `action`, `cast`, ...).
 *
 * The `yaml` Document API locates the nodes (ranges in the source); the edit itself is a text splice of exactly the
 * replaced node, so comments, folding and the rest of the file stay byte-identical.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMap, isScalar, stringify, type Document, type Node, type YAMLMap } from 'yaml';
import { loadAll } from '../../data-compiler/load.js';
import { analyze, type Cluster } from './parse.js';
import { collectSites, pathString } from './sites.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export interface Edit { start: number; end: number; text: string }

/** Block-style YAML of `value` for placing at `col` (the first line goes at the insertion point, the rest is indented). */
export function blockYaml(value: unknown, col: number): string {
    const lines = stringify(value, { indent: 2, lineWidth: 0 }).trimEnd().split('\n');
    return lines.map((l, i) => (i === 0 ? l : `${' '.repeat(col)}${l}`)).join('\n');
}

export const columnOf = (src: string, pos: number): number => pos - (src.lastIndexOf('\n', pos - 1) + 1);

/** Replaces the `remove` keys of a block map by the `add` entries (at the position of the first removed key). */
export function patchBlockEdit(doc: Document, src: string, blockPath: Array<string | number>, remove: string[], add: Record<string, unknown>): Edit[] {
    const map = doc.getIn(blockPath, true) as YAMLMap;
    if (!isMap(map)) throw new Error(`not a map: ${blockPath.join('.')}`);
    const pairs = map.items.filter(p => isScalar(p.key) && remove.includes(String(p.key.value)));
    const first = pairs[0];
    const kr = (first.key as Node).range!;
    const vr = (first.value as Node).range!;
    const col = columnOf(src, kr[0]);
    const text = Object.entries(add).map(([k, v]) => blockYaml({ [k]: v }, col)).join(`\n${' '.repeat(col)}`);
    const edits: Edit[] = [{ start: kr[0], end: vr[1], text }];
    for (const p of pairs.slice(1)) {
        const r0 = (p.key as Node).range![0];
        const r1 = (p.value as Node).range![1];
        edits.push({ start: src.lastIndexOf('\n', r0 - 1) + 1, end: src.indexOf('\n', r1) + 1, text: '' });
    }
    return edits;
}

/** Replaces the map at `p` (a payload or trigger) by `value`. */
export function replaceEdit(doc: Document, src: string, p: Array<string | number>, value: unknown): Edit[] {
    const node = doc.getIn(p, true) as YAMLMap;
    if (!isMap(node)) throw new Error(`not a map: ${p.join('.')}`);
    if (node.flow) throw new Error(`flow map not supported: ${p.join('.')}`);
    const r = node.range!;
    const last = node.items[node.items.length - 1];
    const end = (last.value as Node | null)?.range?.[1] ?? r[1];
    return [{ start: r[0], end, text: blockYaml(value, columnOf(src, r[0])) }];
}

export interface WriteResult { applied: number; files: string[] }

export function writeCluster(clusters: Cluster[], root = ROOT, dry = false): WriteResult {
    const { sites, spellIds } = collectSites(root);
    const loaded = new Map(loadAll(root).map(f => [f.file, f]));
    const edits = new Map<string, Edit[]>();
    let applied = 0;
    for (const site of sites) {
        const a = analyze(site, spellIds, pathString(site.path));
        const proposal = a.proposal;
        if (!proposal || !clusters.includes(a.cluster)) continue;
        const f = loaded.get(site.file)!;
        const doc = f.doc as Document;
        const dp = site.docPath.slice(0, -1);
        const list = edits.get(site.file) ?? [];
        if (proposal.op === 'patchBlock') list.push(...patchBlockEdit(doc, f.content, dp, proposal.remove, proposal.add));
        else list.push(...replaceEdit(doc, f.content, dp, proposal.with));
        edits.set(site.file, list);
        applied++;
    }
    for (const [file, list] of edits) {
        let src = loaded.get(file)!.content;
        for (const e of list.sort((x, y) => y.start - x.start)) src = src.slice(0, e.start) + e.text + src.slice(e.end);
        if (!dry) fs.writeFileSync(path.join(root, file), src);
    }
    return { applied, files: [...edits.keys()] };
}

function main(): void {
    const args = process.argv.slice(2);
    const dry = args.includes('--dry');
    const list = args.filter(a => !a.startsWith('--'))[0];
    if (!list) { console.error('usage: write.ts [--dry] <cluster>[,<cluster>...]'); process.exitCode = 2; return; }
    const r = writeCluster(list.split(',') as Cluster[], ROOT, dry);
    console.log(`${dry ? 'would apply' : 'applied'} ${r.applied} proposal(s) in ${r.files.length} file(s)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
