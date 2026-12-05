import { memo, useMemo } from 'react';
import type { Character } from '../../engine/build';
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, groupActivities } from '../../engine/sheet';
import type { GroupedActivities } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { ActivityMarkdown } from './ActivityLine';
import { TermIcons } from './TermIcons';
import { useActivityLine } from './useActivityLine';

import 'mdui/components/card.js';
import 'mdui/components/divider.js';

type Activity = Record<string, unknown>;

export interface ActivitySheetItemProps {
    activity: Activity | null | undefined;
    char: Character;
    /** Printed output: dice formulas are not clickable. */
    printMode?: boolean;
}

/** A block's class, plus its `--print` modifier on paper. */
const withPrint = (block: string, printMode: boolean) => (printMode ? `${block} ${block}--print` : block);

function ActivitySheetLine({ activity, char, printMode }: { activity: Activity; char: Character; printMode: boolean }) {
    const { name, text, resource } = useActivityLine(activity, char);
    return (
        <div className={withPrint('activity-sheet-item', printMode)}>
            {resource && (
                <span className={withPrint('activity-sheet-icon', printMode)}>
                    <TermIcons text={resource} />
                </span>
            )}
            <span className={withPrint('activity-sheet-content', printMode)}>
                <ActivityMarkdown text={text} name={name} interactive={!printMode} lineClass={withPrint('activity-sheet-line', printMode)} extraClass="activity-sheet-extra" />
            </span>
        </div>
    );
}

export const ActivitySheetItem = memo(({ activity, char, printMode = false }: ActivitySheetItemProps) => (
    activity ? <ActivitySheetLine activity={activity} char={char} printMode={printMode} /> : null
));

export interface ActivitySheetProps {
    /** Pre-grouped activities (play groups its core actions separately); otherwise `characterData.activities` are grouped here. */
    groupedActivities?: GroupedActivities | null;
    characterData: Character;
    printMode?: boolean;
}

/** The compact activity list: one line per activity under its category heading. */
export const ActivitySheet = memo(({ groupedActivities, characterData, printMode = false }: ActivitySheetProps) => {
    const { t } = useLocale();
    const groups = useMemo(
        () => groupedActivities || groupActivities(characterData?.activities || []),
        [groupedActivities, characterData?.activities],
    );

    return (
        <div className={withPrint('activity-sheet-container', printMode)}>
            {CATEGORY_ORDER.map(key => {
                const activities = groups[key] || [];
                if (activities.length === 0) return null;
                return (
                    <div key={key} className="aside-card-group">
                        <div className={printMode ? 'title-primary print-heading' : 'title-primary'}>{t(CATEGORY_LABEL_KEYS[key])}</div>
                        <div className={withPrint('activity-sheet-list', printMode)}>
                            {activities.map((item, idx) => (
                                <ActivitySheetItem key={`${String(item.id || 'act')}-${idx}`} activity={item} char={characterData} printMode={printMode} />
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
});
