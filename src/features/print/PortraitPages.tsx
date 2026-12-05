import { memo } from 'react';
import type { CSSProperties, Ref } from 'react';
import type { Character } from '../../engine/build';
import type { GroupedActivities } from '../../engine/sheet';
import { ActivitySlot, PrintSidebar } from './PrintParts';
import { StatblockCard } from '../sheet/StatblockCard';

type Obj = Record<string, unknown>;
type Grouped = GroupedActivities<Obj> | null;

/** A portrait continuation page: just two activity-sheet columns (spillover from the first page). */
export const PortraitOverflowPage = memo(({ char, style, leftRef, rightRef, leftActivities, rightActivities }: {
    char: Character;
    style?: CSSProperties;
    leftRef: Ref<HTMLDivElement>;
    rightRef: Ref<HTMLDivElement>;
    leftActivities: Grouped;
    rightActivities: Grouped;
}) => (
    <div className="print-page print-page--portrait" style={style}>
        <div className="print-columns print-columns--overflow">
            <div className="print-column print-column--stack"><ActivitySlot slotRef={leftRef} groupedActivities={leftActivities} char={char} /></div>
            <div className="print-column print-column--stack"><ActivitySlot slotRef={rightRef} groupedActivities={rightActivities} char={char} /></div>
        </div>
    </div>
));

/** First portrait page: the character sidebar and two activity columns with spillover. */
export const PortraitFirstPage = memo(({ char, style, col2Ref, col3Ref, col2Activities, col3Activities }: {
    char: Character | null;
    style?: CSSProperties;
    col2Ref: Ref<HTMLDivElement>;
    col3Ref: Ref<HTMLDivElement>;
    col2Activities: Grouped;
    col3Activities: Grouped;
}) => {
    if (!char) return null;
    return (
        <div className="print-page print-page--portrait" style={style}>
            <div className="print-columns">
                {/* Column 1: identity, combat, HP, resources, skills, saves, info, traits */}
                <div className="print-column">
                    <PrintSidebar char={char} showResources={true} showTraits={true} showIdentity={true} />
                </div>
                {/* Column 2 & 3: activity-sheet containers with spillover */}
                <div className="print-column print-column--stack"><ActivitySlot slotRef={col2Ref} groupedActivities={col2Activities} char={char} /></div>
                <div className="print-column print-column--stack"><ActivitySlot slotRef={col3Ref} groupedActivities={col3Activities} char={char} /></div>
            </div>
        </div>
    );
});

/** A portrait page of up to six statblock cards (2 x 3). */
export const PortraitStatblockPage = memo(({ statblocks, style, char }: { statblocks: Obj[]; style?: CSSProperties; char: Character }) => (
    <div className="print-page print-page--portrait" style={style}>
        <div className="print-grid print-grid--portrait">
            {statblocks.map((card, i) => (
                <div key={i} className="print-statblock-slot">
                    <StatblockCard statblock={card} variant="static" char={char} />
                </div>
            ))}
        </div>
    </div>
));
