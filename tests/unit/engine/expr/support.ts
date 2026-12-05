// Test support: data string collection and sample characters. Not part of the engine.
import { resolve } from 'node:path';
import { compileData } from '../../../../tools/data-compiler/index.js';
import { buildCharacter } from '../../../../src/engine/build';
import { createLibrary } from '../../../../src/engine/library';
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
    return JSON.parse(JSON.stringify(compileData({ root: ROOT }).db));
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
    const library = createLibrary(structuredClone(db) as never);
    return ids.map(id => {
        const sample = (SAMPLE_CHARACTERS as { id: string; recipe: unknown }[]).find(s => s.id === id);
        if (!sample) throw new Error(`unknown sample ${id}`);
        return { id, data: buildCharacter(library, structuredClone(sample.recipe) as never).character as unknown as Record<string, any> };
    });
}
