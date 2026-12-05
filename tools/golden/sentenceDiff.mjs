// Lists every changed sentence of the formatter corpus (old baseline -> current output), per activity and language.
//   npx tsx tools/golden/sentenceDiff.mjs [--lang en|es] [--md]
// Used to review `schema-v2` golden diffs and to generate docs/v2/schema-v2-en-changes.md.
import path from 'node:path';
import { GOLDEN_DIR, CORPUS_NAMES } from './corpora.mjs';
import { readGz, diffJson } from './lib/stable.mjs';
import { parseArgs, selectEntries } from './lib/run.mjs';

const argv = process.argv.slice(2);
const langArg = argv.includes('--lang') ? argv[argv.indexOf('--lang') + 1] : null;
const md = argv.includes('--md');
const all = argv.includes('--all');
const args = parseArgs(all ? ['--corpus', 'formatter'] : ['--corpus', 'formatter', '--only', 'debug-all-activities']);
void CORPUS_NAMES;

const { ctx, entries } = await selectEntries(args);
if (all) {
    // Every formatter file: unique changed sentence groups with how often they occur.
    const groups = new Map();
    for (const e of entries) {
        const baseline = JSON.parse(readGz(path.join(GOLDEN_DIR, e.file)));
        const current = JSON.parse(JSON.stringify(await e.compute(baseline)));
        for (const d of diffJson(baseline, current).diffs) {
            if (d.kind !== 'changed' || typeof d.oldValue !== 'string') continue;
            const lang = /(^|\.)es(\.|$|\[)/.test(d.path) ? 'es' : 'en';
            if (langArg && langArg !== lang) continue;
            const a = d.oldValue.split(/(?<=[.!?:])\s+(?=[_*A-Z0-9>])|\n\n+/).map(x => x.trim()).filter(Boolean);
            const b = d.newValue.split(/(?<=[.!?:])\s+(?=[_*A-Z0-9>])|\n\n+/).map(x => x.trim()).filter(Boolean);
            const removed = a.filter(x => !b.includes(x));
            const added = b.filter(x => !a.includes(x));
            const k = `${lang}\n- ${removed.join('\n- ')}\n+ ${added.join('\n+ ')}`;
            const g = groups.get(k) ?? { n: 0, where: `${e.file} ${d.path}` };
            g.n++;
            groups.set(k, g);
        }
    }
    for (const [k, g] of [...groups].sort()) console.log(`[${g.n}x] ${k}\n    e.g. ${g.where}`);
    console.log(`\n${groups.size} unique changed sentence group(s)`);
    process.exit(0);
}
const entry = entries.find(e => e.file === 'formatter/debug-all-activities.json.gz');
const baseline = JSON.parse(readGz(path.join(GOLDEN_DIR, entry.file)));
const current = JSON.parse(JSON.stringify(await entry.compute(baseline)));
const { debugAllActivities } = await import('./producer.mjs');
const ids = debugAllActivities(ctx).activities.map(a => a.id);

/** Sentences of a rendered mechanic text (headings, `_Label:_` runs and sentences end at ". "). */
const sentences = (t) => String(t).split(/(?<=[.!?:])\s+(?=[_*A-Z0-9>])|\n\n+/).map(s => s.trim()).filter(Boolean);

const rows = [];
const seen = new Set();
const record = (id, lang, o, n) => {
    const a = sentences(o);
    const b = sentences(n);
    const bs = new Set(b);
    const as = new Set(a);
    const removed = a.filter(s => !bs.has(s));
    const added = b.filter(s => !as.has(s));
    const k = `${id}|${lang}|${removed.join('~')}|${added.join('~')}`;
    if (seen.has(k) || (removed.length === 0 && added.length === 0)) return;
    seen.add(k);
    rows.push({ id, lang, removed, added });
};
const walk = (id, lang, o, n) => {
    if (typeof o === 'string' && typeof n === 'string') { if (o !== n) record(id, lang, o, n); return; }
    if (o && n && typeof o === 'object') for (const key of Object.keys(n)) walk(id, lang, o[key], n[key]);
};
current.activities.forEach((a, i) => {
    for (const lang of ['en', 'es']) if (!langArg || langArg === lang) walk(ids[i], lang, baseline.activities[i]?.[lang], a[lang]);
});

if (!md) {
    for (const r of rows) console.log(`${r.lang} ${r.id}\n  - ${r.removed.join('\n  - ')}\n  + ${r.added.join('\n  + ')}`);
    console.log(`\n${rows.length} changed sentence group(s)`);
} else {
    const byId = new Map();
    for (const r of rows) (byId.get(r.id) ?? byId.set(r.id, []).get(r.id)).push(r);
    for (const [id, rs] of byId) {
        console.log(`### ${id}\n`);
        for (const r of rs) {
            console.log(`- old: ${r.removed.join(' ') || '(none)'}\n  new: ${r.added.join(' ') || '(none)'}`);
        }
        console.log('');
    }
}
