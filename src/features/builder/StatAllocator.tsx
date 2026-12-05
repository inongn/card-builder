import type React from 'react';
import type { Character } from '../../engine/build';
import type { LogicalPath } from '../../engine/recipe';
import { useLocale } from '../../i18n';
import { statNames } from './abilityLabels';
import type { AbilityLimits } from './abilityLabels';
import { ABILITIES } from './nodes';
import { StatSlider } from './StatSlider';
import type { AbilityNodesMap } from './useBuilderModel';
import 'mdui/components/card.js';

/** The ability score step: three pools (allocated, origin, ASI) spread over six sliders. */
export interface StatAllocatorProps {
    characterData: Character;
    abilityNodesMap: AbilityNodesMap;
    handleUpdateInput: (path: LogicalPath, value: number) => void;
    autoPickButton: React.ReactNode;
    nextButton: React.ReactNode;
}

export const StatAllocator = ({ characterData, abilityNodesMap, handleUpdateInput, autoPickButton, nextButton }: StatAllocatorProps) => {
    const { t } = useLocale();
    // The engine always reports the pool limits for a built character.
    const attr = (characterData.attributes || {}) as unknown as AbilityLimits;
    const meta = characterData.meta || {};
    const statsList = ABILITIES;
    const STAT_NAMES = statNames(t);

    const allocatedSum = statsList.reduce((sum, s) => sum + Number(meta[`allocated_${s}`] || 0), 0);
    const originSum = statsList.reduce((sum, s) => sum + Number(meta[`origin_${s}`] || 0), 0);
    const asiSum = statsList.reduce((sum, s) => sum + Number(meta[`asi_${s}`] || 0), 0);

    return (
        <div className="abilities-pane" key="abilities">
            <div className="options-pane-header">
                <div className="options-pane-title-group">
                    <span className="options-pane-title">{t('builder.steps.stats', t('builder.scores', 'Ability Scores'))}</span>
                    <div className="options-pane-actions">
                        {autoPickButton}
                        {nextButton}
                    </div>
                </div>
            </div>

            <div className="abilities-summary">
                <div className="summary-item">
                    <div className="stat-label">{t('builder.allocated', 'Allocated')}</div>
                    <div className="summary-value">{allocatedSum} / {attr.pointBuyLimit}</div>
                </div>
                <div className="summary-item">
                    <div className="stat-label">{t('builder.origin', 'Origin')}</div>
                    <div className="summary-value">{originSum} / {attr.originPoolLimit}</div>
                </div>
                {attr.asiPoolLimit > 0 && (
                    <div className="summary-item">
                        <div className="stat-label">{t('builder.asi', 'ASI')}</div>
                        <div className="summary-value">{asiSum} / {attr.asiPoolLimit}</div>
                    </div>
                )}
            </div>

            <div className="options-list">
                {statsList.map(stat => {
                    const valAllocated = Number(meta[`allocated_${stat}`] || 0);
                    const valOrigin = Number(meta[`origin_${stat}`] || 0);
                    const valAsi = Number(meta[`asi_${stat}`] || 0);
                    const totalValue = 8 + valAllocated + valOrigin + valAsi;

                    const canAddAllocated = Math.min(attr.pointBuyScoreLimit - valAllocated, Math.max(0, attr.pointBuyLimit - allocatedSum));
                    const canAddOrigin = (attr.originEligible || []).includes(stat) ? Math.min(attr.originScoreLimit - valOrigin, Math.max(0, attr.originPoolLimit - originSum)) : 0;
                    const canAddAsi = Math.max(0, attr.asiPoolLimit - asiSum);
                    const dynamicMax = Math.min(20, totalValue + canAddAllocated + canAddOrigin + canAddAsi);

                    // Spreads a new total over the pools: raises allocated, then origin, then ASI; lowers in reverse.
                    const handleSmartChange = (value: number) => {
                        const newValue = Math.min(dynamicMax, value);
                        let delta = newValue - totalValue;
                        let curAllocated = valAllocated, curOrigin = valOrigin, curAsi = valAsi;

                        if (delta > 0) {
                            while (delta > 0) {
                                const currentAllocatedSum = statsList.reduce((sum, s) => sum + (s === stat ? curAllocated : Number(meta[`allocated_${s}`] || 0)), 0);
                                const currentOriginSum = statsList.reduce((sum, s) => sum + (s === stat ? curOrigin : Number(meta[`origin_${s}`] || 0)), 0);
                                const currentAsiSum = statsList.reduce((sum, s) => sum + (s === stat ? curAsi : Number(meta[`asi_${s}`] || 0)), 0);

                                if (curAllocated < attr.pointBuyScoreLimit && currentAllocatedSum < attr.pointBuyLimit) {
                                    curAllocated++;
                                    handleUpdateInput(abilityNodesMap.allocated[stat]!.logicalPath, curAllocated);
                                } else if ((attr.originEligible || []).includes(stat) && curOrigin < attr.originScoreLimit && currentOriginSum < attr.originPoolLimit) {
                                    curOrigin++;
                                    handleUpdateInput(abilityNodesMap.origin[stat]!.logicalPath, curOrigin);
                                } else if (currentAsiSum < attr.asiPoolLimit) {
                                    curAsi++;
                                    handleUpdateInput(abilityNodesMap.asi[stat]!.logicalPath, curAsi);
                                } else break;
                                delta--;
                            }
                        } else if (delta < 0) {
                            while (delta < 0) {
                                if (curAsi > 0) {
                                    curAsi--;
                                    handleUpdateInput(abilityNodesMap.asi[stat]!.logicalPath, curAsi);
                                } else if (curOrigin > 0) {
                                    curOrigin--;
                                    handleUpdateInput(abilityNodesMap.origin[stat]!.logicalPath, curOrigin);
                                } else if (curAllocated > 0) {
                                    curAllocated--;
                                    handleUpdateInput(abilityNodesMap.allocated[stat]!.logicalPath, curAllocated);
                                } else break;
                                delta++;
                            }
                        }
                    };

                    return (
                        <mdui-card className="option-item ability-card" variant="outlined" key={stat}>
                            <div className="option-item-header">
                                <span className="ability-name">{STAT_NAMES[stat]}</span>
                                <span className="option-item-total">{totalValue}</span>
                            </div>
                            <StatSlider
                                value={totalValue}
                                minScale={8}
                                maxScale={20}
                                creationMin={8}
                                pointBuyMax={15}
                                originMax={15 + (attr.originPoolLimit > 0 ? attr.originScoreLimit : 0)}
                                creationMax={attr.asiPoolLimit > 0 ? 20 : (15 + (attr.originPoolLimit > 0 ? attr.originScoreLimit : 0))}
                                dynamicMax={dynamicMax}
                                onChange={handleSmartChange}
                            />
                        </mdui-card>
                    );
                })}
            </div>
        </div>
    );
};
