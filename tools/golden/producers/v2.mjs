// v2 producer: same contract as legacy.mjs, but the character builder (and library) is the new engine
// reached through the compat facade. Everything that is not the builder (formatters, builderUtils,
// autoPick, codec) stays the legacy code and is reused from legacy.mjs.
//
//   GOLDEN_PRODUCER=tools/golden/producers/v2.mjs npm run golden:check
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, init as legacyInit } from './legacy.mjs';

export * from './legacy.mjs';
export const name = 'v2';

const src = (p) => pathToFileURL(path.join(ROOT, 'src', p)).href;

export async function init(opts = {}) {
    return legacyInit({
        ...opts,
        backend: async (db, legacyEngine) => {
            const { createLibrary } = await import(src('engine/library/index.ts'));
            const { LegacyCharacterBuilder, LegacyLibraryView } = await import(src('engine/compat/LegacyCharacterBuilder.ts'));
            // The compiler output is the shared source array: give the engine its own copy.
            const lib = new LegacyLibraryView(createLibrary(JSON.parse(JSON.stringify(db))));
            return { lib, engine: { ...legacyEngine, CharacterBuilder: LegacyCharacterBuilder, PropertyLibrary: LegacyLibraryView } };
        },
    });
}
