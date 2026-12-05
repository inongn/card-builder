import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { groupActivities, sortActivitiesByCategory } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { useCharacter } from '../../app/characterSession';
import { navigateBack } from '../../app/navigation';
import { preferences, usePreference } from '../../app/preferences';
import type { PrintLayoutMode } from '../../app/preferences';
import type { Character } from '../../engine/build';
import { CompactPrintPage, CompactActivityPrintPage } from './CompactPrintPage';
import { initialPackState, packStep } from './packing';
import type { PackState, Probe } from './packing';
import { useDocumentTitle, useFontsReady } from './printHooks';
import { UltraCompactPrintPage, UltraCompactOverflowPage, UltraCompactStatblockPage } from './UltraCompactPrintPage';
import { ActivityCard } from '../sheet/ActivityCard';
import { ActivitySheet } from '../sheet/ActivitySheet';
import { CharacterSheet } from '../sheet/CharacterSheet';
import { StatblockCard } from '../sheet/StatblockCard';
import 'mdui/components/button.js';
import 'mdui/components/tooltip.js';
import 'mdui/components/button-icon.js';

type Obj = Record<string, unknown>;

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
 * Print view. This outer part owns what must survive a re-pack (layout mode, fonts); `PrintPages` holds the packing
 * state and is keyed by everything that invalidates it (character, language, sheet mode, layout, font metrics), so
 * a change starts packing afresh instead of resetting state during render.
 */
export const PrintScreen = () => {
    const char = useCharacter();
    const useActivitySheet = usePreference(p => p.useActivitySheet);
    const { lang } = useLocale();
    const { fontsReady, fontVersion } = useFontsReady();
    useDocumentTitle((char?.meta?.name as string | undefined)?.trim() || (char?.name as string | undefined)?.trim());

    // Layout mode: 'compact' (landscape) | 'ultra-compact' (portrait)
    const [layoutMode, setLayoutMode] = useState<PrintLayoutMode>(() => preferences.get().printLayoutMode);
    const isUltraCompact = layoutMode === 'ultra-compact';
    const handleToggleLayout = () => {
        const next = isUltraCompact ? 'compact' : 'ultra-compact';
        setLayoutMode(next);
        preferences.setPrintLayoutMode(next);
    };

    const topBar = (
        <mdui-top-app-bar scroll-behavior="hide" variant="small">
            <mdui-button-icon icon="arrow_back" onClick={() => navigateBack('play')}></mdui-button-icon>
            <mdui-top-app-bar-title>Aspida</mdui-top-app-bar-title>
            <mdui-tooltip content={isUltraCompact ? 'Switch to landscape layout' : 'Switch to portrait layout'}>
                <mdui-button-icon
                    icon={isUltraCompact ? 'crop_landscape' : 'crop_portrait'}
                    onClick={handleToggleLayout}
                ></mdui-button-icon>
            </mdui-tooltip>
            <mdui-button variant="filled" icon="print" onClick={() => window.print()}>Print</mdui-button>
        </mdui-top-app-bar>
    );

    const charId = String(char.id || char.meta?.name || 'char');
    return (
        <PrintPages
            key={`${charId}-${lang}-${useActivitySheet}-${layoutMode}-${fontVersion}`}
            char={char}
            topBar={topBar}
            layoutMode={layoutMode}
            fontsReady={fontsReady}
            useActivitySheet={useActivitySheet}
        />
    );
};

interface PrintPagesProps {
    char: Character;
    topBar: ReactNode;
    layoutMode: PrintLayoutMode;
    fontsReady: boolean;
    useActivitySheet: boolean;
}

