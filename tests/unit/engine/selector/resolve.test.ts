import { describe, expect, it } from 'vitest';
import { parseTarget, resolveTarget } from '../../../../src/engine/selector';
import { collectEffectTargets, type Json } from '../support/data';

const res = (target: string, root: Json, createMissing = false) =>
  resolveTarget(parseTarget(target), root, { createMissing });

describe('parseTarget', () => {
  it('splits keys, collection queries and final key', () => {
    const t = parseTarget('activities[tags=weaponAttack NOT unarmed].mechanic.hit.dice.bonus');
    expect(t.segments.map((s) => s.kind)).toEqual(['query', 'key', 'key', 'key']);
    expect(t.segments[0]).toMatchObject({ name: 'activities', source: 'tags=weaponAttack NOT unarmed' });
    expect(t.final).toEqual({ kind: 'key', name: 'bonus' });
    expect(t.substring).toBeNull();
  });

  it('extracts the trailing ["substring"] before splitting (dots allowed inside)', () => {
    const t = parseTarget('traits[id=extraAttack].description["per turn."]');
    expect(t.substring).toBe('per turn.');
    expect(t.path).toBe('traits[id=extraAttack].description');
    expect(t.final).toEqual({ kind: 'key', name: 'description' });
  });

  it('keeps $() in the substring verbatim', () => {
    expect(parseTarget('a.b["$(local.ac)"]').substring).toBe('$(local.ac)');
  });

  it('parses numeric indices after the first segment only', () => {
    const t = parseTarget('activities[id=x].mechanic.blocks.0.hit');
    expect(t.segments.map((s) => s.kind)).toEqual(['query', 'key', 'key', 'index']);
    expect(parseTarget('a.payloads.1').final).toEqual({ kind: 'index', index: 1 });
    expect(parseTarget('0.a').segments[0]).toEqual({ kind: 'key', name: '0' });
  });

  it('a bracket in the final position is a literal key (legacy)', () => {
    expect(parseTarget('a.b[c=d]').final).toEqual({ kind: 'key', name: 'b[c=d]' });
  });

  it('empty target', () => {
    expect(resolveTarget(parseTarget(''), {})).toEqual([]);
  });
});

describe('resolveTarget basics', () => {
  const root = (): Json => ({
    stats: { dex: { score: 10 } },
    activities: [
      { id: 'a', tags: ['x'], mechanic: { pattern: 'attack', attack: { bonus: 1 }, hit: [{ type: 'damage', dice: { bonus: 0 } }] } },
      { id: 'b', tags: ['x', 'y'], mechanic: { pattern: 'save', save: {}, failure: [{ type: 'damage', dice: {} }] } },
    ],
  });

  it('plain keys', () => {
    const r = root();
    const out = res('stats.dex.score', r);
    expect(out).toHaveLength(1);
    expect(out[0].parent).toBe((r.stats as Json).dex);
    expect(out[0].key).toBe('score');
  });

  it('collection query fans out and respects createMissing for the collection', () => {
    const r = root();
    expect(res('activities[tags=x].mechanic', r)).toHaveLength(2);
    expect(res('activities[id=b].mechanic.failure', r)).toHaveLength(1);
    expect(res('nothing[id=b].x', r)).toEqual([]);
    expect(r.nothing).toBeUndefined();
    expect(res('nothing[id=b].x', r, true)).toEqual([]);
    expect(r.nothing).toEqual([]); // legacy quirk: created but yields no items
  });

  it('pattern gates final keys not present', () => {
    const r = root();
    expect(res('activities[id=a].mechanic.save', r)).toEqual([]);
    expect(res('activities[id=a].mechanic.hit', r)).toHaveLength(1);
    expect(res('activities[id=b].mechanic.healing', r)).toEqual([]);
  });

  it('damage alias selects damage payloads', () => {
    const r = root();
    const out = res('activities[tags=x].mechanic.damage.dice', r);
    expect(out).toHaveLength(2);
    expect(out.map((o) => o.key)).toEqual(['dice', 'dice']);
  });

  it('damageType is skipped for non-damage payloads', () => {
    const r: Json = { m: { hit: [{ type: 'damage' }, { type: 'condition' }] } };
    expect(res('m.hit.damageType', r)).toHaveLength(1);
  });

  it('createMissing never creates blocked keys', () => {
    const r: Json = { m: { pattern: 'save' } };
    expect(res('m.hit.dice', r, true)).toEqual([]);
    expect(r.m).toEqual({ pattern: 'save' });
    const r2: Json = { m: { pattern: 'save' } };
    expect(res('m.failure.dice', r2, true)).toHaveLength(1);
    expect(r2.m).toEqual({ pattern: 'save', failure: {} });
  });

  it('mode/blocks containers fan out to blocks and container keys', () => {
    const r: Json = {
      m: { mode: 'succession', trigger: {}, blocks: [{ pattern: 'attack', attack: {} }, { pattern: 'save', save: {} }] },
    };
    expect(res('m.attack', r)).toHaveLength(1);
    expect(res('m.save', r)).toHaveLength(1);
    expect(res('m.trigger', r)).toHaveLength(1);
    expect(res('m.blocks', r)[0].parent).toBe(r.m);
    expect(res('m.healing', r)).toEqual([]);
  });

  it('custom matchItem is used', () => {
    const r = root();
    const out = resolveTarget(parseTarget('activities[whatever].id'), r, { matchItem: (_q, item) => (item as Json).id === 'a' });
    expect(out).toHaveLength(1);
  });
});

