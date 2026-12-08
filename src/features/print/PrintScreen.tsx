import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, groupActivities } from '../../engine/sheet';
import type { TraitView } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { useCharacter } from '../../app/characterSession';
import { navigateBack } from '../../app/navigation';
import type { Character } from '../../engine/build';
import { StatblockCard } from '../sheet/StatblockCard';
import { useSheetView } from '../sheet/useSheetView';
import { packFlow, pagesOf } from './flowPacking';
import type { ColumnEntry, FlowBlock } from './flowPacking';
import { PrintActivity, PrintTrait } from './PrintActivity';
import { PrintHeader } from './PrintHeader';
import { useDocumentTitle, useFontsReady } from './printHooks';
import 'mdui/components/button.js';
import 'mdui/components/button-icon.js';

type Obj = Record<string, unknown>;

/** Page width in the screen preview: 8.5in @ 96 dpi. */
const PREVIEW_PAGE_WIDTH = 816;
/** Activity columns per page. */
const COLUMNS = 3;
/** Statblock cards per page (2 x 3). */
const STATBLOCKS_PER_PAGE = 6;
/** Room left at the foot of every column, in page pixels, for rounding in the measurements. */
const SLACK = 2;

/** The page's preview scale, as the custom property the print stylesheet turns into a `transform` (print resets it). */
const pageStyle = (scale: number): CSSProperties | undefined =>
    scale < 1 ? ({ '--print-page-transform': `scale(${scale})` } as CSSProperties) : undefined;

/** One block of the activity flow: a group heading or an item, with what it renders. */
interface Block { kind: 'heading' | 'item'; group: string; node: ReactNode }

/**
 * Print view: one portrait Letter sheet per character where it fits. The header band tops the first page; the
 * activities (then the traits) flow through three columns, item by item, onto continuation pages when they must;
 * allies' statblocks follow on pages of their own.
 */
export const PrintScreen = () => {
    const char = useCharacter();
    const { lang } = useLocale();
    const { fontsReady, fontVersion } = useFontsReady();
    useDocumentTitle((char?.meta?.name as string | undefined)?.trim() || (char?.name as string | undefined)?.trim());

    const topBar = (
        <mdui-top-app-bar scroll-behavior="hide" variant="small">
            <mdui-button-icon icon="arrow_back" onClick={() => navigateBack('play')}></mdui-button-icon>
            <mdui-top-app-bar-title>Aspida</mdui-top-app-bar-title>
            <mdui-button variant="filled" icon="print" onClick={() => window.print()}>Print</mdui-button>
        </mdui-top-app-bar>
    );

    const charId = String(char.id || char.meta?.name || 'char');
    return <PrintPages key={`${charId}-${lang}-${fontVersion}`} char={char} topBar={topBar} fontsReady={fontsReady} />;
};

/** The flow's blocks: each category's heading and activities in sheet order, then the traits. */
function useFlowBlocks(char: Character, traits: TraitView[]): Block[] {
    const { t } = useLocale();
    return useMemo(() => {
        const groups = groupActivities((char.activities || []) as Obj[]);
        const blocks: Block[] = [];
        for (const key of CATEGORY_ORDER) {
            if (groups[key].length === 0) continue;
            const label = t(CATEGORY_LABEL_KEYS[key]);
            blocks.push({ kind: 'heading', group: label, node: label });
            groups[key].forEach((activity, i) => blocks.push({ kind: 'item', group: label, node: <PrintActivity key={`${String(activity.id || 'act')}-${i}`} activity={activity} char={char} /> }));
        }
        if (traits.length > 0) {
            const label = t('compactPrint.traits');
            blocks.push({ kind: 'heading', group: label, node: label });
            traits.forEach((trait, i) => blocks.push({ kind: 'item', group: label, node: <PrintTrait key={trait.id || i} trait={trait} /> }));
        }
        return blocks;
    }, [char, traits, t]);
}

const Heading = ({ label, first, cont }: { label: ReactNode; first: boolean; cont?: boolean }) => {
    const { t } = useLocale();
    return (
        <div className={first ? 'print-heading print-flow__heading print-flow__heading--first' : 'print-heading print-flow__heading'}>
            {label}
            {cont && <span className="print-flow__cont">{' '}{t('compactPrint.cont')}</span>}
        </div>
    );
};

/** A column of placed entries. */
const Column = ({ entries, blocks, colRef }: { entries: ColumnEntry[] | undefined; blocks: Block[]; colRef?: RefObject<HTMLDivElement | null> }) => (
    <div className="print-flow__column" ref={colRef}>
        {(entries ?? []).map((entry, i) => {
            if (entry.kind === 'cont') return <Heading key={`c${i}`} label={entry.group} first cont />;
            const block = blocks[entry.index];
            if (entry.kind === 'heading') return <Heading key={`h${entry.index}`} label={block.node} first={entry.first} />;
            return <Fragment key={`i${entry.index}`}>{block.node}</Fragment>;
        })}
    </div>
);

