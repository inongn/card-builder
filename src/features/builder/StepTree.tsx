import React from 'react';
import type { Character, TreeNode } from '../../engine/build';
import { useLocale } from '../../i18n';
import { getAssetUrl } from '../../ui/artwork';
import { abilityInputLabel } from './abilityLabels';
import { builderActions } from './builderActions';
import { collectRenderableNodes, getItemUniqueId } from './nodes';
import type { RenderableItem, StepItem } from './nodes';
import { STEP_DEFINITIONS, MERGED_CATEGORIES, categorizeNode } from './steps';
import type { StepKey } from './steps';
import 'mdui/components/avatar.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/icon.js';

/** What a row of the tree selects: a step item, or a bare slot or input. */
export type SelectableItem = StepItem | RenderableItem;

export interface StepTreeProps {
    tree: TreeNode | null;
    char: Character;
    filterCategory: string;
    /** Unique id (`getItemUniqueId`) of the open step item. */
    selectedSlotPath: string | null;
    onSelectSlot?: (item: SelectableItem) => void;
    /** Whether the ability scores step needs nothing more (its row has no picked value of its own to read). */
    abilitiesComplete?: boolean;
}

/** The status icon and class of a step row: a check once the step needs nothing more, an empty circle before. */
const rowStatus = (filled: boolean) => ({
    icon: filled ? 'check_circle' : 'radio_button_unchecked',
    className: `step-row ${filled ? 'is-filled' : ''}`,
});

