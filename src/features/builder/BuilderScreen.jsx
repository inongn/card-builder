import React from 'react';
import { useLocale } from '../../i18n';
import { AllyPane } from './AllyPane';
import { InputPane } from './InputPane';
import { OptionsPane } from './OptionsPane';
import { StatAllocator } from './StatAllocator';
import { StepNav } from './StepNav';
import { builderActions } from './builderActions';
import { getItemUniqueId } from './nodes';
import { CATEGORIES, STEP_DEFINITIONS } from './steps';
import { useAutoPick } from './useAutoPick';
import { useBuilderModel, useDisplayOptions } from './useBuilderModel';
import { useStepNavigation } from './useStepNavigation';
import 'mdui/components/button-icon.js';
import 'mdui/components/button.js';
import 'mdui/components/icon.js';
import 'mdui/components/badge.js';
import 'mdui/components/card.js';
import 'mdui/components/slider.js';
import 'mdui/components/collapse.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/avatar.js';
import 'mdui/components/text-field.js';

/** Title shown in the top app bar while a step is open on mobile. */
function mobileTitle(displaySlotItem, t, localize) {
    if (displaySlotItem.type === 'Group') {
        const firstNode = displaySlotItem.items?.[0]?.node;
        return firstNode?.id
            ? localize(firstNode.id, 'name', displaySlotItem.id)
            : (firstNode?.name ? localize(firstNode.name.toLowerCase(), 'name', displaySlotItem.id) : displaySlotItem.id);
    }
    if (displaySlotItem.type === 'MergedCategory') {
        const stepKey = displaySlotItem.step || displaySlotItem.category;
        return t(`builder.steps.${stepKey}`, displaySlotItem.title || STEP_DEFINITIONS[stepKey]?.title || CATEGORIES[displaySlotItem.category]?.title || displaySlotItem.category);
    }
    if (displaySlotItem.type === 'Abilities') return t('builder.steps.stats', t('builder.scores', 'Ability Scores'));
    if (displaySlotItem.type === 'Ally') {
        const allyKey = displaySlotItem.allyType || displaySlotItem.step;
        return t(`builder.steps.${allyKey}`, displaySlotItem.title || STEP_DEFINITIONS[allyKey]?.title || displaySlotItem.allyType);
    }
    if (displaySlotItem.node) {
        if (displaySlotItem.node.id === 'level' || displaySlotItem.node.name === 'Level') {
            return `${t('builder.level', 'Level')} ${displaySlotItem.node.value ?? displaySlotItem.node.default ?? 1}`;
        }
        return localize(displaySlotItem.node.id, 'name', displaySlotItem.node.displayName || displaySlotItem.node.name || displaySlotItem.title || t('builder.customize', 'Customize'));
    }
    return displaySlotItem.title || 'Aspida';
}

