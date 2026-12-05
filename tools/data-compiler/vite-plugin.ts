import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { compileData, formatDiagnostic, hasErrors, serializeDb, type CompileResult } from './index.js';
import type { LoadCache } from './load.js';
import { extractEnglishLocale, serializeEnglishData } from './locale.js';

const VIRTUAL_ID = 'virtual:aspida/db';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const DEV_PATH = '__aspida/db.json';

const LOCALES_ID = 'virtual:aspida/locales';
const LOCALES_RESOLVED = '\0' + LOCALES_ID;
const DEV_LOCALES = '__aspida/locales/';
/** Runtime locale files per language (`ui.json` and `terms.json` are bundled statically). */
const LOCALE_FILES = ['data', 'mechanic'] as const;
/** The source language's `data.json` is derived from the YAML, not authored. */
const DERIVED_LANG = 'en';

/** Language folders under `locales/`. */
function localeLangs(root: string): string[] {
    const dir = path.join(root, 'locales');
    if (!fs.existsSync(dir)) return [DERIVED_LANG];
    const langs = fs.readdirSync(dir).filter(d => fs.statSync(path.join(dir, d)).isDirectory()).sort();
    return langs.includes(DERIVED_LANG) ? langs : [DERIVED_LANG, ...langs];
}

function printDiagnostics(result: CompileResult, log: (m: string) => void): void {
    for (const d of result.diagnostics) log(formatDiagnostic(d));
}

/**
 * Compiles data/**\/*.yml at build time. Exposes `virtual:aspida/db` (default export: URL of the
 * db JSON). Build: hashed asset, build fails on error diagnostics. Dev: served from a middleware,
 * recompiled on change, pushed to the client as the `aspida:data-update` HMR event.
 *
 * Also exposes `virtual:aspida/locales`: `{ [lang]: { data?: url, mechanic?: url } }`, the lazily fetched
 * locale files (hashed assets in builds). English `data` is derived from the YAML (see locale.ts); the other
 * files are the authored `locales/<lang>/{data,mechanic}.json`.
 */
