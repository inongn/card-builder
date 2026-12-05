import { useLayoutEffect, useMemo, useRef } from 'react';
import type { CharacterId } from '../../app/characterRepository';
import type { View } from '../../app/navigation';
import type { Character } from '../../engine/build';
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, PLAY_CORE_IDS, groupActivities, groupStatblocks } from '../../engine/sheet';
import { getAssetUrl } from '../../ui/artwork';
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

export interface PlayScreenProps {
    characterData: Character;
    onNavigate: (view: View) => void;
    toggleTheme: () => void;
    isDarkMode: boolean;
    loadedCharacterId: CharacterId | null;
    handleDeleteSaved: (id: CharacterId | null) => void;
    onToggleDebug: () => void;
    /** The compact activity list instead of collapsible cards. */
    useActivitySheet: boolean;
    /** Adds the "export recipe" menu entry when given. */
    onOpenExport?: () => void;
}

export const PlayScreen = ({ characterData, onNavigate, toggleTheme, isDarkMode, loadedCharacterId, handleDeleteSaved, onToggleDebug, useActivitySheet, onOpenExport }: PlayScreenProps) => {
    const { t, toggleLang } = useLocale();
    const mainCardRef = useRef<HTMLDivElement>(null);
    const asideRef = useRef<HTMLDivElement>(null);
    const charName = characterData?.meta?.name as string | undefined;
    const charImage = characterData?.meta?.image ? getAssetUrl(characterData.meta.image as string) : undefined;

    // Publish the main card's height as `--main-card-height` on the aside; play.css turns it into the aside's
    // bottom padding on wide screens, so the aside can scroll its last card up to the top.
    useLayoutEffect(() => {
        const mainCardEl = mainCardRef.current;
        const asideEl = asideRef.current;
        if (!mainCardEl || !asideEl) return;

        const publishHeight = () => asideEl.style.setProperty('--main-card-height', `${mainCardEl.getBoundingClientRect().height}px`);
        const observer = new ResizeObserver(publishHeight);
        observer.observe(mainCardEl);
        publishHeight();
        return () => observer.disconnect();
    }, []);

    const groupedActivities = useMemo(() => groupActivities(characterData.activities, PLAY_CORE_IDS), [characterData.activities]);
    const groupedAllies = useMemo(() => groupStatblocks(characterData.statblocks), [characterData.statblocks]);

    const allyCategories: { key: 'companions' | 'wildshapes' | 'summons'; label: string }[] = [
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
                <mdui-top-app-bar-title>{charName || 'Aspida'}</mdui-top-app-bar-title>

                <mdui-dropdown placement="bottom-end">
                    <mdui-avatar
                        slot="trigger"
                        src={charImage}
                        className="play-avatar"
                    >
                        {!charImage ? (charName?.[0]?.toUpperCase() || 'A') : undefined}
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
                                            <ActivityCard key={`${String(item.id || 'activity')}-${i}`} activity={item} char={characterData} />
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
                                                <StatblockCard key={`${String(item.id || 'statblock')}-${i}`} statblock={item} char={characterData} />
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
