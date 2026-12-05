import React from 'react';
import type { Character } from '../../engine/build';
import { useLocale } from '../../i18n';
import { builderActions } from './builderActions';
import type { RenderableItem, StepItem } from './nodes';
import { OptionCard } from './OptionCard';
import 'mdui/components/text-field.js';

/** Companion, steed and familiar steps: a name field plus one section of options per slot. */
export const AllyPane = ({ allyItem, characterData, nextButton }: { allyItem: StepItem; characterData: Character; nextButton: React.ReactNode }) => {
    const { t, localize } = useLocale();
    const { allyType, title, items: allyItems = [] } = allyItem;

    const nameInput = allyItems.find(i => i.type === 'Input');
    const typeSlot = allyItems.find(i => i.type === 'Slot' && (i.node.id?.toLowerCase().includes('type') || i.node.name?.toLowerCase().includes('type') || i.node.id === 'primalCompanion'));
    const envSlot = allyItems.find(i => i.type === 'Slot' && (i.node.id?.toLowerCase().includes('environment') || i.node.name?.toLowerCase().includes('environment')));

    const otherSlots = allyItems.filter(i => i.type === 'Slot' && i !== typeSlot && i !== envSlot);

    const orderedNodes = [nameInput, typeSlot, envSlot, ...otherSlots].filter((item): item is RenderableItem => item !== undefined);

    return (
        <div className="options-pane ally-pane" key={`ally-pane-${allyType}`}>
            <div className="options-pane-header">
                <div className="options-pane-title-group">
                    <span className="options-pane-title">{t(`builder.steps.${allyType}`, title)}</span>
                    {nextButton}
                </div>
            </div>

            <div className="options-list">
                {orderedNodes.flatMap(item => {
                    if (item.type === 'Input') {
                        const val = item.node.value ?? item.node.default ?? '';
                        const defaultLabel = (item.node.label as string | undefined) || item.node.displayName || item.node.name;
                        const sectionLabel = item.node.id ? localize(item.node.id, 'name', defaultLabel) : defaultLabel;
                        return [
                            <div key={`title-input-${item.node.id || item.node.name}`} className="section-title">
                                {sectionLabel}
                            </div>,
                            <div key={`input-${item.node.id || item.node.name}`} className="ally-input">
                                <mdui-text-field
                                    className="ally-input__field"
                                    variant="outlined"
                                    type="text"
                                    value={String(val)}
                                    onInput={(e) => builderActions.setInput(item.logicalPath, (e.target as HTMLInputElement).value)}
                                />
                            </div>
                        ];
                    }

                    const slotNode = item.node;
                    const defaultSlotTitle = slotNode.displayName || slotNode.name;
                    const slotTitle = slotNode.id ? localize(slotNode.id, 'name', defaultSlotTitle) : defaultSlotTitle;
                    let opts = builderActions.getSlotOptions(slotNode);

                    const currentFilled = slotNode.filled;
                    if (currentFilled && !opts.some(o => o.id === currentFilled.id)) {
                        opts = [...opts, { ...currentFilled, displayName: currentFilled.displayName || currentFilled.name }];
                    }

                    const sectionTitleElement = (
                        <div key={`title-slot-${slotNode.id || slotNode.name}`} className="section-title">
                            {slotTitle}
                        </div>
                    );

                    const cardElements = opts.map(opt => {
                        const fullOpt = builderActions.getProperty(opt.id) || opt;
                        const optTitle = fullOpt.displayName || fullOpt.name || opt.id;
                        const isSelected = slotNode.filled?.id === opt.id;

                        return (
                            <OptionCard
                                key={opt.id}
                                option={{ ...fullOpt, displayName: optTitle }}
                                isSelected={isSelected}
                                disabled={false}
                                onClick={() => {
                                    if (isSelected) {
                                        builderActions.clearSlot(item.logicalPath);
                                    } else {
                                        builderActions.fillSlot(item.logicalPath, opt.id);
                                    }
                                }}
                                characterData={characterData}
                            />
                        );
                    });

                    return [sectionTitleElement, ...cardElements];
                })}
            </div>
        </div>
    );
};