export function aspidaData(): Plugin {
    let root = process.cwd();
    let base = '/';
    let isBuild = false;
    let assetRef = '';
    const cache: LoadCache = new Map();
    let json = '';
    let englishJson = '';
    let localeRefs: Record<string, Record<string, string>> = {};

    const compile = (): CompileResult => {
        const t0 = performance.now();
        const result = compileData({ root, cache });
        console.log(`[aspida] compiled ${result.db.length} nodes in ${(performance.now() - t0).toFixed(0)} ms`);
        return result;
    };

    return {
        name: 'aspida-data',

        configResolved(config) {
            root = config.root;
            base = config.base;
            isBuild = config.command === 'build';
        },

        resolveId(id) {
            if (id === LOCALES_ID) return LOCALES_RESOLVED;
            return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
        },

        load(id) {
            if (id === LOCALES_RESOLVED) {
                if (isBuild) {
                    const body = Object.entries(localeRefs)
                        .map(([lang, files]) => `${JSON.stringify(lang)}: {${Object.entries(files)
                            .map(([f, ref]) => `${JSON.stringify(f)}: import.meta.ROLLUP_FILE_URL_${ref}`).join(', ')}}`)
                        .join(', ');
                    return `export default {${body}};`;
                }
                const urls = Object.fromEntries(localeLangs(root).map(lang => [lang, Object.fromEntries(
                    LOCALE_FILES.filter(f => (lang === DERIVED_LANG && f === 'data') || fs.existsSync(path.join(root, 'locales', lang, `${f}.json`)))
                        .map(f => [f, `${base}${DEV_LOCALES}${lang}/${f}.json`]))]));
                return `export default ${JSON.stringify(urls)};`;
            }
            if (id !== RESOLVED_ID) return undefined;
            if (isBuild) return `export default import.meta.ROLLUP_FILE_URL_${assetRef};`;
            return `export default ${JSON.stringify(base + DEV_PATH)};`;
        },

        buildStart() {
            if (!isBuild) return;
            const result = compile();
            printDiagnostics(result, m => console.log(m));
            if (hasErrors(result)) {
                const n = result.diagnostics.filter(d => d.severity === 'error').length;
                this.error(`data compilation failed with ${n} error(s) (see above)`);
            }
            assetRef = this.emitFile({ type: 'asset', name: 'db.json', source: serializeDb(result.db) });
            localeRefs = {};
            for (const lang of localeLangs(root)) {
                localeRefs[lang] = {};
                for (const f of LOCALE_FILES) {
                    let source: string;
                    if (lang === DERIVED_LANG && f === 'data') source = serializeEnglishData(extractEnglishLocale(result.files));
                    else {
                        const file = path.join(root, 'locales', lang, `${f}.json`);
                        if (!fs.existsSync(file)) continue;
                        source = JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8')));
                    }
                    localeRefs[lang][f] = this.emitFile({ type: 'asset', name: `${lang}-${f}.json`, source });
                }
            }
        },

        configureServer(server: ViteDevServer) {
            const first = compile();
            json = serializeDb(first.db);
            englishJson = serializeEnglishData(extractEnglishLocale(first.files));
            const log0 = server.config.logger;
            for (const d of first.diagnostics) if (d.severity === 'error') log0.error(formatDiagnostic(d));
            const w0 = first.diagnostics.filter(d => d.severity === 'warning').length;
            if (w0 > 0) log0.warn(`[aspida] ${w0} data warning(s); run \`npm run data:check\` to list them`);
            server.watcher.add(path.join(root, 'data'));

            server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
                const url = (req.url ?? '').split('?')[0];
                const loc = url.indexOf('/' + DEV_LOCALES);
                if (loc >= 0) {
                    const m = /^([a-z-]+)\/(data|mechanic)\.json$/i.exec(url.slice(loc + 1 + DEV_LOCALES.length));
                    if (!m) return next();
                    const file = path.join(root, 'locales', m[1], `${m[2]}.json`);
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Cache-Control', 'no-store');
                    if (m[1] === DERIVED_LANG && m[2] === 'data') return void res.end(englishJson);
                    if (!fs.existsSync(file)) { res.statusCode = 404; return void res.end('{}'); }
                    return void res.end(fs.readFileSync(file));
                }
                if (!url.endsWith('/' + DEV_PATH)) return next();
                res.setHeader('Content-Type', 'application/json');
                res.setHeader('Cache-Control', 'no-store');
                res.end(json);
            });

            const onChange = (file: string): void => {
                if (!/\.ya?ml$/.test(file) || !file.startsWith(path.join(root, 'data') + path.sep)) return;
                const result = compile();
                const log = server.config.logger;
                const errors = result.diagnostics.filter(d => d.severity === 'error');
                const rel = path.relative(root, file).split(path.sep).join('/');
                for (const d of result.diagnostics) if (d.severity === 'error' || d.file === rel) (d.severity === 'error' ? log.error : log.warn)(formatDiagnostic(d));
                if (errors.length > 0) {
                    const d = errors[0];
                    server.ws.send({
                        type: 'error',
                        err: {
                            message: `${d.message}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}`,
                            stack: '',
                            id: path.join(root, d.file),
                            loc: { file: path.join(root, d.file), line: d.line || 1, column: 0 },
                            plugin: 'aspida-data',
                        },
                    });
                    return; // keep serving the last good db
                }
                json = serializeDb(result.db);
                englishJson = serializeEnglishData(extractEnglishLocale(result.files));
                const changed = result.files.find(f => f.abs === file);
                server.ws.send({
                    type: 'custom',
                    event: 'aspida:data-update',
                    data: { file: changed?.file ?? path.relative(root, file), nodes: changed?.node ? [changed.node] : [] },
                });
            };
            server.watcher.on('change', onChange);
            server.watcher.on('add', onChange);
            server.watcher.on('unlink', onChange);
        },

        // Data is applied through our own event; never let Vite full-reload or HMR-propagate on YAML.
        handleHotUpdate({ file }) {
            if (/\.ya?ml$/.test(file) && file.startsWith(path.join(root, 'data') + path.sep)) return [];
            return undefined;
        },
    };
}
