import { createLibrary } from '../engine/library';
import { characterSession } from './characterSession';
import { PropertyIndex } from './propertyIndex';
import { runtime } from './runtime';
import { startRouting } from './startRouting';
import { startSync } from './sync';

let bootPromise: Promise<void> | null = null;

/** Loads the compiled data, builds the library and attaches it to the session. Runs once. */
export function boot(): Promise<void> {
    bootPromise ??= (async () => {
        // URL of the db JSON compiled at build time by tools/data-compiler (hashed asset in builds).
        const { default: dbUrl } = await import('virtual:aspida/db');
        const response = await fetch(dbUrl);
        if (!response.ok) throw new Error(`Failed to load the character data (${response.status} ${response.statusText})`);
        const library = new PropertyIndex(createLibrary(await response.json()));
        runtime.library = library;
        characterSession.attach(library.library);
        await startRouting();
        startSync();

        if (import.meta.hot) {
            const onDataUpdate = (data: { nodes: Parameters<PropertyIndex['replaceNodes']>[0] }) => {
                library.replaceNodes(data.nodes);
                characterSession.refresh();
            };
            import.meta.hot.on('aspida:data-update', onDataUpdate);
            import.meta.hot.dispose(() => import.meta.hot?.off?.('aspida:data-update', onDataUpdate));
        }
    })();
    return bootPromise;
}
