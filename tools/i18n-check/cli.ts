// npm run i18n:check [-- --update-known] [-- --verbose]
//
// Compares every locale against English across the five locale files and reports, per file,
//   missing  keys English has and the locale lacks, or (data / mechanic) still carries the English text
//            (fails the run unless listed in known-gaps.json)
//   orphan   keys the locale has and English lacks    (informational; delete or fix them)
//   stale    known-gaps.json entries that are no longer gaps (informational)
//
// English `data.json` and `mechanic.json` are derived from the YAML (tools/data-compiler/locale.ts);
// `ui.json` and `terms.json` are authored. Terms kinds that exist only in a translation (action names,
// statblock traits, limit words, ...) are checked against the data instead: an id/name that no longer
// exists in the YAML is an orphan.
import fs from 'node:fs';
import path from 'node:path';
import { compileData, DEFAULT_ROOT } from '../data-compiler/index.js';
import { extractEnglishLocale } from '../data-compiler/locale.js';
import { sourceHash } from '../data-compiler/mechanicKeys.js';

const ROOT = DEFAULT_ROOT;
const SOURCE = 'en';
const KNOWN_FILE = path.join(ROOT, 'tools/i18n-check/known-gaps.json');
const args = new Set(process.argv.slice(2));

type Json = Record<string, unknown>;
const readJson = (file: string): Json | null => {
    const abs = path.join(ROOT, file);
    return fs.existsSync(abs) ? (JSON.parse(fs.readFileSync(abs, 'utf8')) as Json) : null;
};

/** Dotted leaf keys of a nested object (arrays and primitives are leaves). */
function flatten(obj: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
    } else if (prefix) out[prefix] = obj;
    return out;
}

interface Report { file: string; missing: string[]; orphan: string[]; note?: string }

function diffKeys(file: string, source: Iterable<string>, target: Iterable<string>): Report {
    const s = new Set(source);
    const t = new Set(target);
    return { file, missing: [...s].filter(k => !t.has(k)).sort(), orphan: [...t].filter(k => !s.has(k)).sort() };
}

const langs = fs.readdirSync(path.join(ROOT, 'locales'))
    .filter(d => fs.statSync(path.join(ROOT, 'locales', d)).isDirectory() && d !== SOURCE).sort();

const compiled = compileData({ root: ROOT });
const english = extractEnglishLocale(compiled.files);

/** Names of statblock traits and ids of statblock entries in the YAML (what terms-only kinds key on). */
function statblockKeys(): { traitNames: Set<string>; entryIds: Set<string> } {
    const traitNames = new Set<string>();
    const entryIds = new Set<string>();
    const seen = new Set<unknown>();
    const walk = (x: unknown): void => {
        if (!x || typeof x !== 'object' || seen.has(x)) return;
        seen.add(x);
        if (Array.isArray(x)) { x.forEach(walk); return; }
        const o = x as Json;
        if (o.size && Array.isArray(o.traits)) for (const t of o.traits as Json[]) if (typeof t?.name === 'string') traitNames.add(t.name);
        for (const sec of ['actions', 'bonusActions', 'reactions']) {
            if (o.size && Array.isArray(o[sec])) for (const e of o[sec] as Json[]) if (typeof e?.id === 'string') entryIds.add(e.id);
        }
        Object.values(o).forEach(walk);
    };
    walk(compiled.db);
    return { traitNames, entryIds };
}
const sb = statblockKeys();

