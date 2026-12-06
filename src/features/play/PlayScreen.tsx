import { useMemo, useRef, useState } from 'react';
import type { Tabs } from 'mdui/components/tabs.js';
import { deleteSaved } from '../../app/actions';
import { useCharacter } from '../../app/characterSession';
import { openExport, toggleDebug } from '../../app/dialogs';
import { navigate, navigateBack, useNavigation } from '../../app/navigation';
import { toggleTheme, useIsDarkMode } from '../../app/theme';
import { isAtLeast, useWindowClass } from '../../app/windowClass';
import { groupActivities, groupStatblocks } from '../../engine/sheet';
import type { GroupedActivities } from '../../engine/sheet';
import { getAssetUrl } from '../../ui/artwork';
import { AppBar, AppBarAction } from '../../ui/AppBar';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { useElementEvent } from '../../ui/useElementEvent';
import { useLocale } from '../../i18n';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { CharacterSheet } from '../sheet/CharacterSheet';
import { StatblockCard } from '../sheet/StatblockCard';
import 'mdui/components/avatar.js';
import 'mdui/components/collapse.js';
import 'mdui/components/dropdown.js';
import 'mdui/components/menu.js';
import 'mdui/components/menu-item.js';
import 'mdui/components/tab.js';
import 'mdui/components/tabs.js';

type PlayTab = 'sheet' | 'actions' | 'features' | 'allies';

const EMPTY: GroupedActivities = { 'core': [], 'action': [], 'bonus action': [], 'reaction': [], 'free action': [], 'other': [] };