/** The tree of steps shown under one category of the step navigation. */
export function StepTree({
    tree,
    char,
    filterCategory,
    selectedSlotPath,
    onSelectSlot,
    abilitiesComplete = false,
}: StepTreeProps) {
    const { t, localize } = useLocale();

    if (!tree) return null;

    const renderableNodes = collectRenderableNodes(tree, char);

    /** Display name of the picked option: translated when it has an id. */
    const filledName = (filled: TreeNode['filled']): string => {
        const name = (filled?.displayName || filled?.name || '') as string;
        return filled?.id ? (localize(filled.id, 'name', name) ?? '') : name;
    };

    const renderInputCard = (item: RenderableItem) => {
        const { node } = item;
        const isActive = selectedSlotPath === getItemUniqueId(item);
        const isAbilityInput = /^(allocated|origin|asi)_/.test(node.name);

        const defaultLabel = node.displayName || node.name;
        const label = isAbilityInput ? abilityInputLabel(node.name, t) : localize(node.id, 'name', defaultLabel);

        // The portrait's value is a file path or a reference to an upload: show the picture, not the value
        const portraitUrl = node.id === 'image' ? getAssetUrl(String(node.value ?? '')) : '';
        const value = node.id === 'image' ? portraitUrl : (node.value ?? node.default ?? '') as string | number;

        const handleCardClick = () => {
            if (onSelectSlot) {
                onSelectSlot(item);
            }
        };

        return (
            <mdui-list-item
                rounded
                key={`input-card-${getItemUniqueId(item)}`}
                onClick={handleCardClick}
                active={isActive}
                icon={rowStatus(value !== '').icon}
                className={rowStatus(value !== '').className}
            >
                {portraitUrl && <mdui-avatar slot="end-icon" src={portraitUrl}></mdui-avatar>}
                {label}
                <span slot="description">
                    {portraitUrl ? t('builder.portraitChosen', 'Chosen') : value !== '' ? value : t('builder.notConfigured', 'Not configured')}
                </span>
            </mdui-list-item>
        );
    };

    const renderSlot = (item: RenderableItem) => {
        const { node } = item;
        const filledValue = filledName(node.filled);
        const isActive = selectedSlotPath === getItemUniqueId(item);
        const label = localize(node.id, 'name', node.displayName || node.name);

        const handleCardClick = () => {
            if (onSelectSlot) {
                onSelectSlot(item);
            }
        };

        const handleClearClick = (e: React.SyntheticEvent) => {
            e.stopPropagation();
            builderActions.clearSlot(item.logicalPath);
        };

        return (
            <mdui-list-item
                rounded
                key={`slot-${getItemUniqueId(item)}`}
                onClick={handleCardClick}
                active={isActive}
                icon={rowStatus(!!filledValue).icon}
                className={rowStatus(!!filledValue).className}
            >
                {filledValue && (
                    <mdui-button-icon
                        icon="clear"
                        onClick={handleClearClick}
                        variant="standard"
                        slot="end-icon"
                        aria-label={t('common.clear', 'Clear')}
                    ></mdui-button-icon>
                )}

                {label}
                <span slot="description">
                    {filledValue || t('builder.selectOption', 'Select...')}
                </span>
            </mdui-list-item>
        );
    };

    const renderGroupedSlotCard = (groupName: string, groupItems: RenderableItem[]) => {
        const groupItem: StepItem = { type: 'Group', id: groupName, items: groupItems, category: filterCategory };
        const pathStr = `group-${groupName}`;
        const isActive = selectedSlotPath === getItemUniqueId(groupItem);
        const filledValues = groupItems.map(item => filledName(item.node.filled)).filter(Boolean);
        const totalCount = groupItems.length;
        const filledCount = filledValues.length;

        const handleCardClick = () => {
            if (onSelectSlot) {
                onSelectSlot(groupItem);
            }
        };

        const handleClearAll = (e: React.SyntheticEvent) => {
            e.stopPropagation();
            groupItems.forEach(item => {
                if (item.node.filled) {
                    builderActions.clearSlot(item.logicalPath);
                }
            });
        };

        const groupNode = groupItems[0]?.node;
        const localizedGroupName = groupNode?.id
            ? localize(groupNode.id, 'name', groupName)
            : (groupNode?.name ? localize(groupNode.name.toLowerCase(), 'name', groupName) : groupName);

        return (
            <mdui-list-item
                rounded
                key={pathStr}
                onClick={handleCardClick}
                active={isActive}
                icon={rowStatus(filledCount === totalCount).icon}
                className={rowStatus(filledCount === totalCount).className}
            >
                {filledCount > 0 && (
                    <mdui-button-icon
                        icon="clear"
                        onClick={handleClearAll}
                        variant="standard"
                        slot="end-icon"
                        aria-label={t('common.clear', 'Clear')}
                    ></mdui-button-icon>
                )}
                {localizedGroupName}
                <span slot="description">
                    {filledCount > 0 ? filledValues.join(', ') : `${t('builder.selectOption', 'Select...')} (${totalCount})`}
                </span>
            </mdui-list-item>
        );
    };

    const renderSingleMergedCard = (cardId: string, title: string, slotItems: RenderableItem[], categoryKey: string, stepKey: string) => {
        const localizedTitle = stepKey ? t(`builder.steps.${stepKey}`, title) : title;
        const mergedItem: StepItem = { type: 'MergedCategory', category: categoryKey, step: stepKey, id: cardId, title: localizedTitle, items: slotItems };
        const filledValues = slotItems.map(item => filledName(item.node.filled)).filter(Boolean);
        const totalCount = slotItems.length;
        const filledCount = filledValues.length;

        const isActive = selectedSlotPath === getItemUniqueId(mergedItem);

        const handleCardClick = () => {
            if (onSelectSlot) {
                onSelectSlot(mergedItem);
            }
        };

        const handleClearAll = (e: React.SyntheticEvent) => {
            e.stopPropagation();
            slotItems.forEach(item => {
                if (item.node.filled) {
                    builderActions.clearSlot(item.logicalPath);
                }
            });
        };

        return (
            <mdui-list-item
                rounded
                key={cardId}
                onClick={handleCardClick}
                active={isActive}
                icon={rowStatus(filledCount === totalCount).icon}
                className={rowStatus(filledCount === totalCount).className}
            >
                {filledCount > 0 && (
                    <mdui-button-icon
                        icon="clear"
                        onClick={handleClearAll}
                        variant="standard"
                        aria-label={t('common.clear', 'Clear')}
                        slot="end-icon"
                    ></mdui-button-icon>
                )}
                {localizedTitle}
                <span slot="description">
                    {filledCount > 0 ? filledValues.join(', ') : `${t('builder.selectOption', 'Select...')} (${totalCount})`}
                </span>
            </mdui-list-item>
        );
    };

    const renderAllyCard = (allyType: string, allyItems: RenderableItem[]) => {
        if (!allyItems || allyItems.length === 0) return null;

        const defaultTitle = STEP_DEFINITIONS[allyType as StepKey]?.title || allyType;
        const title = t(`builder.steps.${allyType}`, defaultTitle);
        const allyItem: StepItem = {
            type: 'Ally',
            allyType: allyType,
            id: `ally-${allyType}`,
            title: title,
            items: allyItems,
            category: 'arsenal',
            step: allyType
        };

        const filledValues = allyItems
            .map(item => {
                if (item.type === 'Input') {
                    return item.node.value ?? item.node.default ?? '';
                }
                return item.node.filled?.displayName || item.node.filled?.name || '';
            })
            .filter(Boolean);

        const isActive = selectedSlotPath === getItemUniqueId(allyItem);

        const handleCardClick = () => {
            if (onSelectSlot) {
                onSelectSlot(allyItem);
            }
        };

        const handleClearAll = (e: React.SyntheticEvent) => {
            e.stopPropagation();
            allyItems.forEach(item => {
                if (item.type === 'Input') {
                    builderActions.setInput(item.logicalPath, '');
                } else if (item.type === 'Slot' && item.node.filled) {
                    builderActions.clearSlot(item.logicalPath);
                }
            });
        };

        return (
            <mdui-list-item
                rounded
                key={allyItem.id}
                onClick={handleCardClick}
                active={isActive}
                icon={rowStatus(allyItems.filter(i => i.type === 'Slot').every(i => i.node.filled)).icon}
                className={rowStatus(allyItems.filter(i => i.type === 'Slot').every(i => i.node.filled)).className}
            >
                {filledValues.length > 0 && (
                    <mdui-button-icon
                        icon="clear"
                        onClick={handleClearAll}
                        variant="standard"
                        aria-label={t('common.clear', 'Clear')}
                        slot="end-icon"
                    ></mdui-button-icon>
                )}
                {title}
                <span slot="description">
                    {filledValues.length > 0 ? filledValues.join(', ') : 'Configure ' + title}
                </span>
            </mdui-list-item>
        );
    };

    const groupSlots = (items: RenderableItem[]) => {
        const groups: Record<string, RenderableItem[]> = {};
        items.forEach(item => {
            if (item.type === 'Slot' && item.node.slotIndex !== undefined) {
                const baseName = (item.node.displayName || item.node.name).replace(/ #\d+$/, '');
                if (!groups[baseName]) groups[baseName] = [];
                groups[baseName].push(item);
            } else {
                const key = `${item.type}-${getItemUniqueId(item)}`;
                groups[key] = [item];
            }
        });
        return groups;
    };

    const renderSmartAbilitiesCard = () => {
        const abilitiesItem: StepItem = { type: 'Abilities', category: 'abilities', step: 'stats' };
        const isActive = selectedSlotPath === getItemUniqueId(abilitiesItem);
        return (
            <mdui-list-item
                rounded
                key="ability-scores-card"
                onClick={() => onSelectSlot && onSelectSlot(abilitiesItem)}
                active={isActive}
                icon={rowStatus(abilitiesComplete).icon}
                className={rowStatus(abilitiesComplete).className}
            >
                {t('builder.steps.stats', t('builder.scores', 'Ability Scores'))}
                <span slot="description">
                    {t('builder.configureScores', 'Configure Ability Scores')}
                </span>
            </mdui-list-item>
        );
    };

    const categorizedNodes: Record<string, RenderableItem[]> = {};

    renderableNodes.forEach(item => {
        const stepKey = categorizeNode(item);
        if (stepKey) {
            if (!categorizedNodes[stepKey]) categorizedNodes[stepKey] = [];
            categorizedNodes[stepKey].push(item);
        }
    });

    return (
        <React.Fragment>
            {Object.entries(STEP_DEFINITIONS)
                .filter(([, stepDef]) => !filterCategory || stepDef.category === filterCategory)
                .map(([stepKey, stepDef]) => {
                    const itemsForStep = categorizedNodes[stepKey] || [];
                    if (stepKey !== 'stats' && itemsForStep.length === 0) return null;

                    if (stepKey === 'stats') {
                        return renderSmartAbilitiesCard();
                    }

                    if (stepKey === 'companion' || stepKey === 'steed' || stepKey === 'familiar') {
                        return renderAllyCard(stepKey, itemsForStep);
                    }

                    if (stepKey === 'classOptions') {
                        const slotItems = itemsForStep.filter(i => i.type === 'Slot');
                        if (slotItems.length === 0) return null;

                        const baseNames = new Set(slotItems.map(i => (i.node.displayName || i.node.name).replace(/ #\d+$/, '')));
                        if (baseNames.size > 1) {
                            return renderSingleMergedCard(`merged-classOptions`, t('builder.steps.classOptions', 'Class Options'), slotItems, stepDef.category, 'classOptions');
                        }
                    } else if ((MERGED_CATEGORIES as readonly string[]).includes(stepKey)) {
                        const slotItems = itemsForStep.filter(i => i.type === 'Slot');
                        if (slotItems.length === 0) return null;
                        return renderSingleMergedCard(`merged-${stepKey}`, t(`builder.steps.${stepKey}`, stepDef.title), slotItems, stepDef.category, stepKey);
                    }

                    const groups = groupSlots(itemsForStep);
                    return Object.entries(groups).map(([groupName, groupItems]) => {
                        if (groupItems.length > 1) {
                            return renderGroupedSlotCard(groupName, groupItems);
                        }
                        const single = groupItems[0];
                        return single.type === 'Input' ? renderInputCard(single) : renderSlot(single);
                    });
                })}
        </React.Fragment>
    );
}
