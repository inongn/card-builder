import { memo } from 'react';
import type { CSSProperties, Ref } from 'react';
import type { Character } from '../../engine/build';
import type { GroupedActivities } from '../../engine/sheet';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { StatblockCard } from '../sheet/StatblockCard';
import { useSheetView } from '../sheet/useSheetView';
import { ActivitySlot, PrintSidebar, ResourceSection, TraitSection } from './PrintParts';

type Obj = Record<string, unknown>;

// ── Pages of the landscape layout ────────────────────────────────────────────

/** Right column of the first page's panel. */
const PanelMain = memo(({ char, activitySlotRef, groupedActivities, showResources = true, showTraits = true }: {
    char: Character;
    activitySlotRef: Ref<HTMLDivElement>;
    groupedActivities: GroupedActivities<Obj>;
    showResources?: boolean;
    showTraits?: boolean;
}) => {
    const { resources, traits } = useSheetView(char);
    return (
        <div className="print-panel__main">
            {/* Resources and traits land here only when they did not fit in column 1 */}
            {!showResources && <ResourceSection resources={resources} />}
            {!showTraits && <TraitSection traits={traits} />}

            {/* Activities slot 0: measured for overflow */}
            <ActivitySlot slotRef={activitySlotRef} groupedActivities={groupedActivities} char={char} />
        </div>
    );
});

/** First landscape page: the character panel on the left half, the overflow slot on the right half. */
export const LandscapeFirstPage = memo(({
    char,
    style,
    leftColRef,
    activitySlotRef,
    page1OverflowRef,
    groupedActivities,
    page1OverflowActivities,
    showResourcesInCol1 = true,
    showTraitsInCol1 = true,
}: {
    char: Character | null;
    style?: CSSProperties;
    leftColRef: Ref<HTMLDivElement>;
    activitySlotRef: Ref<HTMLDivElement>;
    page1OverflowRef: Ref<HTMLDivElement>;
    groupedActivities: GroupedActivities<Obj>;
    page1OverflowActivities: GroupedActivities<Obj> | null;
    showResourcesInCol1?: boolean;
    showTraitsInCol1?: boolean;
}) => {
    if (!char) return null;
    return (
        <div className="print-page" style={style}>
            <div className="print-grid print-grid--halves">
                <div className="print-half print-half--sidebar">
                    <div className="print-panel">
                        <PrintSidebar char={char} leftColRef={leftColRef} showResources={showResourcesInCol1} showTraits={showTraitsInCol1} />
                        <PanelMain
                            char={char}
                            activitySlotRef={activitySlotRef}
                            groupedActivities={groupedActivities}
                            showResources={showResourcesInCol1}
                            showTraits={showTraitsInCol1}
                        />
                    </div>
                </div>
                <div className="print-half" ref={page1OverflowRef}>
                    {page1OverflowActivities && (
                        <ActivitySheet groupedActivities={page1OverflowActivities} characterData={char} printMode={true} />
                    )}
                </div>
            </div>
        </div>
    );
});

type Grouped = GroupedActivities<Obj> | null;

/** A landscape continuation page: two activity-sheet columns, the spillover of the pages before it. */
export const LandscapeOverflowPage = memo(({ char, style, leftRef, rightRef, leftActivities, rightActivities }: {
    char: Character;
    style?: CSSProperties;
    leftRef: Ref<HTMLDivElement>;
    rightRef: Ref<HTMLDivElement>;
    leftActivities: Grouped;
    rightActivities: Grouped;
}) => (
    <div className="print-page" style={style}>
        <div className="print-grid print-grid--halves">
            <div className="print-half" ref={leftRef}>
                {leftActivities && <ActivitySheet groupedActivities={leftActivities} characterData={char} printMode={true} />}
            </div>
            <div className="print-half" ref={rightRef}>
                {rightActivities && <ActivitySheet groupedActivities={rightActivities} characterData={char} printMode={true} />}
            </div>
        </div>
    </div>
));

/** A landscape page of up to six statblock cards (3 x 2). */
export const LandscapeStatblockPage = memo(({ statblocks, style, char }: { statblocks: Obj[]; style?: CSSProperties; char: Character }) => (
    <div className="print-page" style={style}>
        <div className="print-grid">
            {statblocks.map((card, i) => (
                <div key={i} className="print-statblock-slot">
                    <StatblockCard statblock={card} variant="static" char={char} />
                </div>
            ))}
        </div>
    </div>
));
