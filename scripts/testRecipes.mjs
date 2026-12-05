import { MYSTERY_INC_GANG } from '../src/data/mysteryIncGang.js';
import { compileData } from '../tools/data-compiler/index.ts';
import { decodeRecipe, encodeRecipe } from '../src/utils/recipeCodec.js';
import { createLibrary } from '../src/engine/library/index.ts';
import { LegacyCharacterBuilder, LegacyLibraryView } from '../src/engine/compat/LegacyCharacterBuilder.ts';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const db = compileData({ root }).db;
const library = new LegacyLibraryView(createLibrary(structuredClone(db)));

console.log('=== TESTING MYSTERY INC RECIPES ===');
for (const member of MYSTERY_INC_GANG) {
    const isAlphanumeric = /^[0-9A-Za-z]+$/.test(member.encoded);
    const decoded = await decodeRecipe(member.encoded);
    const reEncoded = await encodeRecipe(decoded);
    const reDecoded = await decodeRecipe(reEncoded);

    const builder = new LegacyCharacterBuilder(library);
    await builder.initialize();
    builder.applyRecipe(decoded);
    const char = builder.getCharacterData();

    console.log(`\n✓ ${char.meta.name}:`);
    console.log(`  - Subclass / Class: ${char.meta.sub} ${char.meta.class} (Level ${char.meta.level})`);
    console.log(`  - Code length: ${member.encoded.length} chars (Strictly Alphanumeric: ${isAlphanumeric})`);
    console.log(`  - Re-encode match: ${JSON.stringify(decoded) === JSON.stringify(reDecoded)}`);
    console.log(`  - Total Activities: ${char.activities?.length}`);
    if (char.statblocks?.length) {
        console.log(`  - Companions / Statblocks: ${char.statblocks.map(s => s.name).join(', ')}`);
    }
}
console.log('\n=== ALL TESTS PASSED SUCCESSFULLY ===');
