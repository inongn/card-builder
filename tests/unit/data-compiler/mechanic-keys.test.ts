import { describe, expect, it } from 'vitest';
import { compileData } from '../../../tools/data-compiler/index.js';
import { collectMechanicSites, sourceHash } from '../../../tools/data-compiler/mechanicKeys.js';

describe('mechanic text keys', () => {
    const result = compileData();
    const sites = collectMechanicSites(result.files);

    it('are unique and always prefixed with the top-level node id', () => {
        expect(new Set(sites.map(s => s.key)).size).toBe(sites.length);
        for (const s of sites) expect(s.key).toMatch(/^[^/:]+\/[^/:]+:(mechanic|value)\b/);
    });

    it('are stamped on the emitted nodes (and only there)', () => {
        const druid = result.db.find(n => n.id === 'druid')!;
        expect(JSON.stringify(druid)).toContain('"$k":"druid/');
        expect(JSON.stringify(result.files.find(f => f.node?.id === 'druid')!.node)).not.toContain('"$k"');
    });

    it('hash the trimmed English source', () => {
        expect(sourceHash('  gain a mark\n')).toBe(sourceHash('gain a mark'));
        expect(sourceHash('gain a mark')).not.toBe(sourceHash('gain two marks'));
    });
});
