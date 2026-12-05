import React from 'react';
import { useLocale } from '../../i18n';
import { OptionCard } from './OptionCard';
import { sectionOptions } from './optionLists';

/** The option cards of a step with section headers (spell levels, feat kinds, equipment kinds...). */
export const OptionGrid = ({ options, displaySlotItem, limitReached, characterData, onSelect }) => {
    const { t } = useLocale();
    const isMerged = displaySlotItem.type === 'MergedCategory';
    const isGroup = displaySlotItem.type === 'Group';

    return (
        <div className="options-list">
            {sectionOptions(options, t).map(row => {
                if (row.kind === 'header') {
                    return <div className="section-title" key={row.key}>{row.title}</div>;
                }
                const { option } = row;
                const isSelected = isMerged
                    ? option.isSelected
                    : (isGroup
                        ? displaySlotItem.items.some(i => i.node.filled?.id === option.id)
                        : displaySlotItem.node.filled?.id === option.id);

                const isDisabled = isMerged
                    ? option.isDisabled
                    : (option.isDisabled || (limitReached && !isSelected));

                return (
                    <OptionCard
                        key={option.id}
                        option={option}
                        isSelected={isSelected}
                        disabled={isDisabled}
                        onClick={() => onSelect(option)}
                        characterData={characterData}
                    />
                );
            })}
        </div>
    );
};
