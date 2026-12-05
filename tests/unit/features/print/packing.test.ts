import { describe, expect, it } from 'vitest';
import { initialPackState, packStep } from '../../../../src/features/print/packing';
import type { PackState, Probe } from '../../../../src/features/print/packing';

const act = (id: string, time = 'action') => ({ id, time });
const NONE: Probe = { col1Overflows: false, ideal: null, slot: null };
const landscape = 'landscape' as const;
const portrait = 'portrait' as const;

describe('packStep (generic spillover)', () => {
  const acts = [act('a'), act('b'), act('c'), act('d')];

  it('starts with everything in slot 0', () => {
    const next = packStep(initialPackState, acts, NONE, landscape);
    expect(next.slots).toEqual([acts]);
  });

  it('does nothing without activities', () => {
    expect(packStep(initialPackState, [], NONE, landscape)).toBe(initialPackState);
  });

  it('defers what overflows and opens a slot for it once the rest fits', () => {
    let state = packStep(initialPackState, acts, NONE, landscape);
    state = packStep(state, acts, { ...NONE, slot: { itemCount: 4, overflowIdx: 2, group: null } }, landscape);
    expect(state.slots).toEqual([[acts[0], acts[1]]]);
    expect(state.deferred).toEqual([acts[2], acts[3]]);

    state = packStep(state, acts, { ...NONE, slot: { itemCount: 2, overflowIdx: -1, group: null } }, landscape);
    expect(state.slots).toEqual([[acts[0], acts[1]], [acts[2], acts[3]]]);
    expect(state.deferred).toEqual([]);
  });

  it('always keeps at least one activity in a slot', () => {
    const state = packStep({ ...initialPackState, slots: [acts] }, acts, { ...NONE, slot: { itemCount: 4, overflowIdx: 0, group: null } }, landscape);
    expect(state.slots).toEqual([[acts[0]]]);
    expect(state.deferred).toEqual(acts.slice(1));
  });

  it('defers only the category that did not start at the top, so later categories can fill the gap', () => {
    const state = packStep(
      { ...initialPackState, slots: [acts] },
      acts,
      { ...NONE, slot: { itemCount: 4, overflowIdx: 2, group: { start: 1, end: 2 } } },
      landscape,
    );
    expect(state.slots).toEqual([[acts[0], acts[3]]]);
    expect(state.deferred).toEqual([acts[1], acts[2]]);
  });

  it('forces completion when the slot cannot shrink', () => {
    const state: PackState = { ...initialPackState, slots: [[acts[0]]], deferred: [acts[1]] };
    const next = packStep(state, acts, { ...NONE, slot: { itemCount: 1, overflowIdx: 0, group: null } }, landscape);
    expect(next.slots).toEqual([[acts[0]], [acts[1]]]);
    expect(next.deferred).toEqual([]);
  });

  it('settles: a fitting slot with nothing deferred returns the same state', () => {
    const state: PackState = { ...initialPackState, slots: [acts] };
    expect(packStep(state, acts, { ...NONE, slot: { itemCount: 4, overflowIdx: -1, group: null } }, landscape)).toBe(state);
  });
});

describe('packStep (first column)', () => {
  const acts = [act('a')];

  it('sheds traits, then resources, while column 1 overflows', () => {
    const over = { ...NONE, col1Overflows: true };
    const first = packStep(initialPackState, acts, over, landscape);
    expect(first.placement).toEqual({ resources: true, traits: false });
    const second = packStep(first, acts, over, landscape);
    expect(second.placement).toEqual({ resources: false, traits: false });
    // nothing left to shed: carries on packing
    expect(packStep(second, acts, over, landscape).slots).toEqual([acts]);
  });

  it('ignores column 1 outside the landscape layout', () => {
    expect(packStep(initialPackState, acts, { ...NONE, col1Overflows: true }, portrait).placement).toEqual(initialPackState.placement);
  });
});

describe('packStep (portrait-landscape ideal stage)', () => {
  const regular = [act('r1', 'action'), act('r2', 'action')];
  const bonus = [act('b1', 'bonus action')];
  const reactions = [act('x1', 'reaction')];
  const all = [...regular, ...bonus, ...reactions];

  it('puts regular actions in column 2 and the rest in column 3', () => {
    const next = packStep(initialPackState, all, NONE, portrait);
    expect(next.slots).toEqual([regular, [...bonus, ...reactions]]);
  });

  it('goes generic when there is nothing but regular actions', () => {
    expect(packStep(initialPackState, regular, NONE, portrait).stage).toBe('generic');
  });

  it('keeps the ideal layout when it fits', () => {
    const state = packStep(initialPackState, all, NONE, portrait);
    expect(packStep(state, all, { ...NONE, ideal: { col2Over: false, col3Over: false } }, portrait)).toBe(state);
  });

  it('moves the next category into column 2 when only column 3 overflows', () => {
    const state = packStep(initialPackState, all, NONE, portrait);
    const next = packStep(state, all, { ...NONE, ideal: { col2Over: false, col3Over: true } }, portrait);
    expect(next.slots).toEqual([[...regular, ...bonus], reactions]);
  });

  it('falls back to generic spillover when column 2 overflows', () => {
    const state = packStep(initialPackState, all, NONE, portrait);
    const next = packStep(state, all, { ...NONE, ideal: { col2Over: true, col3Over: false } }, portrait);
    expect(next).toMatchObject({ stage: 'generic', slots: null, deferred: [] });
  });
});
