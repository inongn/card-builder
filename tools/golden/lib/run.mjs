import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCorpora, CORPUS_NAMES } from '../corpora.mjs';

export function parseArgs(argv) {
    const args = { only: null, corpus: null, rest: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--only') args.only = argv[++i];
        else if (a.startsWith('--only=')) args.only = a.slice(7);
        else if (a === '--corpus') args.corpus = argv[++i];
        else if (a.startsWith('--corpus=')) args.corpus = a.slice(9);
        else args.rest.push(a);
    }
    if (args.corpus && !CORPUS_NAMES.includes(args.corpus)) {
        console.error(`Unknown corpus "${args.corpus}". Known: ${CORPUS_NAMES.join(', ')}`);
        process.exit(2);
    }
    return args;
}

/** Returns { producer, entries: [{corpus, file, compute}] } filtered by --corpus / --only. */
export async function selectEntries(args) {
    // GOLDEN_PRODUCER=<path to module> checks another producer without touching producer.mjs.
    const P = process.env.GOLDEN_PRODUCER
        ? await import(pathToFileURL(path.resolve(process.env.GOLDEN_PRODUCER)).href)
        : await import('../producer.mjs');
    const ctx = await P.init();
    const all = await buildCorpora(P, ctx);
    const entries = [];
    for (const name of CORPUS_NAMES) {
        if (args.corpus && args.corpus !== name) continue;
        for (const e of all[name]) {
            if (args.only && !e.file.includes(args.only)) continue;
            entries.push({ corpus: name, ...e });
        }
    }
    return { producer: P, ctx, entries };
}
