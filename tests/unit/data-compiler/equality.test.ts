import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileData, serializeDb } from '../../../tools/data-compiler/index.js';

/**
 * Proof the compiler emits exactly what the retired scripts/bundleData.js produced.
 * `LEGACY_DB` (path to a db.json produced by the old script from the same data) is supplied
 * only when re-proving equality; the fixture assertions below always run.
 */
describe('emit', () => {
    const result = compileData();

    it('emits one top-level node per data file, with the file-basename id fallback', () => {
        expect(result.db.length).toBe(result.files.length);
        for (const n of result.db) expect(typeof n.id).toBe('string');
    });

    it('is deterministic', () => {
        expect(serializeDb(compileData().db)).toBe(serializeDb(result.db));
    });

    const legacy = process.env.LEGACY_DB;
    it.skipIf(!legacy || !existsSync(legacy))('is byte-identical to the legacy bundleData.js output', () => {
        const old = readFileSync(legacy as string, 'utf8');
        expect(serializeDb(result.db)).toBe(old);
        expect(result.db).toEqual(JSON.parse(old));
    });

    it('CLI emit writes the same bytes', () => {
        const dir = mkdtempSync(join(tmpdir(), 'aspida-emit-'));
        try {
            const out = join(dir, 'db.json');
            execFileSync('npx', ['tsx', 'tools/data-compiler/cli.ts', 'emit', out], { stdio: 'pipe' });
            expect(readFileSync(out, 'utf8')).toBe(serializeDb(result.db));
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
