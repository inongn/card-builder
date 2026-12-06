import { useSyncExternalStore } from 'react';

/** M3 window size classes. The pixel limits mirror the custom media in styles/tokens/media.css: keep them in step. */
export type WindowClass = 'compact' | 'medium' | 'expanded' | 'large' | 'xlarge';

const ORDER: readonly WindowClass[] = ['compact', 'medium', 'expanded', 'large', 'xlarge'];
const MIN_WIDTH: Record<WindowClass, number> = { compact: 0, medium: 600, expanded: 840, large: 1200, xlarge: 1600 };

export function windowClassForWidth(width: number): WindowClass {
    for (let i = ORDER.length - 1; i > 0; i--) if (width >= MIN_WIDTH[ORDER[i]]) return ORDER[i];
    return 'compact';
}

/** Whether `current` is `min` or wider. */
export const isAtLeast = (current: WindowClass, min: WindowClass): boolean => ORDER.indexOf(current) >= ORDER.indexOf(min);

/** matchMedia tells us when a class boundary is crossed; the width then says which class it is. */
const QUERIES = ORDER.slice(1).map(c => `(min-width: ${MIN_WIDTH[c]}px)`);

function subscribe(listener: () => void): () => void {
    const lists = QUERIES.map(q => window.matchMedia(q));
    for (const l of lists) l.addEventListener('change', listener);
    return () => { for (const l of lists) l.removeEventListener('change', listener); };
}

const snapshot = (): WindowClass => windowClassForWidth(window.innerWidth);

/** The current window size class; re-renders when the window crosses a breakpoint. */
export function useWindowClass(): WindowClass {
    return useSyncExternalStore(subscribe, snapshot, () => 'expanded');
}