export const PlayScreen = () => {
    const characterData = useCharacter();
    const loadedCharacterId = useNavigation(s => s.loadedCharacterId);
    const isDarkMode = useIsDarkMode();
    const { t, toggleLang } = useLocale();
    const windowClass = useWindowClass();
    const hasPane = isAtLeast(windowClass, 'expanded');
    const [tab, setTab] = useState<PlayTab>('sheet');
    const [confirmDelete, setConfirmDelete] = useState(false);
    const tabsRef = useRef<Tabs>(null);
    useElementEvent(tabsRef, 'change', () => { if (tabsRef.current) setTab(tabsRef.current.value as PlayTab); });

    const charName = characterData?.meta?.name as string | undefined;
    const charImage = characterData?.meta?.image ? getAssetUrl(characterData.meta.image as string) : undefined;

    const grouped = useMemo(() => groupActivities(characterData.activities, true), [characterData.activities]);
    // Compact and medium split the activities over two tabs, by how often they come up in a turn.
    const turnGroups = useMemo<GroupedActivities>(() => ({ ...EMPTY, 'core': grouped.core, 'action': grouped.action, 'bonus action': grouped['bonus action'], 'reaction': grouped.reaction }), [grouped]);
    const featureGroups = useMemo<GroupedActivities>(() => ({ ...EMPTY, 'free action': grouped['free action'], 'other': grouped.other }), [grouped]);
    const hasFeatures = grouped['free action'].length + grouped.other.length > 0;
    const groupedAllies = useMemo(() => groupStatblocks(characterData.statblocks), [characterData.statblocks]);
    const hasStatblocks = (characterData.statblocks || []).length > 0;

    const allyCategories: { key: 'companions' | 'wildshapes' | 'summons'; label: string }[] = [
        { key: 'companions', label: t('categories.companions') },
        { key: 'wildshapes', label: t('categories.wildShapes') },
        { key: 'summons', label: t('categories.summons') }
    ];

    const allies = (
        <>
            {allyCategories.map(({ key, label }) => {
                const items = groupedAllies[key];
                if (items.length === 0) return null;
                return (
                    <div key={key} className="aside-card-group">
                        <div className="title-primary">{label}</div>
                        <mdui-collapse accordion>
                            {items.map((item, i) => (
                                <StatblockCard key={`${String(item.id || 'statblock')}-${i}`} statblock={item} char={characterData} />
                            ))}
                        </mdui-collapse>
                    </div>
                );
            })}
        </>
    );

    // A tab that stops existing (the character lost its last ally) falls back to the sheet.
    const shown: PlayTab = (tab === 'features' && !hasFeatures) || (tab === 'allies' && !hasStatblocks) ? 'sheet' : tab;

    const remove = () => { deleteSaved(loadedCharacterId); navigateBack('dashboard'); };

    return (
        <div className="screen screen--bare play-screen">
            <AppBar
                title={charName || 'Aspida'}
                leading={<AppBarAction icon="arrow_back" label={t('common.back')} onClick={() => navigateBack('dashboard')} />}
            >
                <mdui-avatar src={charImage} className="play-screen__avatar">
                    {!charImage ? (charName?.[0]?.toUpperCase() || 'A') : undefined}
                </mdui-avatar>
                <AppBarAction icon="edit" label={t('play.editCharacter')} tonal onClick={() => navigate('builder')} />
                <mdui-dropdown placement="bottom-end">
                    <AppBarAction icon="more_vert" label={t('common.moreOptions')} trigger />
                    <mdui-menu>
                        <mdui-menu-item icon="share" onClick={() => openExport()}>{t('play.exportRecipe')}</mdui-menu-item>
                        <mdui-menu-item icon="print" onClick={() => navigate('print')}>{t('play.printSheet')}</mdui-menu-item>
                        <mdui-menu-item icon="delete" onClick={() => setConfirmDelete(true)}>{t('play.delete')}</mdui-menu-item>
                        <mdui-menu-item icon={isDarkMode ? 'light_mode' : 'dark_mode'} onClick={toggleTheme}>
                            {isDarkMode ? t('play.lightMode') : t('play.darkMode')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="language" onClick={toggleLang}>{t('language.switchTo')}</mdui-menu-item>
                        <mdui-menu-item icon="bug_report" onClick={toggleDebug}>{t('play.debug')}</mdui-menu-item>
                    </mdui-menu>
                </mdui-dropdown>
            </AppBar>

            {hasPane ? (
                <div className="play-content">
                    <div className="play-content__main">
                        <CharacterSheet char={characterData} className="main-card" />
                    </div>
                    <div className="play-content__aside">
                        <ActivitySheet groupedActivities={grouped} characterData={characterData} />
                        {hasStatblocks && (
                            <>
                                <div className="section-title">{t('play.alliesAndForms')}</div>
                                {allies}
                            </>
                        )}
                    </div>
                </div>
            ) : (
                <div className="play-content play-content--tabbed">
                    <mdui-tabs ref={tabsRef} value={shown} full-width className="play-tabs">
                        <mdui-tab value="sheet" icon="badge">{t('play.tabSheet')}</mdui-tab>
                        <mdui-tab value="actions" icon="bolt">{t('play.tabActions')}</mdui-tab>
                        {hasFeatures && <mdui-tab value="features" icon="auto_stories">{t('play.tabFeatures')}</mdui-tab>}
                        {hasStatblocks && <mdui-tab value="allies" icon="pets">{t('play.tabAllies')}</mdui-tab>}
                    </mdui-tabs>
                    <div className="play-content__panel">
                        {shown === 'sheet' && <CharacterSheet char={characterData} className="main-card" />}
                        {shown === 'actions' && <ActivitySheet groupedActivities={turnGroups} characterData={characterData} />}
                        {shown === 'features' && <ActivitySheet groupedActivities={featureGroups} characterData={characterData} />}
                        {shown === 'allies' && allies}
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={confirmDelete}
                headline={t('play.deleteConfirmTitle')}
                description={t('play.deleteConfirmText').replace('{name}', charName || 'Aspida')}
                confirmLabel={t('play.delete')}
                onConfirm={remove}
                onCancel={() => setConfirmDelete(false)}
            />
        </div>
    );
};
