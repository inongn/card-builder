/**
 * Keeps `locales/<lang>/mechanic.json` in step with a data migration (converted sites vanish, split payloads shift the
 * path-derived keys of the texts after them).
 *   npx tsx tools/codemods/mechanic-v2/rekey.ts snapshot <file.json> [lang]   before editing the data
 *   npx tsx tools/codemods/mechanic-v2/rekey.ts apply <file.json> [lang]      after editing the data
 *   npx tsx tools/codemods/mechanic-v2/rekey.ts translate <file.json> [lang]  [{ file, raw, text }]: translations of new text
 * `apply` gives every site that has no entry the translation its (unchanged) English text had in the same file before,
 * then drops the entries no site uses (orphans). Sites whose English text changed stay untranslated (i18n:check lists them).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAll } from '../../data-compiler/load.js';
import { collectMechanicSites, sourceHash } from '../../data-compiler/mechanicKeys.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
type Entry = { text: string; source: string };
type Table = { texts: Record<string, Entry>; labels: Record<string, Entry>; phrases: Record<string, string> };

const [mode, snapFile, lang = 'es'] = process.argv.slice(2);
const mechFile = path.join(ROOT, 'locales', lang, 'mechanic.json');
const table = JSON.parse(fs.readFileSync(mechFile, 'utf8')) as Table;
const sites = collectMechanicSites(loadAll(ROOT));
const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

if (mode === 'snapshot') {
    // file + trimmed English text -> translation
    const snap: Record<string, Entry> = {};
    for (const s of sites) {
        const e = (s.kind === 'label' ? table.labels : table.texts)[s.key];
        if (e) snap[`${s.kind}|${s.file}|${s.raw.trim()}`] = e;
    }
    fs.writeFileSync(snapFile, JSON.stringify(snap));
    console.log(`snapshot: ${Object.keys(snap).length} translated site(s)`);
} else if (mode === 'apply') {
    const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8')) as Record<string, Entry>;
    const texts: Record<string, Entry> = {};
    const labels: Record<string, Entry> = {};
    let carried = 0;
    let missing = 0;
    for (const s of sites) {
        const target = s.kind === 'label' ? labels : texts;
        const cur = (s.kind === 'label' ? table.labels : table.texts)[s.key];
        const old = snap[`${s.kind}|${s.file}|${s.raw.trim()}`];
        const hash = sourceHash(s.raw);
        if (cur && cur.source === hash) target[s.key] = cur;
        else if (old) { target[s.key] = { text: old.text, source: hash }; carried++; } else missing++;
    }
    const before = Object.keys(table.texts).length + Object.keys(table.labels).length;
    const out: Table = { texts: sorted(texts), labels: sorted(labels), phrases: table.phrases };
    fs.writeFileSync(mechFile, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`entries ${before} -> ${Object.keys(texts).length + Object.keys(labels).length} (re-keyed ${carried}, sites without translation ${missing})`);
} else if (mode === 'translate') {
    // <file.json>: [{ file, raw, text }] - the translation of the (new) text `raw` of `file`, wherever its key ended up
    const list = JSON.parse(fs.readFileSync(snapFile, 'utf8')) as Array<{ file: string; raw: string; text: string }>;
    let n = 0;
    for (const t of list) {
        const file = t.file.startsWith('data/') ? t.file : `data/${t.file}`;
        const hits = sites.filter(s => s.file === file && s.raw.trim() === t.raw.trim());
        if (hits.length === 0) throw new Error(`no site with that text in ${file}: ${t.raw}`);
        for (const s of hits) { (s.kind === 'label' ? table.labels : table.texts)[s.key] = { text: t.text, source: sourceHash(s.raw) }; n++; }
    }
    fs.writeFileSync(mechFile, `${JSON.stringify({ texts: sorted(table.texts), labels: sorted(table.labels), phrases: table.phrases }, null, 2)}\n`);
    console.log(`translated ${n} site(s)`);
} else {
    console.error('usage: rekey.ts snapshot|apply|translate <file.json> [lang]');
    process.exitCode = 2;
}
