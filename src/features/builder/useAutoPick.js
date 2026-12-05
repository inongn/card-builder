import React from 'react';
import { autoPickStep, computeAutoPickAbilities, computeAutoPickChoices, hasAutoPickSetup } from './autoPick';
import { builderActions } from './builderActions';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

/** Auto-pick for the displayed item: whether a preset applies and the action that applies it. */
export function useAutoPick({ displaySlotItem, characterData, options, abilityNodesMap }) {
    const isAutoPickEligible = React.useMemo(
        () => (displaySlotItem ? hasAutoPickSetup(displaySlotItem, characterData, options) : false),
        [displaySlotItem, characterData, options],
    );

    const hasSelectedClass = Boolean(characterData?.meta?.class);

    const handleAutoPick = React.useCallback(() => {
        if (!displaySlotItem || !hasSelectedClass) return;

        if (displaySlotItem.type === 'Abilities') {
            const pools = computeAutoPickAbilities(characterData);
            ABILITIES.forEach(stat => {
                for (const pool of ['allocated', 'origin', 'asi']) {
                    const input = abilityNodesMap[pool]?.[stat];
                    if (input?.logicalPath) builderActions.setInput(input.logicalPath, pools[pool][stat]);
                }
            });
            return;
        }

        const fills = computeAutoPickChoices({
            poolStep: autoPickStep(displaySlotItem),
            displaySlotItem,
            options,
            characterData,
            getSlotOptions: builderActions.getSlotOptions,
            getProperty: builderActions.getProperty,
        });
        builderActions.batchFill(fills);
    }, [displaySlotItem, hasSelectedClass, characterData, abilityNodesMap, options]);

    return { isAutoPickEligible, handleAutoPick };
}
