import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { emitDb, serializeDb } from './emit.js';
import { KNOWN_ISSUES } from './known-issues.js';
import { loadAll, type LoadCache } from './load.js';
import { stampMechanicKeys } from './mechanicKeys.js';
import { validate } from './validate.js';
import type { CompileResult, Diagnostic } from './types.js';

export type { ActivityResourceEntry, CompileResult, DbNode, Diagnostic, ParsedResource } from './types.js';
export { parseActivityResource, parseResource } from './resources.js';
export { serializeDb } from './emit.js';

/** Repository root (this file lives in tools/data-compiler). */
export const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export interface CompileOptions {
    root?: string;
    /** Parse cache: files whose content did not change are not re-parsed. */
    cache?: LoadCache;
}

/** Existing data defects that are reported as warnings until the data is fixed (see known-issues.ts). */
function applyKnownIssues(diagnostics: Diagnostic[]): void {
    for (const d of diagnostics) {
        if (d.severity !== 'error') continue;
        if (KNOWN_ISSUES.some(k => k.code === d.code && k.file === d.file && k.message === d.message)) {
            d.severity = 'warning';
            d.message += ' [known data issue]';
        }
    }
}

export function compileData(opts: CompileOptions = {}): CompileResult {
    const root = opts.root ?? DEFAULT_ROOT;
    const files = loadAll(root, opts.cache);
    const { diagnostics, activityResources } = validate(files, root);
    applyKnownIssues(diagnostics);
    // The emitted nodes are stamped with the stable keys of their mechanic texts (`$k`) on a copy: the loaded files
    // (cached, schema-validated) stay as authored.
    const db = emitDb(files).map(n => structuredClone(n));
    stampMechanicKeys(db);
    return { db, diagnostics, files, activityResources };
}

/** The db array serialized exactly as the legacy engine fetches it. */
export function compileToJson(opts: CompileOptions = {}): string {
    return serializeDb(compileData(opts).db);
}

export const hasErrors = (r: Pick<CompileResult, 'diagnostics'>): boolean => r.diagnostics.some(d => d.severity === 'error');

export function formatDiagnostic(d: Diagnostic): string {
    const where = d.line > 0 ? `${d.file}:${d.line}` : d.file;
    return `${d.severity === 'error' ? 'error  ' : 'warning'} ${where}${d.nodeId ? ` [${d.nodeId}]` : ''} ${d.message} (${d.code})`;
}
