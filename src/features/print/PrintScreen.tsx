import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { groupActivities, sortActivitiesByCategory } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { useCharacter } from '../../app/characterSession';
import { navigateBack } from '../../app/navigation';
import { preferences } from '../../app/preferences';
import type { PrintOrientation } from '../../app/preferences';
import type { Character } from '../../engine/build';
import { CompactActivityPrintPage, CompactOverflowPage, CompactStatblockPage } from './CompactPrintPage';
import { initialPackState, packStep } from './packing';
import type { PackState, Probe } from './packing';
import { useDocumentTitle, useFontsReady } from './printHooks';
import { UltraCompactPrintPage, UltraCompactOverflowPage, UltraCompactStatblockPage } from './UltraCompactPrintPage';
import 'mdui/components/button.js';
import 'mdui/components/tooltip.js';
import 'mdui/components/button-icon.js';

type Obj = Record<string, unknown>;

/** The page components that differ by orientation; the first page is chosen where it is rendered (its props differ). */
const PAGES = {
    landscape: { wrapperClass: 'print-page-wrapper', OverflowPage: CompactOverflowPage, StatblockPage: CompactStatblockPage },
    portrait: { wrapperClass: 'ucp-page-wrapper', OverflowPage: UltraCompactOverflowPage, StatblockPage: UltraCompactStatblockPage },
} as const;

/** Page width in the screen preview: 11in @ 96 dpi. */
const PREVIEW_PAGE_WIDTH = 1056;
/** Portrait page width: 8.5in @ 96 dpi. */
const PORTRAIT_PAGE_WIDTH = 816;
/** Overflow below this many unscaled pixels is rounding noise. */
const OVERFLOW_TOLERANCE = 2;

/** The page's preview scale, as the custom property the print stylesheet turns into a `transform` (print resets it). */
const pageStyle = (scale: number): CSSProperties | undefined =>
    scale < 1 ? ({ '--page-transform': `scale(${scale})` } as CSSProperties) : undefined;

/**
 * Print view. This outer part owns what must survive a re-pack (orientation, fonts); `PrintPages` holds the packing
 * state and is keyed by everything that invalidates it (character, language, orientation, font metrics), so
 * a change starts packing afresh instead of resetting state during render.
 */
export const PrintScreen = () => {
    const char = useCharacter();
    const { lang } = useLocale();
    const { fontsReady, fontVersion } = useFontsReady();
    useDocumentTitle((char?.meta?.name as string | undefined)?.trim() || (char?.name as string | undefined)?.trim());

    const [orientation, setOrientation] = useState<PrintOrientation>(() => preferences.get().printOrientation);
    const portrait = orientation === 'portrait';
    const handleToggleOrientation = () => {
        const next = portrait ? 'landscape' : 'portrait';
        setOrientation(next);
        preferences.setPrintOrientation(next);
    };

    const topBar = (
        <mdui-top-app-bar scroll-behavior="hide" variant="small">
            <mdui-button-icon icon="arrow_back" onClick={() => navigateBack('play')}></mdui-button-icon>
            <mdui-top-app-bar-title>Aspida</mdui-top-app-bar-title>
            <mdui-tooltip content={portrait ? 'Switch to landscape layout' : 'Switch to portrait layout'}>
                <mdui-button-icon
                    icon={portrait ? 'crop_landscape' : 'crop_portrait'}
                    onClick={handleToggleOrientation}
                ></mdui-button-icon>
            </mdui-tooltip>
            <mdui-button variant="filled" icon="print" onClick={() => window.print()}>Print</mdui-button>
        </mdui-top-app-bar>
    );

    const charId = String(char.id || char.meta?.name || 'char');
    return (
        <PrintPages
            key={`${charId}-${lang}-${orientation}-${fontVersion}`}
            char={char}
            topBar={topBar}
            orientation={orientation}
            fontsReady={fontsReady}
        />
    );
};

interface PrintPagesProps {
    char: Character;
    topBar: ReactNode;
    orientation: PrintOrientation;
    fontsReady: boolean;
}

