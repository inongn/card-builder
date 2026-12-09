// Recomputes the corpora in memory and compares them with the committed baseline.
//   node tools/golden/check.mjs [--corpus engine|formatter|play|builder|codec] [--only <substring>]
// Exit code 1 on any non-allowed difference. See tests/golden/divergences.md for the allowlist.

import fs from 'node:fs';
import path from 'node:path';
import { GOLDEN_DIR, CORPUS_NAMES } from './corpora.mjs';
import { serialize, readGz, walkFiles, diffJson, brief, briefPair } from './lib/stable.mjs';
import { parseArgs, selectEntries } from './lib/run.mjs';

const MAX_SHOWN = Number(process.env.GOLDEN_MAX_SHOWN) || 20;
const args = parseArgs(process.argv.slice(2));
const t0 = Date.now();

function loadAllowlist() {
    const f = path.join(GOLDEN_DIR, 'allowed-diffs.json');
    if (!fs.existsSync(f)) return [];
    const list = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!Array.isArray(list)) throw new Error('allowed-diffs.json must be an array');
    return list.map((a, i) => {
        if (!a.file || !a.pathRegex || !a.reason) throw new Error(`allowed-diffs.json[${i}] needs file, pathRegex and reason`);
        const fileRe = new RegExp('^' + String(a.file).split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
        return { ...a, fileRe, pathRe: new RegExp(a.pathRegex), hits: 0 };
    });
}

const allow = loadAllowlist();
const isAllowed = (file, p) => {
    const rule = allow.find(a => a.fileRe.test(file) && a.pathRe.test(p));
    if (rule) rule.hits++;
    return rule || null;
};

const { producer, ctx, entries } = await selectEntries(args);

let failedFiles = 0;
let allowedDiffs = 0;
let ok = 0;
const problems = [];

for (const e of entries) {
    const full = path.join(GOLDEN_DIR, e.file);
    if (!fs.existsSync(full)) {
        failedFiles++;
        problems.push(`MISSING BASELINE  ${e.file}  (run npm run golden:generate if this file is new)`);
        continue;
    }
    const oldStr = readGz(full);
    const baseline = JSON.parse(oldStr);
    let data;
    try {
        data = await e.compute(baseline);
    } catch (err) {
        failedFiles++;
        problems.push(`COMPUTE ERROR     ${e.file}: ${err.stack || err.message}`);
        continue;
    }
    const newStr = serialize(data);
    if (newStr === oldStr) { ok++; continue; }

    const { diffs } = diffJson(baseline, JSON.parse(newStr));
    const failing = [];
    const allowedHere = [];
    for (const d of diffs) {
        (isAllowed(e.file, d.path) ? allowedHere : failing).push(d);
    }
    allowedDiffs += allowedHere.length;
    if (failing.length === 0) {
        ok++;
        problems.push(`ALLOWED          ${e.file}: ${allowedHere.length} difference(s) matched allowed-diffs.json`);
        continue;
    }
    failedFiles++;
    const lines = [`FAIL  ${e.file}: ${failing.length} difference(s)${allowedHere.length ? ` (+${allowedHere.length} allowed)` : ''}`];
    for (const d of failing.slice(0, MAX_SHOWN)) {
        if (d.kind === 'added') lines.push(`  + ${d.path}\n      new: ${brief(d.newValue)}`);
        else if (d.kind === 'removed') lines.push(`  - ${d.path}\n      old: ${brief(d.oldValue)}`);
        else {
            const [o, n] = briefPair(d.oldValue, d.newValue);
            lines.push(`  ~ ${d.path}\n      old: ${o}\n      new: ${n}`);
        }
    }
    if (failing.length > MAX_SHOWN) lines.push(`  ... and ${failing.length - MAX_SHOWN} more`);
    problems.push(lines.join('\n'));
}

// Baseline files that the producer no longer produces (only judged for unfiltered corpora).
if (!args.only) {
    const produced = new Set(entries.map(e => e.file));
    for (const c of args.corpus ? [args.corpus] : CORPUS_NAMES) {
        for (const rel of walkFiles(path.join(GOLDEN_DIR, c))) {
            const f = `${c}/${rel}`;
            if (!produced.has(f)) {
                failedFiles++;
                problems.push(`EXTRA BASELINE    ${f}  (no longer produced)`);
            }
        }
    }
}

for (const a of allow) {
    if (a.hits === 0 && !args.only && !args.corpus) problems.push(`NOTE unused allowlist entry: ${a.file} ${a.pathRegex}`);
}

for (const p of problems) console.log(p);
const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`\ngolden check (${producer.name}): ${entries.length} files, ${ok} identical, ${failedFiles} failing, ${allowedDiffs} allowed diffs, ${secs}s`);
process.exit(failedFiles ? 1 : 0);
