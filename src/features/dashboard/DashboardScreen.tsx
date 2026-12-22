import { useRef } from 'react';
import * as actions from '../../app/actions';
import type { CharacterSummary } from '../../app/characterRepository';
import { openImport, openSync, toggleDebug } from '../../app/dialogs';
import { usePreference } from '../../app/preferences';
import { useCharacterList } from '../../app/samples';
import { toggleTheme, useIsDarkMode } from '../../app/theme';
import { AppBar, AppBarAction } from '../../ui/AppBar';
import { useScrollRestoration } from './useScrollRestoration';
import { getAssetUrl } from '../../ui/artwork';
import { useLocale } from '../../i18n';
import { localizeSubclass, formatClassWithSubclass } from '../../i18n/infobox';
import 'mdui/components/dropdown.js';
import 'mdui/components/menu.js';
import 'mdui/components/menu-item.js';

export const DashboardScreen = () => {
    const savedCharacters = useCharacterList();
    const sampleCharactersEnabled = usePreference(p => p.sampleCharactersEnabled);
    const isDarkMode = useIsDarkMode();
    const handleNewCharacter = actions.newCharacter;
    const handleOpenSaved = actions.openSaved;
    const onOpenImport = () => openImport('play');
    const { t, localize, lang, toggleLang } = useLocale();

    const screenRef = useRef<HTMLDivElement>(null);
    useScrollRestoration('dashboard_scroll_position', screenRef);

    /** The localized lines of a character card: "Level 3 Wizard (Evoker)" and "Species Background". */
    const heroText = (c: CharacterSummary) => {
        const named = (id: string, text: string) => (text && localize(id || text.toLowerCase(), 'name', text)) || text;
        const sub = localizeSubclass(c.sub, c.subId, localize);
        return {
            bgSpecies: [named(c.speciesId, c.species), named(c.backgroundId, c.background)].filter(Boolean).join(' '),
            levelClass: [`${t('characterSheet.level')} ${c.level || 1}`, formatClassWithSubclass(named(c.classId, c.class) as string, sub, lang)].filter(Boolean).join(' '),
            initials: c.name ? c.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : 'A',
        };
    };

    /** One character card; the last played one is the featured card (wider, with a Continue action). */
    const renderCard = (c: CharacterSummary, featured: boolean) => {
        const image = c.image ? getAssetUrl(c.image) : null;
        const { bgSpecies, levelClass, initials } = heroText(c);
        return (
            <mdui-card
                key={c.id}
                clickable
                variant="filled"
                onClick={() => handleOpenSaved(c.id, c.recipe, 'play')}
                className={`character-card ${featured ? 'character-card--featured' : ''}`}
            >
                <div className="character-card__media">
                    {image ? (
                        <img
                            src={image}
                            alt=""
                            className="character-card__img"
                            loading={featured ? 'eager' : 'lazy'}
                            fetchPriority={featured ? 'high' : undefined}
                            decoding="async"
                        />
                    ) : (
                        <div className="character-card__fallback">{initials}</div>
                    )}
                </div>
                <div className="character-card__body">
                    {featured && (
                        <span className="character-card__eyebrow">
                            <mdui-icon name="history" className="icon-small"></mdui-icon>
                            {t('dashboard.lastPlayed')}
                        </span>
                    )}
                    <h3 className="character-card__name">{c.name}</h3>
                    <p className="character-card__line character-card__line--class">{levelClass}</p>
                    <p className="character-card__line character-card__line--origin">{bgSpecies}</p>
                    {featured && (
                        <mdui-button variant="filled" icon="play_arrow" tabindex={-1} className="character-card__action">
                            {t('dashboard.continue')}
                        </mdui-button>
                    )}
                </div>
            </mdui-card>
        );
    };

    return (
        <div className="screen dashboard" ref={screenRef}>
            <AppBar
                title={t('dashboard.appTitle')}
                leading={<mdui-button-icon icon="shield_moon" className="app-bar__action dashboard__logo" tabindex={-1} aria-hidden="true"></mdui-button-icon>}
            >
                <mdui-dropdown placement="bottom-end">
                    <AppBarAction trigger icon="settings" label={t('common.settings')} />
                    <mdui-menu>
                        <mdui-menu-item icon={isDarkMode ? 'light_mode' : 'dark_mode'} onClick={toggleTheme}>
                            {isDarkMode ? t('play.lightMode') : t('play.darkMode')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="language" onClick={toggleLang}>
                            {t('language.switchTo')}
                        </mdui-menu-item>
                        <mdui-menu-item
                            icon={sampleCharactersEnabled ? 'group_remove' : 'group_add'}
                            onClick={actions.toggleSampleCharacters}
                        >
                            {sampleCharactersEnabled ? t('dashboard.hideSampleCharacters') : t('dashboard.showSampleCharacters')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="cloud_sync" onClick={openSync}>
                            {t('sync.title')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="bug_report" onClick={toggleDebug}>
                            {t('play.debug')}
                        </mdui-menu-item>
                    </mdui-menu>
                </mdui-dropdown>
            </AppBar>

            {savedCharacters.length > 0 ? (
                <div className="dashboard__content">
                    <header className="dashboard__header">
                        <h2 className="dashboard__heading">{t('dashboard.characters')}</h2>
                        <span className="dashboard__count">{t(savedCharacters.length === 1 ? 'dashboard.characterCountOne' : 'dashboard.characterCount').replace('{n}', String(savedCharacters.length))}</span>
                    </header>
                    <div className="dashboard__grid">
                        {savedCharacters.map((c, i) => renderCard(c, i === 0))}
                    </div>
                </div>
            ) : (
                <div className="empty-state">
                    <mdui-icon name="person_add" className="icon-large"></mdui-icon>
                    <p>{t('dashboard.noCharacters')}</p>
                    <div className="empty-state__actions">
                        <mdui-button onClick={handleNewCharacter}>{t('dashboard.createFirst')}</mdui-button>
                        <mdui-button variant="tonal" icon="file_download" onClick={onOpenImport}>
                            {t('dashboard.importRecipe')}
                        </mdui-button>
                        <mdui-button variant="tonal" icon="group_add" onClick={actions.loadSampleCharacters}>
                            {t('dashboard.loadSamples')}
                        </mdui-button>
                    </div>
                </div>
            )}

            <div className="dashboard__fab">
                <mdui-dropdown placement="top-end">
                    <mdui-fab slot="trigger" icon="add" aria-label={t('dashboard.newCharacter')} title={t('dashboard.newCharacter')}></mdui-fab>
                    <mdui-menu>
                        <mdui-menu-item icon="person_add" onClick={handleNewCharacter}>{t('dashboard.newCharacter')}</mdui-menu-item>
                        <mdui-menu-item icon="file_download" onClick={onOpenImport}>{t('dashboard.importRecipe')}</mdui-menu-item>
                    </mdui-menu>
                </mdui-dropdown>
            </div>
        </div>
    );
};
