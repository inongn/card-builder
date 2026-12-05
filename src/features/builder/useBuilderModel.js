import React from 'react';
import { builderActions } from './builderActions';
import { collectRenderableNodes, isSameSlotItem } from './nodes';
import { aggregateCategoryOptions, getMergedCategoryHardcodedNodes, isSpell, slotItemOptions } from './optionLists';
import { STEP_DEFINITIONS, buildStepItems, getAvailableCategories, getCategoryStats, isBuilderComplete } from './steps';

const firstNameItem = (propertyTree, characterData) =>
    collectRenderableNodes(propertyTree, characterData).find(item => item.type === 'Input' && (item.node.id === 'name' || item.node.name === 'name'));

/**
 * The builder's view of the session: the renderable nodes, the step items and statistics derived from them,
 * and the selected item (kept valid as the tree changes).
 */
export function useBuilderModel({ propertyTree, characterData, selectedCategory, setSelectedCategory, isNewCharacterCreation, setIsNewCharacterCreation, isMobile, t }) {
    const [selectedSlotItem, setSelectedSlotItem] = React.useState(() => {
        if ((isNewCharacterCreation || !isMobile) && propertyTree) {
            const first = firstNameItem(propertyTree, characterData);
            if (first) return { ...first, category: 'origin' };
        }
        return null;
    });

    const mountedRef = React.useRef(false);
    React.useEffect(() => {
        if (!mountedRef.current && propertyTree) {
            mountedRef.current = true;
            setSelectedCategory('origin');
            if (isNewCharacterCreation || !isMobile) {
                const first = firstNameItem(propertyTree, characterData);
                if (first) setSelectedSlotItem({ ...first, category: 'origin' });
            } else {
                setSelectedSlotItem(null);
            }
        }
    }, [propertyTree, characterData, setSelectedCategory, isNewCharacterCreation, isMobile]);

    const renderableNodes = React.useMemo(() => (propertyTree ? collectRenderableNodes(propertyTree, characterData) : []), [propertyTree, characterData]);

    const availableCategories = React.useMemo(() => (propertyTree ? getAvailableCategories(renderableNodes) : []), [propertyTree, renderableNodes]);
    const isComplete = React.useMemo(() => (propertyTree ? isBuilderComplete(renderableNodes, characterData) : true), [propertyTree, characterData, renderableNodes]);
    const categoryStats = React.useMemo(() => (propertyTree ? getCategoryStats(renderableNodes, characterData) : {}), [propertyTree, characterData, renderableNodes]);

    // Default to the first available category if the current selection is invalid
    React.useEffect(() => {
        if (selectedCategory && availableCategories.length > 0 && !availableCategories.includes(selectedCategory)) {
            setSelectedCategory(availableCategories[0]);
        }
    }, [availableCategories, selectedCategory, setSelectedCategory]);

    const items = React.useMemo(
        () => buildStepItems(renderableNodes, stepKey => t(`builder.steps.${stepKey}`, STEP_DEFINITIONS[stepKey].title)),
        [renderableNodes, t],
    );

    React.useEffect(() => {
        if (isNewCharacterCreation) setIsNewCharacterCreation(false);
    }, [isNewCharacterCreation, setIsNewCharacterCreation]);

    // Determine the displayed item synchronously to prevent UI flicker
    const categoryItems = items.filter(item => item.category === selectedCategory);
    const matchedItem = categoryItems.find(item => isSameSlotItem(item, selectedSlotItem));
    let displaySlotItem = matchedItem || null;
    let newSlotItemToSet = selectedSlotItem;

    if (categoryItems.length > 0) {
        if (!matchedItem) {
            if (isMobile) {
                displaySlotItem = null;
                newSlotItemToSet = null;
            } else {
                displaySlotItem = categoryItems[0] || null;
                newSlotItemToSet = displaySlotItem;
            }
        }
    } else {
        displaySlotItem = null;
        newSlotItemToSet = null;
    }

    React.useEffect(() => {
        if (!isSameSlotItem(newSlotItemToSet, selectedSlotItem)) setSelectedSlotItem(newSlotItemToSet);
    }, [newSlotItemToSet, selectedSlotItem]);

    /** Ability score inputs by pool and ability: `{ allocated: { str: item, ... }, origin: {...}, asi: {...} }`. */
    const abilityNodesMap = React.useMemo(() => {
        const map = { allocated: {}, origin: {}, asi: {} };
        renderableNodes.forEach(item => {
            if (item.type === 'Input') {
                const match = item.node.name.match(/^(allocated|origin|asi)_(str|dex|con|int|wis|cha)$/);
                if (match) map[match[1]][match[2]] = item;
            }
        });
        return map;
    }, [renderableNodes]);

    return { selectedSlotItem, setSelectedSlotItem, renderableNodes, availableCategories, isComplete, categoryStats, items, displaySlotItem, abilityNodesMap };
}

/** Options shown for the displayed item (empty for abilities and plain inputs). */
export function useDisplayOptions(displaySlotItem, propertyTree, characterData) {
    return React.useMemo(() => {
        if (!displaySlotItem || displaySlotItem.type === 'Abilities' || displaySlotItem.type === 'Input') return [];

        if (displaySlotItem.type === 'MergedCategory') {
            const stepKey = displaySlotItem.step || displaySlotItem.category;
            const hardcodedNodes = getMergedCategoryHardcodedNodes(propertyTree, characterData, stepKey);
            const aggregated = aggregateCategoryOptions(displaySlotItem.items, builderActions.getSlotOptions, builderActions.getProperty, hardcodedNodes, characterData);
            return stepKey === 'spellcasting' ? aggregated.filter(isSpell) : aggregated;
        }
        return slotItemOptions(displaySlotItem, builderActions.getSlotOptions, builderActions.getProperty, characterData);
    }, [displaySlotItem, propertyTree, characterData]);
}
