import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Remembers the scroll position of a screen in `sessionStorage` under `key` and restores it on mount.
 *
 * The page can scroll either on the window or inside the app's scrolling layout (`.app-main-layout`, an ancestor
 * of the screen), so both are saved and restored. Restoring runs once immediately and once more after 50ms, once
 * images and fonts have settled the layout.
 */
export function useScrollRestoration(key: string, screenRef: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const scroller = screenRef.current?.closest<HTMLElement>('.app-main-layout') ?? null;

        const saved = sessionStorage.getItem(key);
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (saved) {
            const position = parseInt(saved, 10);
            const restore = () => {
                window.scrollTo(0, position);
                if (scroller) scroller.scrollTop = position;
            };
            restore();
            timer = setTimeout(restore, 50);
        }

        const save = () => {
            sessionStorage.setItem(key, String(window.scrollY || scroller?.scrollTop || 0));
        };
        window.addEventListener('scroll', save, { passive: true });
        scroller?.addEventListener('scroll', save, { passive: true });

        return () => {
            clearTimeout(timer);
            window.removeEventListener('scroll', save);
            scroller?.removeEventListener('scroll', save);
        };
    }, [key, screenRef]);
}
