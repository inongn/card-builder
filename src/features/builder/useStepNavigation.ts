import React from 'react';
import { isSameSlotItem } from './nodes';
import type { StepItem } from './nodes';
import type { StepStat } from './steps';

type CategoryStats = Record<string, StepStat>;

/** Whether a step item needs nothing more from the user. */
export function isItemFilled(item: StepItem | null | undefined, categoryStats: CategoryStats): boolean {
    if (!item) return false;
    if (item.type === 'Input') return (item.node?.value ?? item.node?.default ?? '') !== '';
    if (item.type === 'Slot') return !!item.node?.filled;
    if (item.type === 'Group' || item.type === 'MergedCategory') return (item.items ?? []).every(i => i.node.filled);
    if (item.type === 'Ally') return (item.items ?? []).filter(i => i.type === 'Slot').every(i => i.node.filled);
    if (item.type === 'Abilities') return !!categoryStats['stats']?.isComplete;
    return false;
}

/** Number of picks (or ability points) still missing in an item. */
function missingCount(item: StepItem, categoryStats: CategoryStats): number {
    if (item.type === 'Group' || item.type === 'MergedCategory') return (item.items ?? []).filter(i => !i.node.filled).length;
    if (item.type === 'Ally') return (item.items ?? []).filter(i => i.type === 'Slot' && !i.node.filled).length;
    if (item.type === 'Abilities') return categoryStats['stats']?.pending || 0;
    return 1;
}

export interface StepNavigationInput {
    items: StepItem[];
    displaySlotItem: StepItem | null;
    categoryStats: CategoryStats;
    isComplete: boolean;
    isMobileOverlayActive: boolean;
    selectedCategory: string | null;
    setSelectedCategory: (category: string | null) => void;
    setSelectedSlotItem: (item: StepItem | null) => void;
    onSave: () => void;
    t: (key: string, fallback?: string) => string;
}

export interface StepNavigation {
    isCurrentSelectionFilled: boolean;
    nextButtonLabel: string;
    handlePreviousClick: () => void;
    handleNextOrSaveClick: () => void;
}

/** Next / Previous / Save behaviour: moving through the step items, the button label and the Enter shortcut. */
export function useStepNavigation({ items, displaySlotItem, categoryStats, isComplete, isMobileOverlayActive, selectedCategory, setSelectedCategory, setSelectedSlotItem, onSave, t }: StepNavigationInput): StepNavigation {
    const isCurrentSelectionFilled = React.useMemo(() => isItemFilled(displaySlotItem, categoryStats), [displaySlotItem, categoryStats]);

    const goTo = (item: StepItem) => {
        if (item.category !== selectedCategory) setSelectedCategory(item.category);
        setSelectedSlotItem(item);
    };

    const handleNextClick = () => {
        if (!displaySlotItem) {
            if (items.length > 0) {
                setSelectedCategory(items[0].category);
                setSelectedSlotItem(items[0]);
            }
            return;
        }

        const currentIndex = items.findIndex(item => isSameSlotItem(item, displaySlotItem));
        let nextItem: StepItem | undefined;
        if (currentIndex !== -1 && currentIndex + 1 < items.length) {
            nextItem = items[currentIndex + 1];
        } else {
            // Last item: jump to the first unfilled item in the builder, or wrap to the first
            nextItem = items.find(item => !isItemFilled(item, categoryStats)) || items[0];
        }
        if (nextItem) goTo(nextItem);
    };

    const handlePreviousClick = () => {
        if (!displaySlotItem || items.length === 0) return;
        const currentIndex = items.findIndex(item => isSameSlotItem(item, displaySlotItem));
        const prevItem = currentIndex > 0 ? items[currentIndex - 1] : items[items.length - 1];
        if (prevItem) goTo(prevItem);
    };

    const nextButtonLabel = React.useMemo(() => {
        if (isComplete) return isMobileOverlayActive ? t('builder.review', 'Review') : t('builder.save', 'Save');
        if (isCurrentSelectionFilled || !displaySlotItem) return t('builder.next', 'Next');
        if (displaySlotItem.type === 'Input' || displaySlotItem.type === 'Slot') return t('builder.next', 'Next');

        const missing = missingCount(displaySlotItem, categoryStats);
        if (displaySlotItem.type === 'Abilities') return t('builder.assignN', 'Assign {n}').replace('{n}', String(missing));
        return t('builder.pickN', 'Pick {n}').replace('{n}', String(missing));
    }, [displaySlotItem, isCurrentSelectionFilled, isComplete, categoryStats, isMobileOverlayActive, t]);

    const handleNextOrSaveClick = () => {
        if (!isComplete) handleNextClick();
        else if (isMobileOverlayActive) setSelectedSlotItem(null);
        else onSave();
    };

    // Enter advances (or saves) once the current step is filled. The handler always sees the latest state, so the
    // listener is attached once.
    const onEnter = React.useEffectEvent((e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        const target = e.target as HTMLElement | null;
        if (target?.tagName?.toUpperCase() === 'TEXTAREA') return;
        if (!isCurrentSelectionFilled && !isComplete) return;
        target?.blur?.();
        e.preventDefault();
        handleNextOrSaveClick();
    });
    React.useEffect(() => {
        const listener = (e: KeyboardEvent) => onEnter(e);
        window.addEventListener('keydown', listener, true);
        return () => window.removeEventListener('keydown', listener, true);
    }, []);

    return { isCurrentSelectionFilled, nextButtonLabel, handlePreviousClick, handleNextOrSaveClick };
}
