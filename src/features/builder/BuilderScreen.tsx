import React from 'react';
import { saveCharacter } from '../../app/actions';
import { useCharacter, usePropertyTree } from '../../app/characterSession';
import { navigateBack, setIsNewCharacterCreation, setSelectedCategory, useNavigation } from '../../app/navigation';
import { useWindowClass } from '../../app/windowClass';
import { useLocale } from '../../i18n';
import { AppBar, AppBarAction } from '../../ui/AppBar';
import { AllyPane } from './AllyPane';
import { InputPane } from './InputPane';
import { OptionsPane } from './OptionsPane';
import { StatAllocator } from './StatAllocator';
import { StepNav } from './StepNav';
import { StepToolbar } from './StepToolbar';
import { builderActions } from './builderActions';
import { getItemUniqueId } from './nodes';
import type { RenderableItem, StepItem } from './nodes';
import type { SelectableItem } from './StepTree';
import { allyStepTitle, groupTitle, mergedStepTitle } from './titles';
import type { Localize, Translate } from './titles';
import { useAutoPick } from './useAutoPick';
import { useBuilderModel, useDisplayOptions } from './useBuilderModel';
import { isItemFilled, useStepNavigation } from './useStepNavigation';
import 'mdui/components/icon.js';

/** Title of the open step, shown in the app bar. */
function stepTitle(displaySlotItem: StepItem, t: Translate, localize: Localize): string | undefined {
    if (displaySlotItem.type === 'Group') return groupTitle(displaySlotItem, localize);
    if (displaySlotItem.type === 'MergedCategory') return mergedStepTitle(displaySlotItem, t);
    if (displaySlotItem.type === 'Abilities') return t('builder.steps.stats', t('builder.scores', 'Ability Scores'));
    if (displaySlotItem.type === 'Ally') return allyStepTitle(displaySlotItem, t);
    const node = displaySlotItem.node;
    if (node) {
        if (node.id === 'level' || node.name === 'Level') {
            return `${t('builder.level', 'Level')} ${node.value ?? (node as { default?: unknown }).default ?? 1}`;
        }
        return localize(node.id, 'name', node.displayName || node.name || displaySlotItem.title || t('builder.customize', 'Customize'));
    }
    return displaySlotItem.title || 'Aspida';
}

/**
 * The builder, sequential: a list of steps beside the open step (list-detail), progress with Previous / Next / Auto-pick in a bottom toolbar.
 * On compact windows one pane shows at a time: the open step, or the step list when none is open (the back arrow returns to it).
 */
