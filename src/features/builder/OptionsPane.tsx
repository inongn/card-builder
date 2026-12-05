import type React from 'react';
import type { Character } from '../../engine/build';
import { useLocale } from '../../i18n';
import { builderActions } from './builderActions';
import type { StepItem } from './nodes';
import { OptionGrid } from './OptionGrid';
import type { Opt } from './optionLists';
import { planOptionSelection } from './slotMatching';
import { groupTitle, mergedStepTitle } from './titles';
import type { Localize, Translate } from './titles';
import 'mdui/components/icon.js';

/** Title of the options pane for a slot, group or merged step. */
function paneTitle(displaySlotItem: StepItem, t: Translate, localize: Localize): string | undefined {
    if (displaySlotItem.type === 'MergedCategory') return mergedStepTitle(displaySlotItem, t);
    if (displaySlotItem.type === 'Group') return groupTitle(displaySlotItem, localize);
    const node = displaySlotItem.node;
    return node?.id
        ? localize(node.id, 'name', node.displayName || node.name || displaySlotItem.title)
        : (node?.displayName || node?.name || displaySlotItem.title);
}

/** Options of a slot, a group of slots or a merged step, with the step title and actions. */
export interface OptionsPaneProps {
    displaySlotItem: StepItem;
    options: Opt[];
    limitReached: boolean;
    characterData: Character;
    autoPickButton: React.ReactNode;
    nextButton: React.ReactNode;
}

export const OptionsPane = ({ displaySlotItem, options, limitReached, characterData, autoPickButton, nextButton }: OptionsPaneProps) => {
    const { t, localize } = useLocale();
    const isMerged = displaySlotItem.type === 'MergedCategory';

    const handleOptionSelect = (option: Opt) => {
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
                    <div className="options-pane-actions">
                        {autoPickButton}
                        {nextButton}
                    </div>
                </div>
            </div>

            {options.length === 0 ? (
                <div className="instructions-panel">
                    <mdui-icon name="info" className="instructions-icon"></mdui-icon>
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
