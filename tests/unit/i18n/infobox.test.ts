import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileData } from '../../../tools/data-compiler/index';
import { extractEnglishLocale } from '../../../tools/data-compiler/locale';
import { localizeInfoboxValue } from '../../../src/utils/sheetUtils.js';

const ROOT = path.resolve(__dirname, '../../..');
const { db, files } = compileData({ root: ROOT });
const en = extractEnglishLocale(files).data as Record<string, Record<string, string>>;
const dictLocalize = (dict: Record<string, Record<string, string>>) => (id: string, field: string, d?: unknown) => dict[id]?.[field] ?? d;

const CATEGORIES = ['resistances', 'immunities', 'advantages', 'tools'] as const;

/** Every literal value an Effect pushes into an infobox list. */
function pushedValues(): Array<[string, string]> {
    const out: Array<[string, string]> = [];
    for (const node of db as unknown as Array<Record<string, unknown>>) {
        const m = typeof node.target === 'string' ? /^attributes\.(\w+)$/.exec(node.target) : null;
        if (!m || !(CATEGORIES as readonly string[]).includes(m[1]) || typeof node.value !== 'string' || node.value.includes('$')) continue;
        out.push([m[1], node.value]);
    }
    return out;
}

describe('localizeInfoboxValue has no language branch', () => {
    const values = pushedValues();
    it('covers real data', () => expect(values.length).toBeGreaterThan(60));
    it('English shows the data value unchanged, with the English data names or with none', () => {
        for (const [category, value] of values) {
            expect(localizeInfoboxValue(value, category, dictLocalize(en), 'en'), `${category}: ${value}`).toBe(value);
            expect(localizeInfoboxValue(value, category, undefined, 'en'), `${category}: ${value} (no dict)`).toBe(value);
            expect(localizeInfoboxValue(value, category, (_id: string, _f: string, d?: unknown) => d, 'en'), `${category}: ${value} (identity)`).toBe(value);
        }
    });
    it('Spanish keeps its wording', () => {
        const loc = dictLocalize({ acidResistance: { name: 'Resistencia al ácido' }, fireImmunity: { name: 'Inmunidad al fuego' } });
        expect(localizeInfoboxValue('Acid Damage', 'resistances', loc, 'es')).toBe('Ácido');
        expect(localizeInfoboxValue('Fire Damage', 'immunities', loc, 'es')).toBe('Fuego');
        expect(localizeInfoboxValue('Cold Damage', 'resistances', loc, 'es')).toBe('Frío');
        expect(localizeInfoboxValue('Cold Damage', 'immunities', loc, 'es')).toBe('Daño frío');
        expect(localizeInfoboxValue('Blinded', 'immunities', loc, 'es')).toBe('Cegado');
    });
});
