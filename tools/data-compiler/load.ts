import fs from 'node:fs';
import path from 'node:path';
import { LineCounter, parseDocument } from 'yaml';
import type { DbNode, LoadedFile } from './types.js';

export type LoadCache = Map<string, LoadedFile>;

/** Same walk as the old scripts/bundleData.js: `fs.readdirSync` order, depth-first (data/schema skipped). */
export function listYamlFiles(dataDir: string): string[] {
    const out: string[] = [];
    const walk = (dir: string): void => {
        for (const entry of fs.readdirSync(dir)) {
            const full = path.join(dir, entry);
            if (fs.statSync(full).isDirectory()) {
                if (dir === dataDir && entry === 'schema') continue;
                walk(full);
            } else if (entry.endsWith('.yml') || entry.endsWith('.yaml')) {
                out.push(full);
            }
        }
    };
    walk(dataDir);
    return out;
}

export function loadFile(root: string, abs: string, content: string): LoadedFile {
    const lineCounter = new LineCounter();
    const doc = parseDocument(content, { lineCounter, merge: true });
    const file = path.relative(root, abs).split(path.sep).join('/');
    let node: DbNode | undefined;
    const parsedOk = doc.errors.length === 0;
    if (parsedOk) {
        const data = doc.toJS() as unknown;
        if (data && typeof data === 'object') {
            const obj = data as Record<string, unknown>;
            if (!obj.id) obj.id = path.basename(abs).replace(/\.(yml|yaml)$/, '');
            node = obj as DbNode;
        }
    }
    return { abs, file, content, doc, lineCounter, node, parsedOk };
}

/** Load every data file; unchanged files (same content) are reused from `cache`. */
export function loadAll(root: string, cache?: LoadCache): LoadedFile[] {
    const files = listYamlFiles(path.join(root, 'data'));
    const out: LoadedFile[] = [];
    const seen = new Set<string>();
    for (const abs of files) {
        const content = fs.readFileSync(abs, 'utf8');
        const hit = cache?.get(abs);
        const lf = hit && hit.content === content ? hit : loadFile(root, abs, content);
        cache?.set(abs, lf);
        seen.add(abs);
        out.push(lf);
    }
    if (cache) for (const k of [...cache.keys()]) if (!seen.has(k)) cache.delete(k);
    return out;
}

/** 1-based line of the deepest existing YAML node along `p`; 0 if the doc has none. */
export function lineAt(f: LoadedFile, p: ReadonlyArray<string | number>): number {
    for (let n = p.length; n >= 0; n--) {
        const node = f.doc.getIn(p.slice(0, n) as (string | number)[], true) as { range?: [number, number, number] } | undefined | null;
        if (node && node.range) return f.lineCounter.linePos(node.range[0]).line;
    }
    return 0;
}
