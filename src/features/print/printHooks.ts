import { useEffect, useState } from 'react';

const FONT = '"Google Sans Flex"';

/**
 * Whether the condensed print font is loaded. Packing measures text, so it waits for the font; `fontVersion` changes
 * whenever fonts finish loading so a measurement taken with fallback metrics is redone.
 */
export function useFontsReady(): { fontsReady: boolean; fontVersion: number } {
    const [fontsReady, setFontsReady] = useState(() => {
        if (typeof document === 'undefined' || !document.fonts) return true;
        return document.fonts.status === 'loaded' && document.fonts.check(`12px ${FONT}`);
    });
    const [fontVersion, setFontVersion] = useState(0);

    useEffect(() => {
        if (!document.fonts) return;
        let active = true;

        const markReady = () => {
            if (!active) return;
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    if (active) {
                        setFontsReady(true);
                        setFontVersion(v => v + 1);
                    }
                });
            });
        };

        if (document.fonts.load) document.fonts.load(`0.75rem ${FONT}`).catch(() => {});
        document.fonts.ready.then(markReady).catch(markReady);
        document.fonts.addEventListener('loadingdone', markReady);
        const fallbackTimer = setTimeout(markReady, 1000);

        return () => {
            active = false;
            clearTimeout(fallbackTimer);
            document.fonts.removeEventListener('loadingdone', markReady);
        };
    }, []);

    return { fontsReady, fontVersion };
}

/** Sets `document.title` to the character's name while mounted, so print / PDF export defaults to that file name. */
export function useDocumentTitle(title: string | undefined): void {
    useEffect(() => {
        if (typeof document === 'undefined' || !title) return;
        const previous = document.title;
        document.title = title;
        return () => {
            document.title = previous;
        };
    }, [title]);
}