/** The page box: a wrapper that reserves the page's place in the preview, and the page scaled inside it. */
const Page = ({ style, children }: { style?: CSSProperties; children: ReactNode }) => (
    <div className="print-page-wrapper">
        <div className="print-page" style={style}>{children}</div>
    </div>
);

const ContinuationHeader = ({ name }: { name: string }) => <div className="print-continued">{name}</div>;

interface PrintPagesProps { char: Character; topBar: ReactNode; fontsReady: boolean }

const PrintPages = ({ char, topBar, fontsReady }: PrintPagesProps) => {
    const view = useSheetView(char);
    const blocks = useFlowBlocks(char, view.traits);
    const containerRef = useRef<HTMLDivElement>(null);
    const firstColRef = useRef<HTMLDivElement>(null);
    const measureRef = useRef<HTMLDivElement>(null);
    const measureColRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [columns, setColumns] = useState<ColumnEntry[][] | null>(null);
    const name = String((char.meta as Obj | undefined)?.name ?? '');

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

    // Measure every block once in the hidden, unscaled continuation page, then pack the columns.
    useLayoutEffect(() => {
        const measure = measureRef.current;
        const measureCol = measureColRef.current;
        const firstCol = firstColRef.current;
        if (!fontsReady || !measure || !measureCol || !firstCol) return;
        const height = (el: Element | null | undefined) => (el ? el.getBoundingClientRect().height : 0);
        const children = Array.from(measureCol.children);
        const flow: FlowBlock[] = [];
        let c = 0;
        for (const block of blocks) {
            if (block.kind === 'heading') {
                flow.push({ kind: 'heading', group: block.group, height: height(children[c]), firstHeight: height(children[c + 1]) });
                c += 2;
            } else {
                flow.push({ kind: 'item', group: block.group, height: height(children[c]) });
                c += 1;
            }
        }
        const contHeight = height(measure.querySelector('.print-flow__probe-cont'));
        // Column heights are layout sizes, unaffected by the preview's scale transform
        const otherPages = measureCol.clientHeight - SLACK;
        const firstPage = firstCol.clientHeight - SLACK;
        setColumns(packFlow(flow, { firstPage, otherPages, columns: COLUMNS, contHeight }));
    }, [blocks, fontsReady]);

    const pages = pagesOf(columns ?? [], COLUMNS);
    const statblocks = (char.statblocks || []).map(sb => ({ ...sb, _isStatblock: true }));
    const statblockPages = pagesOf(statblocks, STATBLOCKS_PER_PAGE).filter(p => p.length > 0);
    const css = pageStyle(scale);

    return (
        <div className="container print-screen">
            {topBar}
            <div className="content print-content print-mode" ref={containerRef}>
                {/* Measuring page, first so the last page wrapper stays the last child: a continuation page whose first column holds every block, each heading twice
                    (after content, and at the top of a column), plus a "continued" heading. Never printed. */}
                <div className="print-measure" aria-hidden="true" ref={measureRef}>
                    <div className="print-page">
                        <ContinuationHeader name={name} />
                        <div className="print-flow">
                            <div className="print-flow__column" ref={measureColRef}>
                                {blocks.map((block, i) => (block.kind === 'heading'
                                    ? [<Heading key={`h${i}`} label={block.node} first={false} />, <Heading key={`f${i}`} label={block.node} first />]
                                    : <Fragment key={`i${i}`}>{block.node}</Fragment>))}
                            </div>
                            <div className="print-flow__column">
                                <div className="print-flow__probe-cont"><Heading label={blocks[0]?.group ?? ''} first cont /></div>
                            </div>
                        </div>
                    </div>
                </div>
                {pages.map((cols, p) => (
                    <Page key={p} style={css}>
                        {p === 0 ? <PrintHeader char={char} view={view} /> : <ContinuationHeader name={name} />}
                        <div className="print-flow">
                            {Array.from({ length: COLUMNS }, (_, i) => (
                                <Column key={i} entries={cols[i]} blocks={blocks} colRef={p === 0 && i === 0 ? firstColRef : undefined} />
                            ))}
                        </div>
                    </Page>
                ))}
                {statblockPages.map((chunk, idx) => (
                    <Page key={`sb-${idx}`} style={css}>
                        <div className="print-grid">
                            {chunk.map((card, i) => (
                                <div key={i} className="print-statblock-slot">
                                    <StatblockCard statblock={card} char={char} />
                                </div>
                            ))}
                        </div>
                    </Page>
                ))}
            </div>
        </div>
    );
};

