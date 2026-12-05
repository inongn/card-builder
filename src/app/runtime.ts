import type { LegacyLibraryView } from '../engine/compat/LegacyCharacterBuilder';

/** The loaded library (set once by boot, before the app renders). */
export const runtime: { library: LegacyLibraryView | null } = { library: null };

export function requireLibrary(): LegacyLibraryView {
    if (!runtime.library) throw new Error('Library accessed before boot finished');
    return runtime.library;
}
