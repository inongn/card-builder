import { describe, expect, it } from 'vitest';
import { packFlow, pagesOf } from '../../../../src/features/print/flowPacking';
import type { ColumnEntry, FlowBlock } from '../../../../src/features/print/flowPacking';

const heading = (group: string): FlowBlock => ({ kind: 'heading', group, height: 14, firstHeight: 10 });
const item = (group: string, height: number): FlowBlock => ({ kind: 'item', group, height });
const cap = { firstPage: 100, otherPages: 200, columns: 3, contHeight: 10 };
const kinds = (col: ColumnEntry[]) => col.map(e => (e.kind === 'item' ? `i${e.index}` : e.kind === 'heading' ? `h${e.index}` : `c:${e.group}`));

describe('packFlow', () => {
  it('fills a column item by item and opens the next with a continued heading', () => {
    const blocks = [heading('A'), item('A', 40), item('A', 40), item('A', 40)];
    const cols = packFlow(blocks, cap);
    expect(cols.map(kinds)).toEqual([['h0', 'i1', 'i2'], ['c:A', 'i3']]);
  });

  it('keeps a heading with its first item', () => {
    const blocks = [heading('A'), item('A', 70), heading('B'), item('B', 30)];
    // 10 + 70 = 80 used; heading B (14) + its item (30) does not fit in the 20 left
    expect(packFlow(blocks, cap).map(kinds)).toEqual([['h0', 'i1'], ['h2', 'i3']]);
  });

  it('uses the shorter first-page height for the first three columns only', () => {
    const blocks = [heading('A'), ...Array.from({ length: 8 }, () => item('A', 90))];
    const cols = packFlow(blocks, cap);
    // Page 1 columns hold one 90 item each (100 high); page 2 columns hold two (200 high, after a 10 continued heading)
    expect(cols.map(c => c.filter(e => e.kind === 'item').length)).toEqual([1, 1, 1, 2, 2, 1]);
  });

  it('marks a heading that opens a column as first', () => {
    const blocks = [heading('A'), item('A', 85), heading('B'), item('B', 10)];
    const cols = packFlow(blocks, cap);
    expect(cols[0][0]).toEqual({ kind: 'heading', index: 0, first: true });
    expect(cols[1][0]).toEqual({ kind: 'heading', index: 2, first: true });
  });

  it('gives an item taller than a column a column of its own', () => {
    const blocks = [heading('A'), item('A', 20), item('A', 500), item('A', 20)];
    expect(packFlow(blocks, cap).map(kinds)).toEqual([['h0', 'i1'], ['c:A', 'i2'], ['c:A', 'i3']]);
  });

  it('returns one empty column for no blocks', () => {
    expect(packFlow([], cap)).toEqual([[]]);
  });
});

describe('pagesOf', () => {
  it('splits columns into pages', () => {
    expect(pagesOf([1, 2, 3, 4], 3)).toEqual([[1, 2, 3], [4]]);
    expect(pagesOf([], 3)).toEqual([[]]);
  });
});
