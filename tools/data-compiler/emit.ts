import type { DbNode, LoadedFile } from './types.js';

/** The exact array the old scripts/bundleData.js produced: one top-level node per parsable file, in load order. */
export function emitDb(files: readonly LoadedFile[]): DbNode[] {
    const db: DbNode[] = [];
    for (const f of files) if (f.node) db.push(f.node);
    return db;
}

/** Serialization of the db array (byte-identical to the old public/db.json). */
export function serializeDb(db: readonly DbNode[]): string {
    return JSON.stringify(db);
}