/** The builder: step navigation on the left, the open step on the right, and the mobile overlay chrome. */
export const BuilderScreen = ({
    selectedCategory,
    setSelectedCategory,
    propertyTree,
    characterData,
    onNavigate,
    onSave,
    builderSource,
    isNewCharacterCreation,
    setIsNewCharacterCreation,
}) => {
    const { t, localize, lang } = useLocale();
    const isMobile = window.innerWidth <= 890;

    const categories = React.useMemo(() => [
        { key: 'origin', icon: 'person', label: t('builder.origin', 'Origin') },
        { key: 'class', icon: 'school', label: t('builder.class', 'Class') },
        { key: 'abilities', icon: 'fitness_center', label: t('builder.abilities', 'Abilities') },
        { key: 'arsenal', icon: 'shield', label: t('builder.arsenal', 'Arsenal') },
    ], [t]);

    const { setSelectedSlotItem, availableCategories, isComplete, categoryStats, items, displaySlotItem, abilityNodesMap } = useBuilderModel({
        propertyTree, characterData, selectedCategory, setSelectedCategory, isNewCharacterCreation, setIsNewCharacterCreation, isMobile, t,
    });
    const options = useDisplayOptions(displaySlotItem, propertyTree, characterData);

    const isMobileOverlayActive = isMobile && displaySlotItem;
    const isMobileOptionsActive = !!displaySlotItem;

    const { isCurrentSelectionFilled, nextButtonLabel, handlePreviousClick, handleNextOrSaveClick } = useStepNavigation({
        items, displaySlotItem, categoryStats, isComplete, isMobileOverlayActive, selectedCategory, setSelectedCategory, setSelectedSlotItem, onSave, t, lang,
    });
    const { isAutoPickEligible, handleAutoPick } = useAutoPick({ displaySlotItem, characterData, options, abilityNodesMap });

    const limitReached = React.useMemo(() => {
        if (!displaySlotItem || (displaySlotItem.type !== 'Group' && displaySlotItem.type !== 'MergedCategory')) return false;
        return displaySlotItem.items.every(i => i.node.filled);
    }, [displaySlotItem]);

    const autoPickButton = (!isMobile && isAutoPickEligible) ? (
        <mdui-button
            variant="outlined"
            size="small"
            icon="auto_awesome"
            onClick={handleAutoPick}
            title="Auto-pick recommended choices"
        >
            {t('builder.autopick')}
        </mdui-button>
    ) : null;

    const nextButton = isMobile ? null : (
        <mdui-button
            variant="filled"
            disabled={(!isCurrentSelectionFilled && !isComplete) || undefined}
            onClick={handleNextOrSaveClick}
            size="small"
        >
            {isComplete ? t('builder.save', 'Save') : (isCurrentSelectionFilled ? t('builder.next', 'Next') : nextButtonLabel)}
        </mdui-button>
    );

    const topAppBarTitle = (isMobileOverlayActive && displaySlotItem) ? mobileTitle(displaySlotItem, t, localize) : 'Aspida';

    const topAppBarLeftAction = isMobileOverlayActive
        ? <mdui-button-icon icon="arrow_back" onClick={() => setSelectedSlotItem(null)}></mdui-button-icon>
        : <mdui-button-icon icon="arrow_back" onClick={() => onNavigate(builderSource)}></mdui-button-icon>;

    const topAppBarRightAction = isAutoPickEligible ? (
        <mdui-button
            variant="text"
            size="small"
            icon="auto_awesome"
            onClick={handleAutoPick}
            title="Auto-pick recommended choices"
        >
            {t('builder.autopick')}
        </mdui-button>
    ) : null;

    const renderOptionsPane = () => {
        if (!displaySlotItem) {
            return (
                <div className="instructions-panel">
                    <mdui-icon name="handshake" class="instructions-icon"></mdui-icon>
                    <span className="instructions-title">{t('builder.overviewTitle', 'Selection Overview')}</span>
                    <p className="instructions-text">{t('builder.overviewText', 'Select an option on the left to configure your character.')}</p>
                </div>
            );
        }
        if (displaySlotItem.type === 'Abilities') {
            return (
                <StatAllocator
                    characterData={characterData}
                    abilityNodesMap={abilityNodesMap}
                    handleUpdateInput={builderActions.setInput}
                    autoPickButton={autoPickButton}
                    nextButton={nextButton}
                />
            );
        }
        if (displaySlotItem.type === 'Ally') {
            return <AllyPane allyItem={displaySlotItem} characterData={characterData} nextButton={nextButton} />;
        }
        if (displaySlotItem.type === 'Input') {
            return (
                <InputPane
                    selectedSlotItem={displaySlotItem}
                    characterData={characterData}
                    handleUpdateInput={builderActions.setInput}
                    isMobile={isMobile}
                    actionButton={nextButton}
                />
            );
        }
        return (
            <OptionsPane
                displaySlotItem={displaySlotItem}
                options={options}
                limitReached={limitReached}
                characterData={characterData}
                autoPickButton={autoPickButton}
                nextButton={nextButton}
            />
        );
    };

    return (
        <div className={`container builder-screen ${isMobileOptionsActive ? 'options-active' : ''}`}>
            <mdui-top-app-bar
                variant="small"
            >
                {topAppBarLeftAction}
                <mdui-top-app-bar-title>{topAppBarTitle}</mdui-top-app-bar-title>
                {topAppBarRightAction}
            </mdui-top-app-bar>

            <div className="builder-layout">
                <StepNav
                    categories={categories}
                    availableCategories={availableCategories}
                    categoryStats={categoryStats}
                    selectedCategory={selectedCategory}
                    setSelectedCategory={setSelectedCategory}
                    propertyTree={propertyTree}
                    characterData={characterData}
                    selectedItemId={displaySlotItem ? getItemUniqueId(displaySlotItem) : null}
                    onSelectItem={(item) => {
                        if (item?.category) setSelectedCategory(item.category);
                        setSelectedSlotItem(item);
                    }}
                />

                {/* Right panel: scrollable options list or instructions */}
                <div
                    className="builder-main"
                    key={displaySlotItem ? getItemUniqueId(displaySlotItem) : 'instructions'}
                >
                    {renderOptionsPane()}
                </div>
            </div>

            {isMobile && (isMobileOverlayActive || isComplete) && (
                <div className="desktop-hidden builder-mobile-fab-container">
                    {isMobileOverlayActive && (
                        <mdui-fab
                            icon="arrow_back"
                            onClick={handlePreviousClick}
                            className="builder-mobile-fab-prev"
                        >
                            {t('builder.previous', 'Previous')}
                        </mdui-fab>
                    )}
                    <mdui-fab
                        key={nextButtonLabel}
                        extended
                        icon={isComplete
                            ? (isMobileOverlayActive ? "visibility" : "save")
                            : (isCurrentSelectionFilled ? "arrow_forward" : "check")
                        }
                        disabled={isMobileOverlayActive && (!isCurrentSelectionFilled && !isComplete) ? true : undefined}
                        onClick={isMobileOverlayActive ? handleNextOrSaveClick : onSave}
                        className="builder-mobile-fab"
                    >
                        {nextButtonLabel}
                    </mdui-fab>
                </div>
            )}
        </div >
    );
};