describe('numeric index extension', () => {
  const root = (): Json => ({
    activities: [
      {
        id: 'a',
        mechanic: {
          mode: 'sequence',
          blocks: [
            { pattern: 'attack', attack: {}, hit: [{ type: 'damage', dice: { bonus: 1 } }, { type: 'damage', dice: { bonus: 2 } }] },
            { pattern: 'save', save: {}, failure: [{ type: 'damage', dice: { bonus: 3 } }] },
          ],
        },
      },
    ],
  });

  it('blocks.0 selects the first block', () => {
    const r = root();
    const out = res('activities[id=a].mechanic.blocks.0.attack', r);
    expect(out).toHaveLength(1);
    expect(out[0].parent).toBe((((r.activities as Json[])[0].mechanic as Json).blocks as Json[])[0]);
    expect(out[0].key).toBe('attack');
  });

  it('blocks.1.failure.dice.bonus', () => {
    const out = res('activities[id=a].mechanic.blocks.1.failure.dice.bonus', root());
    expect(out).toHaveLength(1);
  });

  it('payloads index inside a block: hit.1.dice', () => {
    const r = root();
    const out = res('activities[id=a].mechanic.blocks.0.hit.1.dice', r);
    expect(out).toHaveLength(1);
    expect((out[0].parent as Json).bonus ?? undefined).toBeUndefined();
    expect(out[0].parent).toBe(
      (((((r.activities as Json[])[0].mechanic as Json).blocks as Json[])[0].hit as Json[])[1]),
    );
  });

  it('final index returns the array as parent', () => {
    const r = root();
    const out = res('activities[id=a].mechanic.blocks.1', r);
    expect(out).toHaveLength(1);
    expect(Array.isArray(out[0].parent)).toBe(true);
    expect(out[0].key).toBe('1');
  });

  it('out-of-range index resolves nothing; createMissing appends only at length', () => {
    const r = root();
    expect(res('activities[id=a].mechanic.blocks.5.attack', r)).toEqual([]);
    expect(res('activities[id=a].mechanic.blocks.5.attack', r, true)).toEqual([]);
    expect(res('activities[id=a].mechanic.blocks.2.attack', r, true)).toHaveLength(1);
    expect((((r.activities as Json[])[0].mechanic as Json).blocks as Json[])).toHaveLength(3);
  });

  it('index on a non-array resolves nothing', () => {
    expect(res('stats.0.x', { stats: { a: 1 } })).toEqual([]);
  });
});

describe('data shape guarantees', () => {
  it('data uses no numeric segments and no brackets in the final key (so extensions cannot shadow legacy)', () => {
    const targets = collectEffectTargets();
    expect(targets.length).toBeGreaterThan(200);
    for (const t of targets) {
      const p = parseTarget(t);
      expect(p.final?.kind, t).toBe('key');
      expect(p.segments.some((x) => x.kind === 'index'), t).toBe(false);
    }
  });
});
