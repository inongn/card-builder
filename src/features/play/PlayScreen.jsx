import React from 'react';
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, PLAY_CORE_IDS, groupActivities, groupStatblocks } from '../../engine/sheet';
import { getAssetUrl } from '../../data/artworkData';
import { useLocale } from '../../i18n';
import { ActivityCard } from '../sheet/ActivityCard';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { CharacterSheet } from '../sheet/CharacterSheet';
import { StatblockCard } from '../sheet/StatblockCard';
import 'mdui/components/button.js';
import 'mdui/components/icon.js';
import 'mdui/components/avatar.js';
import 'mdui/components/menu.js';
import 'mdui/components/dropdown.js';
import 'mdui/components/menu-item.js';

export const PlayScreen = ({ characterData, onNavigate, toggleTheme, isDarkMode, loadedCharacterId, handleDeleteSaved, onToggleDebug, useActivitySheet, onOpenExport }) => {
    const { t, toggleLang } = useLocale();
    const mainCardRef = React.useRef(null);
    const asideRef = React.useRef(null);
    const charImage = characterData?.meta?.image ? getAssetUrl(characterData.meta.image) : undefined;

    // Dynamically set padding-bottom on .play-content-aside based on .main-card height
    React.useEffect(() => {
        const mainCardEl = mainCardRef.current;
        const asideEl = asideRef.current;
        if (!mainCardEl || !asideEl) return;

        const mql = window.matchMedia('(min-width: 891px)');

        const updatePadding = () => {
            if (mql.matches) {
                const mainCardHeight = mainCardEl.getBoundingClientRect().height;
                asideEl.style.paddingBottom = `calc(100vh - 64px - ${mainCardHeight}px)`;
            } else {
                asideEl.style.paddingBottom = '';
            }
        };

        const observer = new ResizeObserver(updatePadding);
        observer.observe(mainCardEl);
        mql.addEventListener('change', updatePadding);
        updatePadding();

        return () => {
            observer.disconnect();
            mql.removeEventListener('change', updatePadding);
        };
    }, []);

    const groupedActivities = React.useMemo(() => groupActivities(characterData.activities, PLAY_CORE_IDS), [characterData.activities]);
    const groupedAllies = React.useMemo(() => groupStatblocks(characterData.statblocks), [characterData.statblocks]);

    const allyCategories = [
        { key: 'companions', label: t('categories.companions') },
        { key: 'wildshapes', label: t('categories.wildShapes') },
        { key: 'summons', label: t('categories.summons') }
    ];

    const hasStatblocks = (characterData.statblocks || []).length > 0;

    return (
        <div className="container play-screen">
            <mdui-top-app-bar variant="small"
                scroll-behavior='hide'>
                <mdui-button-icon
                    icon="arrow_back" onClick={() => onNavigate('dashboard')}></mdui-button-icon>
                <mdui-top-app-bar-title>{characterData?.meta?.name || 'Aspida'}</mdui-top-app-bar-title>

                <mdui-dropdown placement="bottom-end">
                    <mdui-avatar
                        slot="trigger"
                        src={charImage}
                        style={{ cursor: 'pointer', margin: '' }}
                    >
                        {!charImage ? (characterData?.meta?.name?.[0]?.toUpperCase() || 'A') : undefined}
                    </mdui-avatar>
                    <mdui-menu>
                        <mdui-menu-item icon="edit" onClick={() => onNavigate('builder')}>{t('play.editCharacter')}</mdui-menu-item>
                        {onOpenExport && (
                            <mdui-menu-item icon="share" onClick={onOpenExport}>{t('play.exportRecipe')}</mdui-menu-item>
                        )}
                        <mdui-menu-item icon="print" onClick={() => onNavigate('print')}>{t('play.printSheet')}</mdui-menu-item>
                        <mdui-menu-item icon="delete" onClick={() => { handleDeleteSaved(loadedCharacterId); onNavigate('dashboard'); }}>{t('play.delete')}</mdui-menu-item>
                        <mdui-menu-item icon={isDarkMode ? 'light_mode' : 'dark_mode'} onClick={toggleTheme}>
                            {isDarkMode ? t('play.lightMode') : t('play.darkMode')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="language" onClick={toggleLang}>
                            {t('language.switchTo')}
                        </mdui-menu-item>
                        <mdui-menu-item icon={'bug_report'} onClick={onToggleDebug}>
                            {t('play.debug')}
                        </mdui-menu-item>

                    </mdui-menu>
                </mdui-dropdown>
            </mdui-top-app-bar>

            <div className="content play-content">
                <div className="play-content-main">
                    <CharacterSheet char={characterData} ref={mainCardRef} className="main-card" />
                </div>
                <div className="play-content-aside" ref={asideRef}>
                    {useActivitySheet ? (
                        <ActivitySheet groupedActivities={groupedActivities} characterData={characterData} />
                    ) : (
                        CATEGORY_ORDER.map(key => {
                            const activities = groupedActivities[key];
                            if (activities.length === 0) return null;
                            return (
                                <div key={key} className="aside-card-group">
                                    <div className="title-primary">{t(CATEGORY_LABEL_KEYS[key])}</div>
                                    <mdui-collapse accordion>
                                        {activities.map((item, i) => (
                                            <ActivityCard key={`${item.id || 'activity'}-${i}`} activity={item} char={characterData} />
                                        ))}
                                    </mdui-collapse>
                                </div>
                            );
                        })
                    )}

                    {hasStatblocks && (
                        <>
                            <div className="section-title">{t('play.alliesAndForms')}</div>
                            {allyCategories.map(({ key, label }) => {
                                const allies = groupedAllies[key];
                                if (allies.length === 0) return null;
                                return (
                                    <div key={key} className="aside-card-group">
                                        <div className="title-primary">{label}</div>
                                        <mdui-collapse accordion>
                                            {allies.map((item, i) => (
                                                <StatblockCard key={`${item.id || 'statblock'}-${i}`} statblock={item} char={characterData} />
                                            ))}
                                        </mdui-collapse>
                                    </div>
                                );
                            })}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
