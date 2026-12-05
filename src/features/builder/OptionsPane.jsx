import React from 'react';
import { useLocale } from '../../i18n';
import { builderActions } from './builderActions';
import { OptionGrid } from './OptionGrid';
import { planOptionSelection } from './slotMatching';
import { CATEGORIES, STEP_DEFINITIONS } from './steps';
import 'mdui/components/icon.js';

/** Title of the options pane for a slot, group or merged step. */
function paneTitle(displaySlotItem, t, localize) {
    if (displaySlotItem.type === 'MergedCategory') {
        const stepKey = displaySlotItem.step || displaySlotItem.category;
        return t(`builder.steps.${stepKey}`, displaySlotItem.title || STEP_DEFINITIONS[stepKey]?.title || CATEGORIES[displaySlotItem.category]?.title || displaySlotItem.category);
    }
    if (displaySlotItem.type === 'Group') {
        const firstNode = displaySlotItem.items?.[0]?.node;
        return firstNode?.id
            ? localize(firstNode.id, 'name', displaySlotItem.id)
            : (firstNode?.name ? localize(firstNode.name.toLowerCase(), 'name', displaySlotItem.id) : displaySlotItem.id);
    }
    return displaySlotItem.node?.id
        ? localize(displaySlotItem.node.id, 'name', displaySlotItem.node?.displayName || displaySlotItem.node?.name || displaySlotItem.title)
        : (displaySlotItem.node?.displayName || displaySlotItem.node?.name || displaySlotItem.title);
}

/** Options of a slot, a group of slots or a merged step, with the step title and actions. */
export const OptionsPane = ({ displaySlotItem, options, limitReached, characterData, autoPickButton, nextButton }) => {
    const { t, localize } = useLocale();
    const isMerged = displaySlotItem.type === 'MergedCategory';

    const handleOptionSelect = (option) => {
        const fills = planOptionSelection(displaySlotItem, option, builderActions.getSlotOptions, builderActions.getProperty, characterData);
        builderActions.batchFill(fills);
    };

    return (
        <div
            className="options-pane"
            key={isMerged ? `merged-pane-${displaySlotItem.id || displaySlotItem.category}` : (displaySlotItem.type === 'Group' ? displaySlotItem.id : JSON.stringify(displaySlotItem.logicalPath))}
        >
            <div className="options-pane-header">
                <div className="options-pane-title-group">
                    <span className="options-pane-title">{paneTitle(displaySlotItem, t, localize)}</span>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {autoPickButton}
                        {nextButton}
                    </div>
                </div>
            </div>

            {options.length === 0 ? (
                <div className="instructions-panel">
                    <mdui-icon name="info" class="instructions-icon"></mdui-icon>
                    <span className="instructions-title">{t('builder.noOptionsTitle', 'No Options Available')}</span>
                    <p className="instructions-text">{t('builder.noOptionsText', 'There are no available choices that fit the prerequisites for this slot.')}</p>
                </div>
            ) : (
                <OptionGrid
                    options={options}
                    displaySlotItem={displaySlotItem}
                    limitReached={limitReached}
                    characterData={characterData}
                    onSelect={handleOptionSelect}
                />
            )}
        </div>
    );
};
