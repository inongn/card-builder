/**
 * Packing of the printed activity flow. The flow is a list of blocks (a group heading, then that group's items) that
 * fills three columns per page, item by item. The blocks are measured once off-page; this module only does the
 * arithmetic, so it is pure and deterministic.
 */

/** A block of the flow, with its measured height in page pixels. */
export type FlowBlock =
    | { kind: 'heading'; group: string; height: number; firstHeight: number }
    | { kind: 'item'; group: string; height: number };

/** What a column shows: a group heading, a "continued" heading, or an item, each by its block index. */
export type ColumnEntry =
    | { kind: 'heading'; index: number; first: boolean }
    | { kind: 'cont'; group: string }
    | { kind: 'item'; index: number };

export interface FlowCapacity {
    /** Usable height of a column on the first page (below the header band). */
    firstPage: number;
    /** Usable height of a column on a continuation page. */
    otherPages: number;
    /** Columns per page. */
    columns: number;
    /** Height of a "continued" heading at the top of a column. */
    contHeight: number;
}

/** Height a column holds: the first page's columns are shorter than the rest. */
function capacityOf(column: number, cap: FlowCapacity): number {
    return column < cap.columns ? cap.firstPage : cap.otherPages;
}

/**
 * Columns of `blocks`, in reading order (three to a page). Items never split; a heading stays with its first item;
 * a group that breaks across columns opens the next column with a "continued" heading. An item taller than a whole
 * column still gets a column of its own.
 */
export function packFlow(blocks: readonly FlowBlock[], cap: FlowCapacity): ColumnEntry[][] {
    const columns: ColumnEntry[][] = [[]];
    let used = 0;
    const current = () => columns[columns.length - 1];
    const room = () => capacityOf(columns.length - 1, cap) - used;
    const nextColumn = () => {
        columns.push([]);
        used = 0;
    };

    for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        if (block.kind === 'heading') {
            const next = blocks[i + 1];
            const withNext = (first: boolean) => (first ? block.firstHeight : block.height) + (next?.kind === 'item' ? next.height : 0);
            if (current().length > 0 && withNext(false) > room()) nextColumn();
            const first = current().length === 0;
            current().push({ kind: 'heading', index: i, first });
            used += first ? block.firstHeight : block.height;
            continue;
        }
        if (current().length > 0 && block.height > room()) {
            nextColumn();
            current().push({ kind: 'cont', group: block.group });
            used += cap.contHeight;
        }
        current().push({ kind: 'item', index: i });
        used += block.height;
    }
    return columns;
}

/** The columns of `packFlow` split into pages: the first page's columns, then each continuation page's. */
export function pagesOf<T>(columns: readonly T[], perPage: number): T[][] {
    const pages: T[][] = [];
    for (let i = 0; i < columns.length; i += perPage) pages.push(columns.slice(i, i + perPage));
    return pages.length > 0 ? pages : [[]];
}
