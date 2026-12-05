import { useRef } from 'react';
import type { CharacterId, CharacterSummary } from '../../app/characterRepository';
import type { Recipe } from '../../engine/recipe';
import { useScrollRestoration } from './useScrollRestoration';
import { getAssetUrl } from '../../ui/artwork';
import { useLocale } from '../../i18n';
import { localizeSubclass, formatClassWithSubclass } from '../../i18n/infobox';
import 'mdui/components/dropdown.js';
import 'mdui/components/menu.js';
import 'mdui/components/menu-item.js';

interface DashboardScreenProps {
    savedCharacters: readonly CharacterSummary[];
    handleNewCharacter: () => void;
    handleOpenSaved: (id: CharacterId, recipe: Recipe, target?: 'play') => void;
    onOpenImport?: () => void;
    onLoadSampleCharacters?: () => void;
    toggleTheme: () => void;
    isDarkMode: boolean;
    onToggleDebug: () => void;
    sampleCharactersEnabled: boolean;
    onToggleSampleCharacters?: () => void;
}

export const DashboardScreen = ({
    savedCharacters,
    handleNewCharacter,
    handleOpenSaved,
    onOpenImport,
    onLoadSampleCharacters,
    toggleTheme,
    isDarkMode,
    onToggleDebug,
    sampleCharactersEnabled,
    onToggleSampleCharacters
}: DashboardScreenProps) => {
    const { t, localize, lang, toggleLang } = useLocale();

    const screenRef = useRef<HTMLDivElement>(null);
    useScrollRestoration('dashboard_scroll_position', screenRef);

    const featuredCharacter = savedCharacters.length > 0 ? savedCharacters[0] : null;
    const remainingCharacters = savedCharacters.length > 1 ? savedCharacters.slice(1) : [];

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

    const renderHeroCard = (charSaved: CharacterSummary) => {
        const heroImage = charSaved.image ? getAssetUrl(charSaved.image) : null;
        const { bgSpecies, levelClass, initials } = heroText(charSaved);

        return (
            <mdui-card
                key={charSaved.id}
                clickable
                onClick={() => handleOpenSaved(charSaved.id, charSaved.recipe, 'play')}
                className="dashboard-hero-card"
                // "tonal" is not an mdui card variant; the attribute is kept so the card renders exactly as before
                variant={"tonal" as "filled"}
            >
                <div className="dashboard-hero-card__media">
                    {heroImage ? (
                        <img
                            src={heroImage}
                            alt={charSaved.name}
                            className="dashboard-hero-card__img"
                            loading="lazy"
                            decoding="async"
                        />
                    ) : (
                        <div className="dashboard-hero-card__fallback">{initials}</div>
                    )}
                </div>
                <div className="dashboard-hero-card__content">
                    <h3 className="dashboard-hero-card__title">{charSaved.name}</h3>
                    {levelClass && <p className="dashboard-hero-card__subtitle dashboard-hero-card__subtitle--primary">{levelClass}</p>}
                    {bgSpecies && <p className="dashboard-hero-card__subtitle dashboard-hero-card__subtitle--secondary">{bgSpecies}</p>}
                </div>
            </mdui-card>
        );
    };

    return (
        <div className="container" ref={screenRef}>
            <mdui-top-app-bar variant="small" scroll-behavior="hide">
                <mdui-button-icon icon="shield_moon"></mdui-button-icon>
                <mdui-top-app-bar-title>{t('dashboard.appTitle')}</mdui-top-app-bar-title>
                <mdui-button
                    variant="filled"
                    icon="add"
                    onClick={handleNewCharacter}
                    className="mobile-hidden dashboard-new-button"
                                    >
                    {t('dashboard.newCharacter')}
                </mdui-button>
                <mdui-dropdown placement="bottom-end">
                    <mdui-button-icon slot="trigger" icon="more_vert" title="More options"></mdui-button-icon>
                    <mdui-menu>
                        {onOpenImport && (
                            <mdui-menu-item icon="file_download" onClick={onOpenImport}>
                                {t('dashboard.importRecipe')}
                            </mdui-menu-item>
                        )}
                        <mdui-menu-item icon={isDarkMode ? 'light_mode' : 'dark_mode'} onClick={toggleTheme}>
                            {isDarkMode ? t('play.lightMode') : t('play.darkMode')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="language" onClick={toggleLang}>
                            {t('language.switchTo')}
                        </mdui-menu-item>
                        <mdui-menu-item icon="bug_report" onClick={onToggleDebug}>
                            Debug
                        </mdui-menu-item>
                        {onToggleSampleCharacters && (
                            <mdui-menu-item
                                icon={sampleCharactersEnabled ? 'group_remove' : 'group_add'}
                                onClick={onToggleSampleCharacters}
                            >
                                {sampleCharactersEnabled ? t('dashboard.hideSampleCharacters') : t('dashboard.showSampleCharacters')}
                            </mdui-menu-item>
                        )}
                    </mdui-menu>
                </mdui-dropdown>
            </mdui-top-app-bar>

            <div>
                {savedCharacters.length > 0 ? (
                    <div className="content dashboard-content">
                        {/* MOBILE-ONLY: Widescreen Hero Banner */}
                        {featuredCharacter && (() => {
                            const heroImage = featuredCharacter.image ? getAssetUrl(featuredCharacter.image) : null;
                            const { bgSpecies, levelClass, initials } = heroText(featuredCharacter);

                            return (
                                <mdui-card
                                    className="featured-hero-banner desktop-hidden"
                                    clickable
                                    onClick={() => handleOpenSaved(featuredCharacter.id, featuredCharacter.recipe, 'play')}
                                >
                                    {heroImage ? (
                                        <img
                                            src={heroImage}
                                            alt={featuredCharacter.name}
                                            className="featured-hero__img"
                                            fetchPriority="high"
                                            decoding="async"
                                        />
                                    ) : (
                                        <div className="featured-hero__fallback">{initials}</div>
                                    )}

                                    <div className="featured-hero__overlay" />
                                    <div className="featured-hero__badge">{t('dashboard.lastPlayed')}</div>

                                    <div className="featured-hero__details">
                                        <div className="featured-hero__text-group">
                                            <h2 className="featured-hero__title">{featuredCharacter.name}</h2>
                                            {levelClass && <p className="featured-hero__subtitle featured-hero__subtitle--primary">{levelClass}</p>}
                                            {bgSpecies && <p className="featured-hero__subtitle featured-hero__subtitle--secondary">{bgSpecies}</p>}
                                        </div>

                                    </div>
                                </mdui-card>
                            );
                        })()}

                        {/* MOBILE-ONLY: List for remaining characters */}
                        {remainingCharacters.length > 0 && (
                            <div className="desktop-hidden">
                                <h3 className="dashboard-section-title">{t('dashboard.otherCharacters')}</h3>
                                <div className="other-characters-list">
                                    {remainingCharacters.map(renderHeroCard)}
                                </div>
                            </div>
                        )}

                        {/* DESKTOP-ONLY: Standard grid for ALL characters */}
                        <div className="mobile-hidden other-characters-list">
                            {savedCharacters.map(renderHeroCard)}
                        </div>
                    </div>
                ) : (
                    <div className="empty-state">
                        <mdui-icon name="person_add" className="icon-large"></mdui-icon>
                        <p>{t('dashboard.noCharacters')}</p>
                        <div className="empty-state__actions">
                            <mdui-button onClick={handleNewCharacter}>{t('dashboard.createFirst')}</mdui-button>
                            {onOpenImport && (
                                <mdui-button variant="tonal" icon="file_download" onClick={onOpenImport}>
                                    {t('dashboard.importRecipe')}
                                </mdui-button>
                            )}
                            {onLoadSampleCharacters && (
                                <mdui-button variant="tonal" icon="group_add" onClick={onLoadSampleCharacters}>
                                    {t('dashboard.loadSamples')}
                                </mdui-button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            <mdui-fab extended icon="add" onClick={handleNewCharacter} className="desktop-hidden dashboard-fab">
                {t('dashboard.newCharacter')}
            </mdui-fab>
        </div>
    );
};