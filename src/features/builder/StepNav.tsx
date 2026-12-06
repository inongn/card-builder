import type { Character, TreeNode } from '../../engine/build';
import { useLocale } from '../../i18n';
import type { StepStat } from './steps';
import { StepTree } from './StepTree';
import type { SelectableItem } from './StepTree';
import 'mdui/components/badge.js';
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
    propertyTree: TreeNode | null;
    characterData: Character;
    selectedItemId: string | null;
    /** `category` is the section the row sits in: bare slots carry none of their own. */
    onSelectItem: (item: SelectableItem, category: string) => void;
}

/** The list pane: every step of the builder under its category heading, each row showing what is picked. */
export const StepNav = ({
    categories,
    availableCategories,
    categoryStats,
    propertyTree,
    characterData,
    selectedItemId,
    onSelectItem,
}: StepNavProps) => {
    const { t } = useLocale();
    return (
        <nav className="step-list" aria-label={t('builder.stepList', 'Steps')}>
            {categories.filter(cat => availableCategories.includes(cat.key)).map(cat => {
                const stats = categoryStats[cat.key] || { pending: 0, isComplete: false };
                return (
                    <section key={cat.key} className={`step-list__section ${stats.isComplete ? 'is-completed' : ''}`} data-category={cat.key}>
                        <h2 className="step-list__heading">
                            <mdui-icon name={cat.icon} className="step-list__heading-icon"></mdui-icon>
                            <span>{cat.label}</span>
                            {stats.pending > 0 && <mdui-badge>{stats.pending}</mdui-badge>}
                        </h2>
                        <div className="step-list__items">
                            <StepTree
                                tree={propertyTree}
                                char={characterData}
                                filterCategory={cat.key}
                                selectedSlotPath={selectedItemId}
                                onSelectSlot={item => onSelectItem(item, cat.key)}
                                abilitiesComplete={!!categoryStats['stats']?.isComplete}
                            />
                        </div>
                    </section>
                );
            })}
        </nav>
    );
};
