import type { PropertyIndex } from './propertyIndex';

/** The loaded library (set once by boot, before the app renders). */
export const runtime: { library: PropertyIndex | null } = { library: null };

export function requireLibrary(): PropertyIndex {
    if (!runtime.library) throw new Error('Library accessed before boot finished');
    return runtime.library;
}
