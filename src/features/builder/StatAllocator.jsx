import React from 'react';
import { useLocale } from '../../i18n';
import { StatSlider } from './StatSlider';
import 'mdui/components/card.js';

/** The ability score step: three pools (allocated, origin, ASI) spread over six sliders. */
export const StatAllocator = ({ characterData, abilityNodesMap, handleUpdateInput, autoPickButton, nextButton }) => {
    const { t } = useLocale();
    const attr = characterData.attributes || {};
    const meta = characterData.meta || {};
    const statsList = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    const STAT_NAMES = {
        str: t('stats.str', 'Strength'),
        dex: t('stats.dex', 'Dexterity'),
        con: t('stats.con', 'Constitution'),
        int: t('stats.int', 'Intelligence'),
        wis: t('stats.wis', 'Wisdom'),
        cha: t('stats.cha', 'Charisma')
    };

    const allocatedSum = statsList.reduce((sum, s) => sum + Number(meta[`allocated_${s}`] || 0), 0);
    const originSum = statsList.reduce((sum, s) => sum + Number(meta[`origin_${s}`] || 0), 0);
    const asiSum = statsList.reduce((sum, s) => sum + Number(meta[`asi_${s}`] || 0), 0);

    return (
        <div className="abilities-pane" key="abilities">
            <div className="options-pane-header">
                <div className="options-pane-title-group">
                    <span className="options-pane-title">{t('builder.steps.stats', t('builder.scores', 'Ability Scores'))}</span>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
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

                    const handleSmartChange = (e) => {
                        const newValue = Math.min(dynamicMax, Number(e.target.value));
                        let delta = newValue - totalValue;
                        let curAllocated = valAllocated, curOrigin = valOrigin, curAsi = valAsi;

                        if (delta > 0) {
                            while (delta > 0) {
                                const currentAllocatedSum = statsList.reduce((sum, s) => sum + (s === stat ? curAllocated : (meta[`allocated_${s}`] || 0)), 0);
                                const currentOriginSum = statsList.reduce((sum, s) => sum + (s === stat ? curOrigin : (meta[`origin_${s}`] || 0)), 0);
                                const currentAsiSum = statsList.reduce((sum, s) => sum + (s === stat ? curAsi : (meta[`asi_${s}`] || 0)), 0);

                                if (curAllocated < attr.pointBuyScoreLimit && currentAllocatedSum < attr.pointBuyLimit) {
                                    curAllocated++;
                                    handleUpdateInput(abilityNodesMap.allocated[stat].logicalPath, curAllocated);
                                } else if ((attr.originEligible || []).includes(stat) && curOrigin < attr.originScoreLimit && currentOriginSum < attr.originPoolLimit) {
                                    curOrigin++;
                                    handleUpdateInput(abilityNodesMap.origin[stat].logicalPath, curOrigin);
                                } else if (currentAsiSum < attr.asiPoolLimit) {
                                    curAsi++;
                                    handleUpdateInput(abilityNodesMap.asi[stat].logicalPath, curAsi);
                                } else break;
                                delta--;
                            }
                        } else if (delta < 0) {
                            while (delta < 0) {
                                if (curAsi > 0) {
                                    curAsi--;
                                    handleUpdateInput(abilityNodesMap.asi[stat].logicalPath, curAsi);
                                } else if (curOrigin > 0) {
                                    curOrigin--;
                                    handleUpdateInput(abilityNodesMap.origin[stat].logicalPath, curOrigin);
                                } else if (curAllocated > 0) {
                                    curAllocated--;
                                    handleUpdateInput(abilityNodesMap.allocated[stat].logicalPath, curAllocated);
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
                                onChange={(val) => handleSmartChange({ target: { value: String(val) } })}
                            />
                        </mdui-card>
                    );
                })}
            </div>
        </div>
    );
};