const reports: Record<string, Report[]> = {};
for (const lang of langs) {
    const rs: Report[] = [];

    // ui.json
    const enUi = readJson(`locales/${SOURCE}/ui.json`) ?? {};
    const ui = readJson(`locales/${lang}/ui.json`);
    rs.push(ui ? diffKeys('ui.json', Object.keys(flatten(enUi)), Object.keys(flatten(ui))) : { file: 'ui.json', missing: Object.keys(flatten(enUi)).sort(), orphan: [] });

    // data.json: `<id>.<field>`
    const dataKeys = (d: Json): string[] => Object.entries(d).flatMap(([id, e]) => Object.keys((e ?? {}) as Json).map(f => `${id}.${f}`));
    const esData = readJson(`locales/${lang}/data.json`) ?? {};
    const dr = diffKeys('data.json', dataKeys(english.data as Json), dataKeys(esData));
    const untranslated = Object.entries(english.data).flatMap(([id, e]) => Object.entries(e)
        .filter(([f, v]) => ((esData[id] ?? {}) as Json)[f] === v).map(([f]) => `${id}.${f}`));
    // The Spanish file is scaffolded from English: a field still identical to English is untranslated.
    dr.missing = [...new Set([...dr.missing, ...untranslated])].sort();
    rs.push(dr);

    // mechanic.json: texts and labels keyed by the stable key of each free text (`<topNodeId>/<activityId>:<json path>`),
    // each `{ text, source }` where `source` is the hash of the English text it translates. A site with no entry, an entry equal
    // to its English text, or an entry whose source hash no longer matches the English text (edited since) is reported as missing
    // (the last as `<key> [stale]`). `phrases` has no English counterpart.
    const mech = readJson(`locales/${lang}/mechanic.json`) ?? {};
    const keyed = (kind: 'text' | 'label', file: string, entries: Json): Report => {
        const sites = english.mechanic.sites.filter(s => s.kind === kind);
        const r: Report = { file, missing: [], orphan: [] };
        const known = new Set(sites.map(s => s.key));
        for (const s of sites) {
            const e = entries[s.key] as { text?: string; source?: string } | undefined;
            if (!e || !e.text || e.text === s.raw.trim()) r.missing.push(s.key);
            else if (e.source !== sourceHash(s.raw)) r.missing.push(`${s.key} [stale]`);
        }
        r.orphan = Object.keys(entries).filter(k => !known.has(k)).sort();
        r.missing.sort();
        return r;
    };
    const mt = keyed('text', 'mechanic.json texts', (mech.texts ?? {}) as Json);
    const ml = keyed('label', 'mechanic.json labels', (mech.labels ?? {}) as Json);
    ml.note = `${Object.keys((mech.phrases ?? {}) as Json).length} phrase(s) (exact-match fragments, no English key)`;
    rs.push(mt, ml);

    // terms.json
    const enTerms = readJson(`locales/${SOURCE}/terms.json`) ?? {};
    const terms = readJson(`locales/${lang}/terms.json`) ?? {};
    const tr: Report = { file: 'terms.json', missing: [], orphan: [] };
    for (const kind of Object.keys(enTerms)) {
        const d = diffKeys(kind, Object.keys((enTerms[kind] ?? {}) as Json), Object.keys((terms[kind] ?? {}) as Json));
        tr.missing.push(...d.missing.map(k => `${kind}.${k}`));
        tr.orphan.push(...d.orphan.map(k => `${kind}.${k}`));
    }
    const dataBacked: Record<string, Set<string>> = { actionNames: sb.entryIds, statblockTraits: sb.traitNames };
    const only: string[] = [];
    for (const kind of Object.keys(terms)) {
        if (kind in enTerms) continue;
        only.push(kind);
        const known = dataBacked[kind];
        if (known) tr.orphan.push(...Object.keys(terms[kind] as Json).filter(k => !known.has(k)).map(k => `${kind}.${k}`));
    }
    tr.note = `${only.length} translation-only kind(s): ${only.join(', ')}`;
    rs.push(tr);

    reports[lang] = rs;
}

const known: Record<string, Record<string, string[]>> = fs.existsSync(KNOWN_FILE) ? JSON.parse(fs.readFileSync(KNOWN_FILE, 'utf8')) : {};

if (args.has('--update-known')) {
    const out: Record<string, Record<string, string[]>> = {};
    for (const [lang, rs] of Object.entries(reports)) {
        out[lang] = {};
        for (const r of rs) if (r.missing.length > 0) out[lang][r.file] = r.missing;
    }
    fs.writeFileSync(KNOWN_FILE, JSON.stringify(out, null, 2) + '\n');
    console.log(`wrote ${path.relative(ROOT, KNOWN_FILE)}`);
    process.exit(0);
}

const verbose = args.has('--verbose');
let failing = 0;
for (const [lang, rs] of Object.entries(reports)) {
    console.log(`\n${lang} (vs ${SOURCE})`);
    for (const r of rs) {
        const allowed = new Set(known[lang]?.[r.file] ?? []);
        const unexpected = r.missing.filter(k => !allowed.has(k));
        const stale = [...allowed].filter(k => !r.missing.includes(k));
        failing += unexpected.length;
        console.log(`  ${r.file.padEnd(22)} missing ${String(r.missing.length).padStart(4)} (${r.missing.length - unexpected.length} known, ${unexpected.length} new)`
            + `   orphan ${String(r.orphan.length).padStart(4)}   stale-known ${stale.length}${r.note ? `   [${r.note}]` : ''}`);
        for (const k of unexpected) console.log(`      MISSING ${k}`);
        if (verbose) {
            for (const k of r.orphan) console.log(`      orphan  ${k}`);
            for (const k of stale) console.log(`      stale   ${k}`);
        }
    }
}
if (failing > 0) {
    console.log(`\ni18n:check failed: ${failing} key(s) missing from a translation. Translate them, or (for an accepted gap) run \`npm run i18n:check -- --update-known\`.`);
    process.exit(1);
}
console.log('\ni18n:check ok');
