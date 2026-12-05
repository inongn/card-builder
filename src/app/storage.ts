/** The subset of `Storage` the app uses. */
export interface KeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/**
 * Storage that never throws. Values that could not be persisted (quota, private mode, storage disabled) are
 * kept in memory for the session, so reads see what was written.
 */
export interface SafeStorage {
    get(key: string): string | null;
    /** Returns false when the value is only held in memory. */
    set(key: string, value: string): boolean;
    remove(key: string): void;
}

export function createSafeStorage(inner: KeyValueStorage | null | undefined): SafeStorage {
    const memory = new Map<string, string | null>();
    return {
        get(key) {
            if (memory.has(key)) return memory.get(key) ?? null;
            try {
                return inner ? inner.getItem(key) : null;
            } catch {
                return null;
            }
        },
        set(key, value) {
            try {
                if (!inner) throw new Error('no storage');
                inner.setItem(key, value);
                memory.delete(key);
                return true;
            } catch {
                memory.set(key, value);
                return false;
            }
        },
        remove(key) {
            try {
                inner?.removeItem(key);
                memory.delete(key);
            } catch {
                memory.set(key, null);
            }
        },
    };
}

function browserLocalStorage(): KeyValueStorage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        return null;
    }
}

/** The app-wide storage over `localStorage`. */
export const appStorage: SafeStorage = createSafeStorage(browserLocalStorage());
