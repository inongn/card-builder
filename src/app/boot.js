import { createLibrary } from '../engine/library';
import { LegacyCharacterBuilder, LegacyLibraryView } from '../engine/compat/LegacyCharacterBuilder';
import { characterSession } from './characterSession';
import { runtime } from './runtime';

let bootPromise = null;

/** Loads the compiled data, builds the library and attaches the engine to the session. Runs once. */
export function boot() {
    bootPromise ??= (async () => {
        // URL of the db JSON compiled at build time by tools/data-compiler (hashed asset in builds).
        const { default: dbUrl } = await import('virtual:aspida/db');
        const response = await fetch(dbUrl);
        if (!response.ok) throw new Error(`Failed to load the character data (${response.status} ${response.statusText})`);
        const library = new LegacyLibraryView(createLibrary(await response.json()));
        const builder = new LegacyCharacterBuilder(library);
        await builder.initialize();
        runtime.library = library;
        characterSession.attach(builder);

        if (import.meta.hot) {
            const onDataUpdate = (data) => {
                library.replaceNodes(data.nodes);
                characterSession.refresh();
            };
            import.meta.hot.on('aspida:data-update', onDataUpdate);
            import.meta.hot.dispose(() => import.meta.hot.off?.('aspida:data-update', onDataUpdate));
        }
    })();
    return bootPromise;
}
