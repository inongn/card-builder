import React from 'react';
import { useLocale } from '../../i18n';
import { PortraitPicker } from './PortraitPicker';
import { StatSlider } from './StatSlider';
import 'mdui/components/text-field.js';

export const InputPane = ({ selectedSlotItem, characterData, handleUpdateInput, isMobile, actionButton }) => {
    const { t, localize } = useLocale();
    const { node, logicalPath: path } = selectedSlotItem;
    const isAbilityInput = node.name.match(/^(allocated|origin|asi)_/);
    const [prefix, stat] = isAbilityInput ? node.name.split('_') : [null, null];
    const attr = characterData.attributes || {};
    const meta = characterData.meta || {};

    const isLevel = node.id === 'level' || node.name === 'Level';
    const isImageInput = node.subtype === 'image' || node.id === 'image' || node.name === 'Character Image';

    const [localValue, setLocalValue] = React.useState(node.value ?? node.default ?? '');

    React.useEffect(() => {
        setLocalValue(node.value ?? node.default ?? '');
    }, [node.value, node.default]);

    let label = node.displayName || node.name;
    let maxVal = node.max;
    let isDisabled = false;

    const STAT_NAMES = {
        str: t('stats.str', 'Strength'),
        dex: t('stats.dex', 'Dexterity'),
        con: t('stats.con', 'Constitution'),
        int: t('stats.int', 'Intelligence'),
        wis: t('stats.wis', 'Wisdom'),
        cha: t('stats.cha', 'Charisma')
    };

    if (isAbilityInput && characterData.attributes) {
        let individualLimit = node.max ?? Infinity;
        let collectiveLimit = Infinity;

        if (prefix === 'allocated') {
            individualLimit = attr.pointBuyScoreLimit;
            collectiveLimit = attr.pointBuyLimit;
        } else if (prefix === 'origin') {
            individualLimit = attr.originScoreLimit;
            collectiveLimit = attr.originPoolLimit;
            if (attr.originEligible && !attr.originEligible.includes(stat)) isDisabled = true;
        } else if (prefix === 'asi') {
            collectiveLimit = attr.asiPoolLimit;
        }

        if (collectiveLimit !== Infinity) {
            const stats = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
            const otherSum = stats.filter(s => `${prefix}_${s}` !== node.name).reduce((sum, s) => sum + Number(meta[`${prefix}_${s}`] || 0), 0);
            maxVal = Math.min(individualLimit, Math.max(0, collectiveLimit - otherSum));
        } else if (individualLimit !== Infinity) {
            maxVal = individualLimit;
        }
    }

    if (isAbilityInput) {
        const prefixLabel = prefix === 'allocated' ? t('builder.allocated', 'Allocated') : prefix === 'origin' ? t('builder.origin', 'Origin') : t('builder.asi', 'ASI');
        label = `${STAT_NAMES[stat.toLowerCase()] || stat.toUpperCase()} (${prefixLabel})`;
    } else if (isImageInput) {
        label = t('builder.characterImage', 'Character Image');
    } else if (isLevel) {
        label = t('builder.level', 'Level');
    } else {
        label = localize(node.id, 'name', label);
    }

    const handleInputChange = (e) => {
        const val = e.target.value;
        setLocalValue(val);

        let newVal = node.subtype === 'number' ? (val === '' ? 0 : Number(val)) : val;
        if (node.subtype === 'number' && maxVal !== undefined) {
            newVal = Math.min(newVal, maxVal);
        }
        handleUpdateInput(path, newVal);
    };

    const handleSliderChange = (val) => {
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
                            {localValue !== '' ? localValue : (node.default ?? 1)}
                        </span>
                    )}
                    {actionButton}
                </div>
            </div>

            <div>
                {isImageInput ? (
                    <PortraitPicker
                        localValue={localValue}
                        onUpdate={(val) => {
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
                                <span className="ability-total">{localValue !== '' ? localValue : (node.default ?? 0)}</span>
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
                        type={node.subtype || 'text'}
                        value={localValue}
                        disabled={isDisabled || undefined}
                        onInput={handleInputChange}
                    />
                )}
            </div>
        </div>
    );
};
