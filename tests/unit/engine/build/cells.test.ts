import { describe, expect, it } from 'vitest';
import { build, codes } from './helpers';

const attr = (id: string, value: unknown, extra: object = {}) => ({ id, type: 'Attribute', value, ...extra });
const eff = (target: string, operation: string, value: unknown, extra: object = {}) => ({ type: 'Effect', target, operation, value, ...extra });

describe('cells: contribution order', () => {
  it('definitions and set-like effects run before add/push/remove, whatever the tree order', () => {
    const r = build([eff('attributes.n', 'add', 5), eff('attributes.n', 'set', 10)]);
    expect(r.character.attributes.n).toBe(15);
  });

  it('within a group, tree order decides (last set wins)', () => {
    const r = build([attr('n', 1), eff('attributes.n', 'set', 2), eff('attributes.n', 'set', 3)]);
    expect(r.character.attributes.n).toBe(3);
  });

  it('Stat definitions come before effects on the same cell and expressions resolve lazily', () => {
    const r = build([
      { id: 'meta_x', type: 'Input', default: 3 },
      { id: 'str', type: 'Stat', score: '$(8 + meta.meta_x)', mod: '$(Math.floor((stats.str.score - 10) / 2))' },
      eff('stats.str.score', 'add', 2),
      eff('stats.str.score', 'add', '$(local.k)', { variables: { k: 4 } }),
    ]);
    expect((r.character.stats.str as any).score).toBe(17);
    expect((r.character.stats.str as any).mod).toBe(3);
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  });
});

describe('cells: operations', () => {
  it('softSet only fills a missing value', () => {
    const r = build([attr('a', 1), eff('attributes.a', 'softSet', 9), eff('attributes.b', 'softSet', 9)]);
    expect(r.character.attributes.a).toBe(1);
    expect(r.character.attributes.b).toBe(9);
  });

  it('push appends, wraps scalars, and de-duplicates case-insensitively', () => {
    const r = build([attr('res', 'fire'), eff('attributes.res', 'push', 'Cold'), eff('attributes.res', 'push', ['COLD', 'acid'])]);
    expect(r.character.attributes.res).toEqual(['fire', 'Cold', 'acid']);
  });

  it('remove and delete drop the key', () => {
    const r = build([attr('a', 1), attr('b', 2), eff('attributes.a', 'remove', null), eff('attributes.b', 'delete', null)]);
    expect('a' in r.character.attributes).toBe(false);
    expect('b' in r.character.attributes).toBe(false);
  });

  it('set of an object into an object merges keys (smart merge)', () => {
    const r = build([attr('movement', { walk: 30, fly: 0 }), eff('attributes.movement', 'set', { fly: 60 })]);
    expect(r.character.attributes.movement).toEqual({ walk: 30, fly: 60 });
  });

  it('nested paths create missing containers; null deletes', () => {
    const r = build([eff('attributes.a.b.c', 'set', 1), eff('attributes.a.b.d', 'set', 2), eff('attributes.a.b.d', 'remove', null)]);
    expect(r.character.attributes.a).toEqual({ b: { c: 1 } });
  });

  it('"N feet" strings add as legacy does', () => {
    const r = build([attr('speed', '30 feet'), eff('attributes.speed', 'add', 10)]);
    expect(r.character.attributes.speed).toBe('40 feet');
  });

  it('adding to an unresolved expression composes lazily', () => {
    const r = build([{ id: 'lvl', type: 'Input', default: 5 }, attr('prof', '$(2 + Math.floor((meta.lvl - 1) / 4))'), eff('attributes.prof', 'add', 1)]);
    expect(r.character.attributes.prof).toBe(4);
  });

  it('conditions on a contribution are evaluated against the resolved character', () => {
    const r = build([
      { id: 'lvl', type: 'Input', default: 5 },
      attr('a', 1),
      eff('attributes.a', 'add', 10, { condition: '$(meta.lvl >= 5)' }),
      eff('attributes.a', 'add', 100, { condition: '$(meta.lvl >= 9)' }),
    ]);
    expect(r.character.attributes.a).toBe(11);
  });

  it('a condition on an ancestor folder applies to its children', () => {
    const r = build([
      { id: 'lvl', type: 'Input', default: 1 },
      { id: 'f', type: 'Folder', condition: '$(meta.lvl >= 3)', children: [attr('hidden', true)] },
    ]);
    expect(r.character.attributes.hidden).toBeUndefined();
  });

  it('a contribution may read the cell it contributes to (draft so far)', () => {
    const r = build([attr('p', 0), eff('attributes.p', 'set', 0.5, { condition: '$(attributes.p < 0.5)' })]);
    expect(r.character.attributes.p).toBe(0.5);
    expect(codes(r)).not.toContain('cycle');
  });
});

