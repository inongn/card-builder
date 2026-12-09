// Writes the golden baseline: tests/golden/<corpus>/....json.gz
//   node tools/golden/generate.mjs [--corpus engine|formatter|play|builder|codec] [--only <substring>]
// Without filters, stale baseline files of the regenerated corpora are removed.

import fs from 'node:fs';
import path from 'node:path';
import { GOLDEN_DIR, CORPUS_NAMES } from './corpora.mjs';
import { serialize, writeGz, walkFiles } from './lib/stable.mjs';
import { parseArgs, selectEntries } from './lib/run.mjs';

const args = parseArgs(process.argv.slice(2));
const t0 = Date.now();
const { producer, entries } = await selectEntries(args);

const sizes = {};
let n = 0;
for (const e of entries) {
    const data = await e.compute(null);
    const json = serialize(data);
    const bytes = writeGz(path.join(GOLDEN_DIR, e.file), json);
    sizes[e.corpus] = sizes[e.corpus] || { files: 0, rawBytes: 0, gzBytes: 0 };
    sizes[e.corpus].files++;
    sizes[e.corpus].rawBytes += Buffer.byteLength(json);
    sizes[e.corpus].gzBytes += bytes;
    if (++n % 25 === 0) console.log(`  ${n}/${entries.length} ...`);
}

if (!args.only) {
    const keep = new Set(entries.map(e => e.file));
    const corpora = args.corpus ? [args.corpus] : CORPUS_NAMES;
    for (const c of corpora) {
        for (const rel of walkFiles(path.join(GOLDEN_DIR, c))) {
            const f = `${c}/${rel}`;
            if (!keep.has(f)) {
                fs.unlinkSync(path.join(GOLDEN_DIR, f));
                console.log(`removed stale ${f}`);
            }
        }
    }
}

// Metadata about the baseline (no timestamps, so regeneration is byte-identical).
if (!args.only && !args.corpus) {
    const manifest = {
        producer: producer.name,
        node: process.version,
        note: 'codec baseline strings depend on the zlib build bundled with this Node version',
        corpora: sizes
    };
    fs.writeFileSync(path.join(GOLDEN_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

let totalGz = 0;
for (const [c, s] of Object.entries(sizes)) {
    totalGz += s.gzBytes;
    console.log(`${c.padEnd(10)} ${String(s.files).padStart(4)} files  raw ${(s.rawBytes / 1e6).toFixed(2)} MB  gz ${(s.gzBytes / 1e6).toFixed(2)} MB`);
}
console.log(`total gz ${(totalGz / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
