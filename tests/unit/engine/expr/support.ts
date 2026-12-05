// Test support: data string collection and legacy sample characters. Not part of the engine.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
// @ts-expect-error legacy JS modules have no types
import { PropertyLibrary } from '../../../../src/engine/PropertyLibrary.js';
// @ts-expect-error legacy JS modules have no types
import { CharacterBuilder } from '../../../../src/engine/CharacterBuilder.js';
// @ts-expect-error legacy JS modules have no types
import { SAMPLE_CHARACTERS } from '../../../../src/data/sampleCharacters.js';

const ROOT = resolve(__dirname, '../../../..');

export interface DataString {
    text: string;
    /** Owning property id (top-level db node). */
    nodeId: string;
    /** JSON path inside the property. */
    path: string;
    /** Nearest `variables` object on the node or an ancestor, if any. */
    variables: Record<string, unknown> | null;
}

export function loadDb(): Record<string, unknown>[] {
    const file = resolve(ROOT, 'public/db.json');
    if (!existsSync(file)) execFileSync('node', ['scripts/bundleData.js'], { cwd: ROOT });
    return JSON.parse(readFileSync(file, 'utf8'));
}

/** Every string containing `$(` or `local.`, with the node it came from. */
export function collectDataStrings(db: Record<string, unknown>[]): DataString[] {
    const out: DataString[] = [];
    const walk = (v: unknown, nodeId: string, path: string[], vars: Record<string, unknown> | null): void => {
        if (typeof v === 'string') {
            if (v.includes('$(') || v.includes('local.')) out.push({ text: v, nodeId, path: path.join('.'), variables: vars });
            return;
        }
        if (Array.isArray(v)) { v.forEach((x, i) => walk(x, nodeId, [...path, String(i)], vars)); return; }
        if (v && typeof v === 'object') {
            const o = v as Record<string, unknown>;
            const own = o.variables && typeof o.variables === 'object' ? { ...(vars ?? {}), ...(o.variables as Record<string, unknown>) } : vars;
            for (const k of Object.keys(o)) walk(o[k], nodeId, [...path, k], own);
        }
    };
    for (const p of db) walk(p, String(p.id), [], null);
    return out;
}

export const PARITY_SAMPLE_IDS = [
    'sample_barbarian_berserker', 'sample_bard_spirits', 'sample_bard_lore', 'sample_cleric_light', 'sample_druid_preservation',
    'sample_druid_moon', 'sample_fighter_eldritchKnight', 'sample_monk_openHand', 'sample_paladin_devotion',
    'sample_rogue_arcaneTrickster', 'sample_sorcerer_draconic', 'sample_warlock_fiend', 'sample_wizard_evoker',
    'sample_artificer_battleSmith',
];

export interface BuiltCharacter { id: string; data: Record<string, any> }

export async function buildSamples(db: Record<string, unknown>[], ids: string[] = PARITY_SAMPLE_IDS): Promise<BuiltCharacter[]> {
    const library = new PropertyLibrary();
    for (const p of db) if ((p as { id?: string }).id) library.addParsedProperty(structuredClone(p));
    const out: BuiltCharacter[] = [];
    for (const id of ids) {
        const sample = (SAMPLE_CHARACTERS as { id: string; recipe: unknown }[]).find(s => s.id === id);
        if (!sample) throw new Error(`unknown sample ${id}`);
        const builder = new CharacterBuilder(library);
        await builder.initialize();
        builder.applyRecipe(structuredClone(sample.recipe));
        out.push({ id, data: builder.getCharacterData() });
    }
    return out;
}
