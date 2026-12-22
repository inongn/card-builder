import { useMemo, useRef, useState } from 'react';
import type { Tabs } from 'mdui/components/tabs.js';
import { deleteSaved } from '../../app/actions';
import { useCharacter } from '../../app/characterSession';
import { openExport, toggleDebug } from '../../app/dialogs';
import { navigate, navigateBack, useNavigation } from '../../app/navigation';
import { toggleTheme, useIsDarkMode } from '../../app/theme';
import { isAtLeast, useWindowClass } from '../../app/windowClass';
import { groupActivities, groupStatblocks } from '../../engine/sheet';
import { getAssetUrl } from '../../ui/artwork';
import { AppBar, AppBarAction } from '../../ui/AppBar';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { useElementEvent } from '../../ui/useElementEvent';
import { useLocale } from '../../i18n';
import { useSync } from '../../app/sync';
import { isSampleId } from '../../app/characterRepository';
import { usePlayState } from '../sheet/playState';
import { AllyCard } from './AllyCard';
import { PlayActions } from './PlayActions';
import { PlaySheet } from './PlaySheet';
import 'mdui/components/avatar.js';
import 'mdui/components/dropdown.js';
import 'mdui/components/menu.js';
import 'mdui/components/menu-item.js';
import 'mdui/components/tab.js';
import 'mdui/components/tabs.js';

type PlayTab = 'sheet' | 'actions' | 'allies';

export const PlayScreen = () => {
    const characterData = useCharacter();
    const loadedCharacterId = useNavigation(s => s.loadedCharacterId);
    const isDarkMode = useIsDarkMode();
    const { t, toggleLang } = useLocale();
    const windowClass = useWindowClass();
    const hasPane = isAtLeast(windowClass, 'expanded');
    const [tab, setTab] = useState<PlayTab>('sheet');
    const synced = useSync(v => v.player !== null) && !isSampleId(loadedCharacterId);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const tabsRef = useRef<Tabs>(null);
    // One tracker for both views: the actions show the uses left that the sheet marks.
    const { playState, updatePlayState, toggleResourceDot } = usePlayState(loadedCharacterId);
    useElementEvent(tabsRef, 'change', () => { if (tabsRef.current) setTab(tabsRef.current.value as PlayTab); });

    const charName = characterData?.meta?.name as string | undefined;
    const charImage = characterData?.meta?.image ? getAssetUrl(characterData.meta.image as string) : undefined;

    const grouped = useMemo(() => groupActivities(characterData.activities, true), [characterData.activities]);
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
                        <div className="ally-list">
                            {items.map((item, i) => (
                                <AllyCard key={`${String(item.id || 'statblock')}-${i}`} statblock={item} char={characterData} />
                            ))}
                        </div>
                    </div>
                );
            })}
        </>
    );

    // A tab that stops existing (the character lost its last ally) falls back to the sheet.
    const shown: PlayTab = tab === 'allies' && !hasStatblocks ? 'sheet' : tab;

    const sheet = <PlaySheet char={characterData} playState={playState} updatePlayState={updatePlayState} toggleResourceDot={toggleResourceDot} />;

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
                        {sheet}
                    </div>
                    <div className="play-content__aside">
                        <PlayActions grouped={grouped} char={characterData} playState={playState} />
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
                        {hasStatblocks && <mdui-tab value="allies" icon="pets">{t('play.tabAllies')}</mdui-tab>}
                    </mdui-tabs>
                    <div className="play-content__panel">
                        {shown === 'sheet' && sheet}
                        {shown === 'actions' && <PlayActions grouped={grouped} char={characterData} playState={playState} jumpChips />}
                        {shown === 'allies' && allies}
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={confirmDelete}
                headline={t('play.deleteConfirmTitle')}
                description={t(synced ? 'play.deleteConfirmTextSynced' : 'play.deleteConfirmText').replace('{name}', charName || 'Aspida')}
                confirmLabel={t('play.delete')}
                onConfirm={remove}
                onCancel={() => setConfirmDelete(false)}
            />
        </div>
    );
};
