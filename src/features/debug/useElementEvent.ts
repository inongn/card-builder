import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Listens to a DOM event of the element behind `ref`, for the element's own events only (not ones bubbling from
 * children, such as a nested dialog's `close`). React 19 cannot bind mdui's non-standard events from JSX props,
 * so those are attached here; the latest `handler` is always the one called.
 */
export function useElementEvent(ref: RefObject<HTMLElement | null>, type: string, handler: () => void): void {
    const latest = useRef(handler);
    useEffect(() => { latest.current = handler; });

    useEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        const listener = (event: Event) => {
            if (event.target === element) latest.current();
        };
        element.addEventListener(type, listener);
        return () => element.removeEventListener(type, listener);
    }, [ref, type]);
}
