import React from 'react';
import type { Character, TreeNode } from '../../engine/build';
import { builderActions } from './builderActions';
import { collectRenderableNodes, isSameSlotItem } from './nodes';
import type { RenderableItem, Stat, StepItem } from './nodes';
import { aggregateCategoryOptions, getMergedCategoryHardcodedNodes, isSpell, slotItemOptions } from './optionLists';
import type { Opt } from './optionLists';
import { STEP_DEFINITIONS, buildStepItems, getAvailableCategories, getCategoryStats, isBuilderComplete } from './steps';
import type { StepStat } from './steps';

/** Ability score inputs by pool and ability: `{ allocated: { str: item, ... }, origin: {...}, asi: {...} }`. */
export type AbilityNodesMap = Record<'allocated' | 'origin' | 'asi', Partial<Record<Stat, RenderableItem>>>;

const firstNameItem = (propertyTree: TreeNode, characterData: Character): RenderableItem | undefined =>
    collectRenderableNodes(propertyTree, characterData).find(item => item.type === 'Input' && (item.node.id === 'name' || item.node.name === 'name'));

export interface BuilderModelInput {
    propertyTree: TreeNode | null;
    characterData: Character;
    selectedCategory: string | null;
    setSelectedCategory: (category: string | null) => void;
    isNewCharacterCreation: boolean;
    setIsNewCharacterCreation: (value: boolean) => void;
    isMobile: boolean;
    t: (key: string, fallback?: string) => string;
}

export interface BuilderModel {
    selectedSlotItem: StepItem | null;
    setSelectedSlotItem: (item: StepItem | null) => void;
    renderableNodes: RenderableItem[];
    availableCategories: string[];
    isComplete: boolean;
    categoryStats: Record<string, StepStat>;
    items: StepItem[];
    displaySlotItem: StepItem | null;
    abilityNodesMap: AbilityNodesMap;
}

/**
 * The builder's view of the session: the renderable nodes, the step items and statistics derived from them,
 * and the selected item (kept valid as the tree changes).
 */
export function useBuilderModel({ propertyTree, characterData, selectedCategory, setSelectedCategory, isNewCharacterCreation, setIsNewCharacterCreation, isMobile, t }: BuilderModelInput): BuilderModel {
    const [selectedSlotItem, setSelectedSlotItem] = React.useState<StepItem | null>(() => {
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

    const availableCategories = React.useMemo<string[]>(() => (propertyTree ? getAvailableCategories(renderableNodes) : []), [propertyTree, renderableNodes]);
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

    const abilityNodesMap = React.useMemo(() => {
        const map: AbilityNodesMap = { allocated: {}, origin: {}, asi: {} };
        renderableNodes.forEach(item => {
            if (item.type === 'Input') {
                const match = item.node.name.match(/^(allocated|origin|asi)_(str|dex|con|int|wis|cha)$/);
                if (match) map[match[1] as keyof AbilityNodesMap][match[2] as Stat] = item;
            }
        });
        return map;
    }, [renderableNodes]);

    return { selectedSlotItem, setSelectedSlotItem, renderableNodes, availableCategories, isComplete, categoryStats, items, displaySlotItem, abilityNodesMap };
}

/** Options shown for the displayed item (empty for abilities and plain inputs). */
export function useDisplayOptions(displaySlotItem: StepItem | null, propertyTree: TreeNode | null, characterData: Character): Opt[] {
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