describe('cells: diagnostics', () => {
  it('reports a dependency cycle between cells and keeps going', () => {
    const r = build([
      eff('attributes.a', 'set', 1, { condition: '$(!attributes.b)' }),
      eff('attributes.b', 'set', 1, { condition: '$(!attributes.a)' }),
    ]);
    const d = r.diagnostics.find((x) => x.code === 'cycle');
    expect(d?.message).toMatch(/attributes\.a -> attributes\.b -> attributes\.a|attributes\.b -> attributes\.a -> attributes\.b/);
  });

  it('reports a cycle between lazy leaves as an error and emits the template text', () => {
    const r = build([attr('x', '$(attributes.y + 1)'), attr('y', '$(attributes.x + 1)')]);
    expect(r.diagnostics.some((d) => d.code === 'cycle' && d.severity === 'error')).toBe(true);
    expect(typeof r.character.attributes.x).toBe('string');
  });

  it('keeps unresolvable templates as source text and says so', () => {
    const r = build([attr('bad', '$(nothing.here + 1)')]);
    expect(r.character.attributes.bad).toBe('$(nothing.here + 1)');
    expect(codes(r)).toContain('eval-throw');
  });
});

describe('collections and late effects', () => {
  const act = (id: string, extra: object = {}) => ({ id, type: 'Activity', name: id, tags: ['t'], ...extra });

  it('appends activities with defaults, skipping ignored ids and duplicates', () => {
    const r = build([act('one'), act('one'), act('arcaneRecovery')]);
    expect(r.character.activities.map((a) => a.id)).toEqual(['one']);
    expect(r.character.activities[0]).toMatchObject({ time: 'free action', range: 'self', duration: 'instantaneous', resource: '' });
  });

  it('applies queries to collections: push to extra, replace substring, set field', () => {
    const r = build([
      act('one', { description: 'Hit per turn. done' }),
      eff('activities[one].extra', 'push', { name: 'N', description: 'D' }),
      eff('activities[t].range', 'set', 'touch'),
      eff('activities[one].description["per turn."]', 'replace', 'per round.'),
    ]);
    const a = r.character.activities[0];
    expect(a.extra).toEqual([{ name: 'N', description: 'D' }]);
    expect(a.range).toBe('touch');
    expect(a.description).toBe('Hit per round. done');
  });

  it('resource short-rest restore pushes onto the shortRest activity that precedes it', () => {
    const r = build([act('shortRest'), { id: 'rage', type: 'Resource', name: 'Rage', quantity: 2, sr: 1 }]);
    expect((r.character.activities[0].extra as any[])[0]).toEqual({ name: 'Rage', description: 'Restore a Rage charge.' });
  });

  it('form-scoped effects land in transformations; unsupported targets warn', () => {
    const r = build([
      { id: 'wild', type: 'Form', name: 'Wild' },
      eff('attributes.resistances', 'push', 'fire', { form: 'wild' }),
      eff('attributes.other', 'set', 1, { form: 'wild' }),
    ]);
    expect((r.character.transformations.wild as any).attributes.resistances).toEqual(['fire']);
    expect(codes(r)).toContain('form-target-unsupported');
  });
});
