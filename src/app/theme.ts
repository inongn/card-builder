import { useEffect } from 'react';
import { setColorScheme } from 'mdui/functions/setColorScheme.js';
import { getColorFromImage } from 'mdui/functions/getColorFromImage.js';
import { getAssetUrl } from '../ui/artwork';
import type { View } from './navigation';
import { createStore, useStoreSelector } from './store';
import { preferences } from './preferences';

const DEFAULT_THEME_COLOR = '#ee0feeff';

setColorScheme(DEFAULT_THEME_COLOR);

const themeStore = createStore({
    isDarkMode: window.matchMedia('(prefers-color-scheme: dark)').matches,
});

export const toggleTheme = () => themeStore.setState(s => ({ isDarkMode: !s.isDarkMode }));
export const useIsDarkMode = () => useStoreSelector(themeStore, s => s.isDarkMode);

function hexToRgb(hex: string | null | undefined): { r: number; g: number; b: number } | null {
    if (!hex) return null;
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    if (c.length === 8) c = c.slice(0, 6);
    const num = parseInt(c, 16);
    if (isNaN(num)) return null;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: 255 & num };
}

/** Syncs the light/dark choice to the document. */
export function useThemeClass() {
    const isDarkMode = useIsDarkMode();
    useEffect(() => {
        const html = document.documentElement;
        html.classList.remove('mdui-theme-auto');
        html.classList.toggle('mdui-theme-dark', isDarkMode);
        html.classList.toggle('mdui-theme-light', !isDarkMode);
        html.style.colorScheme = isDarkMode ? 'dark' : 'light';
    }, [isDarkMode]);
}

const colorRequests = new Map<string, Promise<string | null>>();

function extractColorFromUrl(url: string | null | undefined): Promise<string | null> {
    if (!url) return Promise.resolve(null);
    const cached = preferences.getExtractedColor(url);
    if (cached) return Promise.resolve(cached);
    const pending = colorRequests.get(url);
    if (pending) return pending;
    const request = new Promise<string | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            getColorFromImage(img)
                .then(color => {
                    if (color) preferences.setExtractedColor(url, color);
                    resolve(color);
                })
                .catch((err) => {
                    console.warn('Failed to extract color from image:', err);
                    resolve(null);
                });
        };
        img.onerror = () => resolve(null);
        img.src = url;
    }).finally(() => colorRequests.delete(url));
    colorRequests.set(url, request);
    return request;
}

function resetTint() {
    setColorScheme(DEFAULT_THEME_COLOR);
    document.documentElement.style.removeProperty('--hero-primary-rgb');
}

/** Tints the app from the dashboard hero (most recent character) or the character being played. */
export function useHeroTint(view: View, featuredImage: string | null | undefined, playedImage: string | null | undefined): void {
    useEffect(() => {
        const image = view === 'dashboard' ? featuredImage : view === 'play' ? playedImage : null;
        if (!image) {
            resetTint();
            return;
        }
        let cancelled = false;
        extractColorFromUrl(getAssetUrl(image)).then((colorHex) => {
            if (cancelled) return;
            if (!colorHex) return resetTint();
            setColorScheme(colorHex);
            const rgb = hexToRgb(colorHex);
            if (rgb) document.documentElement.style.setProperty('--hero-primary-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
            else document.documentElement.style.removeProperty('--hero-primary-rgb');
        });
        return () => { cancelled = true; };
    }, [view, featuredImage, playedImage]);
}