export const BuilderScreen = () => {
    const propertyTree = usePropertyTree();
    const characterData = useCharacter();
    const { selectedCategory, builderSource, isNewCharacterCreation } = useNavigation(s => s);
    const onSave = saveCharacter;
    const { t, localize } = useLocale();
    const isCompact = useWindowClass() === 'compact';

    const categories = React.useMemo(() => [
        { key: 'origin', icon: 'person', label: t('builder.origin', 'Origin') },
        { key: 'class', icon: 'school', label: t('builder.class', 'Class') },
        { key: 'abilities', icon: 'fitness_center', label: t('builder.abilities', 'Abilities') },
        { key: 'arsenal', icon: 'shield', label: t('builder.arsenal', 'Arsenal') },
    ], [t]);

    const { setSelectedSlotItem, availableCategories, isComplete, categoryStats, items, displaySlotItem, abilityNodesMap } = useBuilderModel({
        propertyTree, characterData, selectedCategory, setSelectedCategory, isNewCharacterCreation, setIsNewCharacterCreation, isMobile: isCompact, t,
    });
    const options = useDisplayOptions(displaySlotItem, propertyTree, characterData);

    const isStepOpenOnCompact = isCompact && displaySlotItem !== null;

    const { isCurrentSelectionFilled, nextButtonLabel, handlePreviousClick, handleNextOrSaveClick } = useStepNavigation({
        items, displaySlotItem, categoryStats, isComplete, isMobileOverlayActive: isStepOpenOnCompact, selectedCategory, setSelectedCategory, setSelectedSlotItem, onSave, t,
    });
    const { isAutoPickEligible, handleAutoPick } = useAutoPick({ displaySlotItem, characterData, options, abilityNodesMap });

    const limitReached = React.useMemo(() => {
        if (!displaySlotItem || (displaySlotItem.type !== 'Group' && displaySlotItem.type !== 'MergedCategory')) return false;
        return (displaySlotItem.items ?? []).every(i => i.node.filled);
    }, [displaySlotItem]);

    const doneSteps = React.useMemo(() => items.filter(item => isItemFilled(item, categoryStats)).length, [items, categoryStats]);

    const characterName = (characterData.meta?.name as string | undefined) || undefined;
    const openStepTitle = displaySlotItem ? stepTitle(displaySlotItem, t, localize) : undefined;
    // Compact: the open step is the screen, so it titles the bar; wider windows show the step as the pane heading and the character in the bar.
    const barTitle = isStepOpenOnCompact ? openStepTitle : (characterName || 'Aspida');
    const barSubtitle = isStepOpenOnCompact ? characterName : undefined;

    const backAction = isStepOpenOnCompact
        ? <AppBarAction icon="arrow_back" label={t('builder.stepList', 'Steps')} onClick={() => setSelectedSlotItem(null)} />
        : <AppBarAction icon="arrow_back" label={t('common.back', 'Back')} onClick={() => navigateBack(builderSource)} />;

    const renderDetail = () => {
        if (!displaySlotItem) {
            return (
                <div className="instructions-panel">
                    <mdui-icon name="handshake" className="instructions-icon"></mdui-icon>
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
                />
            );
        }
        if (displaySlotItem.type === 'Ally') {
            return <AllyPane allyItem={displaySlotItem} characterData={characterData} />;
        }
        if (displaySlotItem.type === 'Input') {
            return (
                <InputPane
                    // An 'Input' step item is the renderable input itself.
                    selectedSlotItem={displaySlotItem as RenderableItem}
                    characterData={characterData}
                    handleUpdateInput={builderActions.setInput}
                    isMobile={isCompact}
                />
            );
        }
        return (
            <OptionsPane
                displaySlotItem={displaySlotItem}
                options={options}
                limitReached={limitReached}
                characterData={characterData}
            />
        );
    };

    const nextIcon = isComplete ? (isStepOpenOnCompact ? 'visibility' : 'save') : 'arrow_forward';

    return (
        <div className={`builder ${isStepOpenOnCompact ? 'is-step-open' : ''}`}>
            <AppBar title={barTitle} subtitle={barSubtitle} leading={backAction} />

            <div className="builder__body">
                <StepNav
                    categories={categories}
                    availableCategories={availableCategories}
                    categoryStats={categoryStats}
                    propertyTree={propertyTree}
                    characterData={characterData}
                    selectedItemId={displaySlotItem ? getItemUniqueId(displaySlotItem) : null}
                    onSelectItem={(item: SelectableItem, category: string) => {
                        setSelectedCategory(('category' in item && item.category) || category);
                        // Bare slots and inputs carry no category; the model resolves them to the step item by id.
                        setSelectedSlotItem(item as StepItem);
                    }}
                />

                <section
                    className="builder__detail"
                    key={displaySlotItem ? getItemUniqueId(displaySlotItem) : 'instructions'}
                    aria-label={openStepTitle}
                >
                    {renderDetail()}
                </section>
            </div>

            <StepToolbar
                doneSteps={doneSteps}
                totalSteps={items.length}
                canGoPrevious={displaySlotItem !== null}
                onPrevious={handlePreviousClick}
                showAutoPick={isAutoPickEligible}
                onAutoPick={handleAutoPick}
                nextLabel={nextButtonLabel}
                nextIcon={nextIcon}
                nextDisabled={displaySlotItem !== null && !isCurrentSelectionFilled && !isComplete}
                onNext={handleNextOrSaveClick}
            />
        </div>
    );
};
