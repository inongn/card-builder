import type React from 'react';
import type { Character, TreeNode } from '../../engine/build';
import { INHERITED_ICON_BUTTON } from './iconButtonVariant';
import type { StepStat } from './steps';
import { StepTree } from './StepTree';
import type { SelectableItem } from './StepTree';
import 'mdui/components/collapse.js';
import 'mdui/components/collapse-item.js';
import 'mdui/components/badge.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/icon.js';

export interface StepNavCategory {
    key: string;
    icon: string;
    label: string;
}

export interface StepNavProps {
    categories: StepNavCategory[];
    availableCategories: string[];
    categoryStats: Record<string, StepStat>;
    selectedCategory: string | null;
    setSelectedCategory: (category: string | null) => void;
    propertyTree: TreeNode | null;
    characterData: Character;
    selectedItemId: string | null;
    onSelectItem: (item: SelectableItem) => void;
}

/** Left panel: the vertical stepper of categories, each expanding into the tree of its steps. */
export const StepNav = ({
    categories,
    availableCategories,
    categoryStats,
    selectedCategory,
    setSelectedCategory,
    propertyTree,
    characterData,
    selectedItemId,
    onSelectItem,
}: StepNavProps) => (
    <div className="builder-aside">
        <mdui-collapse
            accordion
            value={selectedCategory || ''}
            onChange={(e: React.SyntheticEvent<HTMLElement>) => {
                if (e.target === e.currentTarget) {
                    const newVal = (e.target as HTMLElement & { value?: string }).value;
                    setSelectedCategory(newVal || null);
                }
            }}
            className="vertical-stepper"
        >
            {categories.map((cat, index) => {
                const isAvailable = availableCategories.includes(cat.key);
                const stats = categoryStats[cat.key] || { pending: 0, isComplete: false };
                const isActive = selectedCategory === cat.key;

                let stepIndicatorContent: React.ReactNode = index + 1;
                if (stats.isComplete) {
                    stepIndicatorContent = <mdui-icon name="check" className="icon-small"></mdui-icon>;
                } else if (stats.pending > 0) {
                    stepIndicatorContent = '!';
                }

                return (
                    <mdui-collapse-item
                        key={cat.key}
                        value={cat.key}
                        disabled={!isAvailable || undefined}
                        className={`step-item ${isActive ? 'active' : ''} ${stats.isComplete ? 'completed' : ''} ${!isAvailable ? 'disabled' : ''}`}
                    >
                        <div slot="header" className="step-header-container">
                            <div className="step-indicator">
                                {stepIndicatorContent}
                            </div>
                            <div className="step-header">
                                <div className="step-title-group">
                                    <span className="step-title">{cat.label}</span>
                                    {stats.pending > 0 && (
                                        <mdui-badge>{stats.pending}</mdui-badge>
                                    )}
                                </div>
                                {isAvailable && (
                                    <mdui-button-icon icon={isActive ? "keyboard_arrow_up" : "keyboard_arrow_down"} variant={INHERITED_ICON_BUTTON}></mdui-button-icon>
                                )}
                            </div>
                        </div>
                        <div className="step-body">
                            <StepTree
                                tree={propertyTree}
                                char={characterData}
                                filterCategory={cat.key}
                                selectedSlotPath={selectedItemId}
                                onSelectSlot={onSelectItem}
                            />
                        </div>
                    </mdui-collapse-item>
                );
            })}
        </mdui-collapse>
    </div>
);
