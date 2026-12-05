import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { compileData, formatDiagnostic, hasErrors, serializeDb, type CompileResult } from './index.js';
import type { LoadCache } from './load.js';

const VIRTUAL_ID = 'virtual:aspida/db';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const DEV_PATH = '__aspida/db.json';

function printDiagnostics(result: CompileResult, log: (m: string) => void): void {
    for (const d of result.diagnostics) log(formatDiagnostic(d));
}

/**
 * Compiles data/**\/*.yml at build time. Exposes `virtual:aspida/db` (default export: URL of the
 * db JSON). Build: hashed asset, build fails on error diagnostics. Dev: served from a middleware,
 * recompiled on change, pushed to the client as the `aspida:data-update` HMR event.
 */
export function aspidaData(): Plugin {
    let root = process.cwd();
    let base = '/';
    let isBuild = false;
    let assetRef = '';
    const cache: LoadCache = new Map();
    let json = '';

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
            return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
        },

        load(id) {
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
        },

        configureServer(server: ViteDevServer) {
            const first = compile();
            json = serializeDb(first.db);
            const log0 = server.config.logger;
            for (const d of first.diagnostics) if (d.severity === 'error') log0.error(formatDiagnostic(d));
            const w0 = first.diagnostics.filter(d => d.severity === 'warning').length;
            if (w0 > 0) log0.warn(`[aspida] ${w0} data warning(s); run \`npm run data:check\` to list them`);
            server.watcher.add(path.join(root, 'data'));

            server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
                const url = (req.url ?? '').split('?')[0];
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