const PrintPages = ({ char, topBar, layoutMode, fontsReady, useActivitySheet }: PrintPagesProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const activitySlotRef = useRef<HTMLDivElement | null>(null);
    const overflowSlotRefs = useRef<Array<HTMLDivElement | null>>([]);
    const leftColRef = useRef<HTMLDivElement | null>(null);
    const [scale, setScale] = useState(1);

    const useCompactSheet = layoutMode === 'compact';
    const useCompactActivityLayout = layoutMode === 'compact';
    const isUltraCompact = layoutMode === 'ultra-compact';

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
            packStep(state, next.activities, next.probe, { compactActivityLayout: useCompactActivityLayout, ultraCompact: isUltraCompact }),
        initialPackState,
    );
    const { slots: activitySlots, placement: col1Placement } = pack;

    useLayoutEffect(() => {
        if (!fontsReady || (!useActivitySheet && !isUltraCompact)) return;

        // Overflow past the slot's bottom edge, in unscaled page pixels. The portrait page is shown at a different scale.
        const effectiveScale = (isUltraCompact && scale < 1 ? Math.min(1, scale * PREVIEW_PAGE_WIDTH / PORTRAIT_PAGE_WIDTH) : scale) || 1;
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
    }, [char, pack, useActivitySheet, isUltraCompact, fontsReady, scale]);

    // ── Ultra-Compact Portrait mode (single page, both sheet modes) ──────────
    if (isUltraCompact) {
        const ucpAll = sortActivitiesByCategory(char.activities || []);
        const ucpSlots = activitySlots !== null ? activitySlots : [ucpAll];
        const ucpPairs = [];
        for (let i = 2; i < ucpSlots.length; i += 2) ucpPairs.push([ucpSlots[i], ucpSlots[i + 1]]);
        const ucpStatblocks = (char.statblocks || []).map(sb => ({ ...sb, _isStatblock: true }));
        const ucpStatChunks = [];
        for (let i = 0; i < ucpStatblocks.length; i += 6) ucpStatChunks.push(ucpStatblocks.slice(i, i + 6));
        // Portrait page is 8.5in (816px) wide
        const ucpScale = scale < 1 ? Math.min(1, scale * PREVIEW_PAGE_WIDTH / PORTRAIT_PAGE_WIDTH) : 1;
        const ucpStyle = pageStyle(ucpScale);
        return (
            <div className="container print-screen">
                <style>{'@media print { @page { size: letter portrait; margin: 0; } }'}</style>
                {topBar}
                <div className="content print-content print-mode" ref={containerRef}>
                    <div className="ucp-page-wrapper">
                        <UltraCompactPrintPage
                            char={char}
                            style={ucpStyle}
                            col2Ref={activitySlotRef}
                            col3Ref={el => { overflowSlotRefs.current[0] = el; }}
                            col2Activities={groupActivities(ucpSlots[0] || [])}
                            col3Activities={ucpSlots[1] ? groupActivities(ucpSlots[1]) : null}
                        />
                    </div>
                    {ucpPairs.map((pair, pageIdx) => (
                        <div key={pageIdx} className="ucp-page-wrapper">
                            <UltraCompactOverflowPage
                                char={char}
                                style={ucpStyle}
                                leftRef={el => { overflowSlotRefs.current[1 + pageIdx * 2] = el; }}
                                rightRef={el => { overflowSlotRefs.current[2 + pageIdx * 2] = el; }}
                                leftActivities={pair[0] ? groupActivities(pair[0]) : null}
                                rightActivities={pair[1] ? groupActivities(pair[1]) : null}
                            />
                        </div>
                    ))}
                    {ucpStatChunks.map((chunk, idx) => (
                        <div key={`sb-${idx}`} className="ucp-page-wrapper">
                            <UltraCompactStatblockPage statblocks={chunk} style={ucpStyle} char={char} />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ── Activity Sheet mode ──────────────────────────────────────────────────
    if (useActivitySheet) {
        const statblocks = (char.statblocks || []).map(sb => ({ ...sb, _isStatblock: true }));
        const rawActivities = char.activities || [];
        const allActivities = sortActivitiesByCategory(rawActivities);

        const page1Acts = activitySlots !== null ? activitySlots[0] : allActivities;
        const overflowSlotsArr = activitySlots !== null ? activitySlots.slice(1) : [];

        // For compact layout, slot 1 (overflowSlotsArr[0]) is on Page 1 Right; Page 2+ takes overflowSlotsArr.slice(1).
        // For standard layout, slot 1 (overflowSlotsArr[0]) is on Page 2 Left; Page 2+ takes overflowSlotsArr.
        const page2PlusSlots = useCompactActivityLayout ? overflowSlotsArr.slice(1) : overflowSlotsArr;

        const overflowPages = [];
        for (let i = 0; i < page2PlusSlots.length; i += 2) {
            overflowPages.push([
                page2PlusSlots[i],
                page2PlusSlots[i + 1]
            ]);
        }

        const statblockChunks = [];
        for (let i = 0; i < statblocks.length; i += 6) {
            statblockChunks.push(statblocks.slice(i, i + 6));
        }

        const pageCss = pageStyle(scale);

        return (
            <div className="container print-screen">
                {topBar}

                <div className="content print-content print-mode" ref={containerRef}>
                    {useCompactActivityLayout ? (
                        <div className="print-page-wrapper">
                            <CompactActivityPrintPage
                                char={char}
                                style={pageCss}
                                leftColRef={leftColRef}
                                activitySlotRef={activitySlotRef}
                                page1OverflowRef={el => { overflowSlotRefs.current[0] = el; }}
                                groupedActivities={groupActivities(page1Acts)}
                                page1OverflowActivities={overflowSlotsArr[0] ? groupActivities(overflowSlotsArr[0]) : null}
                                showResourcesInCol1={col1Placement.resources}
                                showTraitsInCol1={col1Placement.traits}
                            />
                        </div>
                    ) : (
                        <div className="print-page-wrapper">
                            <div className="print-page first-page activity-sheet-print-page" style={pageCss}>
                                <div className="print-grid activity-sheet-2x1-grid">
                                    <div className="main-card-print-slot">
                                        <CharacterSheet char={char} variant="static" interactive={false} />
                                    </div>
                                    <div className="activity-sheet-print-slot" ref={activitySlotRef}>
                                        <ActivitySheet
                                            groupedActivities={groupActivities(page1Acts)}
                                            characterData={char}
                                            printMode={true}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {overflowPages.map((pageSlots, pageIdx) => (
                        <div key={pageIdx} className="print-page-wrapper">
                            <div className="print-page" style={pageCss}>
                                <div className="print-grid activity-sheet-2x1-grid">
                                    <div
                                        className="activity-sheet-print-slot"
                                        ref={el => { overflowSlotRefs.current[(useCompactActivityLayout ? 1 : 0) + pageIdx * 2] = el; }}
                                    >
                                        {pageSlots[0] && (
                                            <ActivitySheet
                                                groupedActivities={groupActivities(pageSlots[0])}
                                                characterData={char}
                                                printMode={true}
                                            />
                                        )}
                                    </div>
                                    <div
                                        className="activity-sheet-print-slot"
                                        ref={el => { overflowSlotRefs.current[(useCompactActivityLayout ? 1 : 0) + pageIdx * 2 + 1] = el; }}
                                    >
                                        {pageSlots[1] && (
                                            <ActivitySheet
                                                groupedActivities={groupActivities(pageSlots[1])}
                                                characterData={char}
                                                printMode={true}
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}

                    {statblockChunks.map((chunk, pageIdx) => (
                        <div key={pageIdx} className="print-page-wrapper">
                            <div className="print-page" style={pageCss}>
                                <div className="print-grid">
                                    {chunk.map((card, cardIdx) => (
                                        <div key={cardIdx} className="action-card-print-slot">
                                            <StatblockCard statblock={card} variant="static" char={char} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ── Standard Activity Card mode (3×2 grid) ───────────────────────────────
    const activities = (char.activities || []).filter(act => { const tags = act.tags as string | string[] | undefined; return !tags || !tags.includes('restActivity'); });
    const statblocks = (char.statblocks || []).map(sb => ({ ...sb, _isStatblock: true }));
    const allCards = [...activities, ...statblocks];

    const page1Cards = allCards.slice(0, 2);
    const remainingCards = allCards.slice(2);

    const chunks = [];
    for (let i = 0; i < remainingCards.length; i += 6) {
        chunks.push(remainingCards.slice(i, i + 6));
    }

    const pageCss = pageStyle(scale);

    return (
        <div className="container print-screen">
                {topBar}

            <div className="content print-content print-mode" ref={containerRef}>
                {useCompactSheet ? (
                    <div className="print-page-wrapper">
                        <CompactPrintPage char={char} style={pageCss} />
                    </div>
                ) : (
                    <div className="print-page-wrapper">
                        <div className="print-page first-page" style={pageCss}>
                            <div className="print-grid">
                                <div className="main-card-print-slot">
                                    <CharacterSheet char={char} variant="static" interactive={false} />
                                </div>
                                {page1Cards.map((card, idx) => (
                                    <div key={idx} className="action-card-print-slot">
                                        {card._isStatblock
                                            ? <StatblockCard statblock={card} variant="static" char={char} />
                                            : <ActivityCard activity={card} variant="static" char={char} />
                                        }
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {!useCompactSheet && chunks.map((chunk, pageIdx) => (
                    <div key={pageIdx} className="print-page-wrapper">
                        <div className="print-page" style={pageCss}>
                            <div className="print-grid">
                                {chunk.map((card, cardIdx) => (
                                    <div key={cardIdx} className="action-card-print-slot">
                                        {card._isStatblock
                                            ? <StatblockCard statblock={card} variant="static" char={char} />
                                            : <ActivityCard activity={card} variant="static" char={char} />
                                        }
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};