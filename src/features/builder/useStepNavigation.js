import React from 'react';
import { isSameSlotItem } from './nodes';

/** Whether a step item needs nothing more from the user. */
export function isItemFilled(item, categoryStats) {
    if (!item) return false;
    if (item.type === 'Input') return (item.node.value ?? item.node.default ?? '') !== '';
    if (item.type === 'Slot') return !!item.node.filled;
    if (item.type === 'Group' || item.type === 'MergedCategory') return item.items.every(i => i.node.filled);
    if (item.type === 'Ally') return item.items.filter(i => i.type === 'Slot').every(i => i.node.filled);
    if (item.type === 'Abilities') return !!categoryStats['stats']?.isComplete;
    return false;
}

/** Number of picks (or ability points) still missing in an item. */
function missingCount(item, categoryStats) {
    if (item.type === 'Group' || item.type === 'MergedCategory') return item.items.filter(i => !i.node.filled).length;
    if (item.type === 'Ally') return item.items.filter(i => i.type === 'Slot' && !i.node.filled).length;
    if (item.type === 'Abilities') return categoryStats['stats']?.pending || 0;
    return 1;
}

/** Next / Previous / Save behaviour: moving through the step items, the button label and the Enter shortcut. */
export function useStepNavigation({ items, displaySlotItem, categoryStats, isComplete, isMobileOverlayActive, selectedCategory, setSelectedCategory, setSelectedSlotItem, onSave, t, lang }) {
    const isCurrentSelectionFilled = React.useMemo(() => isItemFilled(displaySlotItem, categoryStats), [displaySlotItem, categoryStats]);

    const goTo = (item) => {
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
        let nextItem;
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
        if (displaySlotItem.type === 'Abilities') return t('builder.assignN', 'Assign {n}').replace('{n}', missing);
        return t('builder.pickN', 'Pick {n}').replace('{n}', missing);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `lang` re-translates the label
    }, [displaySlotItem, isCurrentSelectionFilled, isComplete, categoryStats, isMobileOverlayActive, t, lang]);

    const handleNextOrSaveClick = () => {
        if (!isComplete) handleNextClick();
        else if (isMobileOverlayActive) setSelectedSlotItem(null);
        else onSave();
    };

    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key !== 'Enter') return;
            if ((e.target?.tagName?.toUpperCase() || '') === 'TEXTAREA') return;
            if (!isCurrentSelectionFilled && !isComplete) return;
            if (e.target && typeof e.target.blur === 'function') e.target.blur();
            e.preventDefault();
            handleNextOrSaveClick();
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    });

    return { isCurrentSelectionFilled, nextButtonLabel, handlePreviousClick, handleNextOrSaveClick };
}
