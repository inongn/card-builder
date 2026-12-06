import React from 'react';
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
