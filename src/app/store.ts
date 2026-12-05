import { useSyncExternalStore } from 'react';

/** Minimal external store: state is replaced, never mutated. */
export interface Store<T> {
    getState(): T;
    setState(next: T | ((prev: T) => T)): void;
    subscribe(listener: () => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
    let state = initial;
    const listeners = new Set<() => void>();
    return {
        getState: () => state,
        setState(next) {
            const value = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
            if (Object.is(value, state)) return;
            state = value;
            for (const l of [...listeners]) l();
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
    };
}

/** Subscribes a component to a slice of a store. The selector must return a stable reference or primitive. */
export function useStoreSelector<T, S>(store: Pick<Store<T>, 'getState' | 'subscribe'>, selector: (state: T) => S): S {
    return useSyncExternalStore(store.subscribe, () => selector(store.getState()), () => selector(store.getState()));
}
