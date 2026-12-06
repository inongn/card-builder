import React, { useLayoutEffect } from 'react';
import './app/mdui';
import { AppBoot } from './app/AppBoot';
import { useCharacter } from './app/characterSession';
import { useNavigation } from './app/navigation';
import { useCharacterList } from './app/samples';
import { useHeroTint, useThemeClass } from './app/theme';
import { CurrentView, Overlays } from './app/views';

function Shell() {
    const view = useNavigation(s => s.view);
    const featuredImage = useCharacterList()[0]?.image;
    const playedImage = useCharacter().meta?.image as string | undefined;
    useHeroTint(view, featuredImage, playedImage);

    // The scrolling layout outlives the screens, so a screen opens where the last one was left. The dashboard restores
    // its own position and print keeps the page as it was; play and the builder start at the top.
    useLayoutEffect(() => {
        if (view !== 'play' && view !== 'builder') return;
        window.scrollTo(0, 0);
        document.querySelector('.app-main-layout')?.scrollTo(0, 0);
    }, [view]);

    return (
        <mdui-layout className={`app-container ${view === 'print' ? '' : 'app-container--surface'}`} data-view={view}>
            <Overlays />
            <mdui-layout-main className="app-main-layout">
                <CurrentView />
            </mdui-layout-main>
        </mdui-layout>
    );
}

export default function App() {
    useThemeClass();
    return (
        <AppBoot>
            <Shell />
        </AppBoot>
    );
}
