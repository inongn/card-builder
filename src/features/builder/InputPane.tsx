import React from 'react';
import type { Character, TreeNode } from '../../engine/build';
import type { LogicalPath } from '../../engine/recipe';
import { useLocale } from '../../i18n';
import { abilityInputLabel } from './abilityLabels';
import type { AbilityLimits, AbilityPool } from './abilityLabels';
import { ABILITIES } from './nodes';
import type { RenderableItem, Stat } from './nodes';
import { PortraitPicker } from './PortraitPicker';
import { StatSlider } from './StatSlider';
import 'mdui/components/text-field.js';

/** The Input node as the pane reads it: the tree node plus the input-specific fields. */
type InputNode = TreeNode & { subtype?: string; min?: number; max?: number; default?: unknown };

export interface InputPaneProps {
    selectedSlotItem: RenderableItem;
    characterData: Character;
    handleUpdateInput: (path: LogicalPath, value: string | number) => void;
    isMobile: boolean;
    actionButton: React.ReactNode;
}

type InputValue = string | number;

export const InputPane = ({ selectedSlotItem, characterData, handleUpdateInput, isMobile, actionButton }: InputPaneProps) => {
    const { t, localize } = useLocale();
    const { logicalPath: path } = selectedSlotItem;
    const node = selectedSlotItem.node as InputNode;
    const isAbilityInput = /^(allocated|origin|asi)_/.test(node.name);
    const [prefix, stat] = (isAbilityInput ? node.name.split('_') : [null, null]) as [AbilityPool | null, Stat | null];
    // The engine always reports the pool limits for a built character.
    const attr = (characterData.attributes || {}) as unknown as AbilityLimits;
    const meta = characterData.meta || {};

    const isLevel = node.id === 'level' || node.name === 'Level';
    const isImageInput = node.subtype === 'image' || node.id === 'image' || node.name === 'Character Image';

    const [localValue, setLocalValue] = React.useState<InputValue>((node.value ?? node.default ?? '') as InputValue);

    React.useEffect(() => {
        setLocalValue((node.value ?? node.default ?? '') as InputValue);
    }, [node.value, node.default]);

    let label: string = node.displayName || node.name;
    let maxVal: number | undefined = node.max;
    let isDisabled = false;

    if (isAbilityInput && characterData.attributes) {
        let individualLimit = node.max ?? Infinity;
        let collectiveLimit = Infinity;

        if (prefix === 'allocated') {
            individualLimit = attr.pointBuyScoreLimit;
            collectiveLimit = attr.pointBuyLimit;
        } else if (prefix === 'origin') {
            individualLimit = attr.originScoreLimit;
            collectiveLimit = attr.originPoolLimit;
            if (attr.originEligible && !attr.originEligible.includes(stat!)) isDisabled = true;
        } else if (prefix === 'asi') {
            collectiveLimit = attr.asiPoolLimit;
        }

        if (collectiveLimit !== Infinity) {
            const otherSum = ABILITIES.filter(s => `${prefix}_${s}` !== node.name).reduce((sum, s) => sum + Number(meta[`${prefix}_${s}`] || 0), 0);
            maxVal = Math.min(individualLimit, Math.max(0, collectiveLimit - otherSum));
        } else if (individualLimit !== Infinity) {
            maxVal = individualLimit;
        }
    }

    if (isAbilityInput) {
        label = abilityInputLabel(node.name, t);
    } else if (isImageInput) {
        label = t('builder.characterImage', 'Character Image');
    } else if (isLevel) {
        label = t('builder.level', 'Level');
    } else {
        label = localize(node.id, 'name', label) ?? label;
    }

    const handleInputChange = (e: React.FormEvent<HTMLElement>) => {
        const val = (e.target as HTMLInputElement).value;
        setLocalValue(val);

        let newVal: InputValue = node.subtype === 'number' ? (val === '' ? 0 : Number(val)) : val;
        if (node.subtype === 'number' && maxVal !== undefined) {
            newVal = Math.min(newVal as number, maxVal);
        }
        handleUpdateInput(path, newVal);
    };

    const handleSliderChange = (val: number) => {
        setLocalValue(val);
        handleUpdateInput(path, val);
    };

    return (
        <div className="input-pane" key={JSON.stringify(path)}>
            <div className="options-pane-header">
                <div className="options-pane-title-group">
                    <div className="stack-xs">
                        <span className="options-pane-title">{label}</span>
                    </div>
                    {isLevel && !isMobile && (
                        <span className="level-display">
                            {localValue !== '' ? localValue : (node.default as InputValue ?? 1)}
                        </span>
                    )}
                    {actionButton}
                </div>
            </div>

            <div>
                {isImageInput ? (
                    <PortraitPicker
                        localValue={localValue}
                        onUpdate={(val: string) => {
                            setLocalValue(val);
                            handleUpdateInput(path, val);
                        }}
                        characterData={characterData}
                    />
                ) : node.subtype === 'number' ? (
                    <div className="input-pane-body">
                        {!isLevel && (
                            <div>
                                <span className="ability-name">Current Value</span>
                                <span className="ability-total">{localValue !== '' ? localValue : (node.default as InputValue ?? 0)}</span>
                            </div>
                        )}
                        <StatSlider
                            value={Number(localValue !== '' ? localValue : (node.default ?? 0))}
                            minScale={isAbilityInput ? 0 : (node.min ?? 0)}
                            maxScale={isAbilityInput ? 20 : (node.max ?? 20)}
                            creationMin={isAbilityInput ? 0 : (node.min ?? 0)}
                            pointBuyMax={isAbilityInput
                                ? (prefix === 'allocated' ? (attr.pointBuyScoreLimit || 7) : prefix === 'origin' ? (attr.originScoreLimit || 2) : 2)
                                : (node.max ?? 20)
                            }
                            originMax={isAbilityInput
                                ? (prefix === 'allocated' ? (attr.pointBuyScoreLimit || 7) : prefix === 'origin' ? (attr.originScoreLimit || 2) : 2)
                                : (node.max ?? 20)
                            }
                            creationMax={isAbilityInput
                                ? (prefix === 'allocated' ? (attr.pointBuyScoreLimit || 7) : prefix === 'origin' ? (attr.originScoreLimit || 2) : 2)
                                : (node.max ?? 20)
                            }
                            dynamicMax={maxVal !== undefined ? maxVal : (isAbilityInput ? 20 : (node.max ?? 20))}
                            onChange={handleSliderChange}
                        />
                    </div>
                ) : (
                    <mdui-text-field
                        variant="outlined"
                        type={(node.subtype || 'text') as 'text'}
                        value={String(localValue)}
                        disabled={isDisabled || undefined}
                        onInput={handleInputChange}
                    />
                )}
            </div>
        </div>
    );
};