const PrintPages = ({ char, topBar, orientation, fontsReady }: PrintPagesProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const activitySlotRef = useRef<HTMLDivElement | null>(null);
    const overflowSlotRefs = useRef<Array<HTMLDivElement | null>>([]);
    const leftColRef = useRef<HTMLDivElement | null>(null);
    const [scale, setScale] = useState(1);

    const portrait = orientation === 'portrait';

    // Scale the print preview to fit the screen width synchronously before paint
    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const updateScale = () => {
            const width = container.clientWidth;
            setScale(width < PREVIEW_PAGE_WIDTH && width > 0 ? width / PREVIEW_PAGE_WIDTH : 1);
        };
        updateScale();
        const observer = new ResizeObserver(updateScale);
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // Iterative bin packing: render, measure the slots, let `packStep` move overflowing activities on, repeat.
    const [pack, measured] = useReducer(
        (state: PackState, next: { probe: Probe; activities: Obj[] }) =>
            packStep(state, next.activities, next.probe, orientation),
        initialPackState,
    );
    const { slots: activitySlots, placement: col1Placement } = pack;

    useLayoutEffect(() => {
        if (!fontsReady) return;

        // Overflow past the slot's bottom edge, in unscaled page pixels. The portrait page is shown at a different scale.
        const effectiveScale = (portrait && scale < 1 ? Math.min(1, scale * PREVIEW_PAGE_WIDTH / PORTRAIT_PAGE_WIDTH) : scale) || 1;
        const itemsOf = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.activity-sheet-item'));
        const firstOverflow = (el: HTMLElement, items: HTMLElement[]) => {
            const bottom = el.getBoundingClientRect().bottom;
            return items.findIndex(item => (item.getBoundingClientRect().bottom - bottom) / effectiveScale > OVERFLOW_TOLERANCE);
        };

        const leftCol = leftColRef.current;
        const col2 = activitySlotRef.current;
        const col3 = overflowSlotRefs.current[0];
        const lastSlot = pack.slots ? pack.slots.length - 1 : 0;
        const slotEl = lastSlot === 0 ? col2 : overflowSlotRefs.current[lastSlot - 1];

        let slot: Probe['slot'] = null;
        if (slotEl) {
            const items = itemsOf(slotEl);
            const overflowIdx = firstOverflow(slotEl, items);
            const group = overflowIdx === -1 ? null : items[overflowIdx].closest<HTMLElement>('.aside-card-group');
            let range: { start: number; end: number } | null = null;
            if (group) {
                const groupItems = itemsOf(group);
                const start = items.indexOf(groupItems[0]);
                range = { start, end: start + groupItems.length - 1 };
            }
            slot = { itemCount: items.length, overflowIdx, group: range };
        }

        measured({
            activities: char.activities || [],
            probe: {
                col1Overflows: !!leftCol && leftCol.scrollHeight > leftCol.clientHeight + OVERFLOW_TOLERANCE,
                ideal: col2 && col3 ? { col2Over: firstOverflow(col2, itemsOf(col2)) !== -1, col3Over: firstOverflow(col3, itemsOf(col3)) !== -1 } : null,
                slot,
            },
        });
    }, [char, pack, portrait, fontsReady, scale]);

    // Slot 0 and 1 sit on the first page (columns 2 and 3 in portrait, the right half of the page in landscape);
    // every later slot goes to continuation pages, two per page.
    const slots = activitySlots ?? [sortActivitiesByCategory(char.activities || [])];
    const overflowPages: Array<[Obj[] | undefined, Obj[] | undefined]> = [];
    for (let i = 2; i < slots.length; i += 2) overflowPages.push([slots[i], slots[i + 1]]);
    const statblocks = (char.statblocks || []).map(sb => ({ ...sb, _isStatblock: true }));
    const statblockChunks: Obj[][] = [];
    for (let i = 0; i < statblocks.length; i += 6) statblockChunks.push(statblocks.slice(i, i + 6));

    // The portrait page is narrower, so the same preview width scales it less.
    const pageCss = pageStyle(portrait && scale < 1 ? Math.min(1, scale * PREVIEW_PAGE_WIDTH / PORTRAIT_PAGE_WIDTH) : scale);
    const grouped = (list: Obj[] | undefined) => (list ? groupActivities(list) : null);
    const { wrapperClass, OverflowPage, StatblockPage } = PAGES[orientation];

    return (
        <div className="container print-screen">
            {portrait && <style>{'@media print { @page { size: letter portrait; margin: 0; } }'}</style>}
            {topBar}
            <div className="content print-content print-mode" ref={containerRef}>
                <div className={wrapperClass}>
                    {portrait ? (
                        <UltraCompactPrintPage
                            char={char}
                            style={pageCss}
                            col2Ref={activitySlotRef}
                            col3Ref={el => { overflowSlotRefs.current[0] = el; }}
                            col2Activities={groupActivities(slots[0] || [])}
                            col3Activities={grouped(slots[1])}
                        />
                    ) : (
                        <CompactActivityPrintPage
                            char={char}
                            style={pageCss}
                            leftColRef={leftColRef}
                            activitySlotRef={activitySlotRef}
                            page1OverflowRef={el => { overflowSlotRefs.current[0] = el; }}
                            groupedActivities={groupActivities(slots[0] || [])}
                            page1OverflowActivities={grouped(slots[1])}
                            showResourcesInCol1={col1Placement.resources}
                            showTraitsInCol1={col1Placement.traits}
                        />
                    )}
                </div>
                {overflowPages.map(([left, right], pageIdx) => (
                    <div key={pageIdx} className={wrapperClass}>
                        <OverflowPage
                            char={char}
                            style={pageCss}
                            leftRef={el => { overflowSlotRefs.current[1 + pageIdx * 2] = el; }}
                            rightRef={el => { overflowSlotRefs.current[2 + pageIdx * 2] = el; }}
                            leftActivities={grouped(left)}
                            rightActivities={grouped(right)}
                        />
                    </div>
                ))}
                {statblockChunks.map((chunk, idx) => (
                    <div key={`sb-${idx}`} className={wrapperClass}>
                        <StatblockPage statblocks={chunk} style={pageCss} char={char} />
                    </div>
                ))}
            </div>
        </div>
    );
};
