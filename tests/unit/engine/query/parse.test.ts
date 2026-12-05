import { describe, expect, it } from 'vitest';
import { createLibraryIndex, findInLibrary, joinTagSource, matchQuery, parseQuery, tokenizeQuery } from '../../../../src/engine/query';

const m = (q: string, item: Record<string, unknown>, opts = {}) => matchQuery(parseQuery(q), item, opts);
const find = (q: string) =>
  findInLibrary(
    parseQuery(q),
    createLibraryIndex([
      { id: 'a', tags: ['x', 'y'] },
      { id: 'b', tags: ['y', 'z'] },
      { id: 'c', tags: 'z' },
      { id: 'd' },
    ]),
  );

describe('tokenizeQuery', () => {
  it('pads parens, turns commas into OR, splits on whitespace', () => {
    expect(tokenizeQuery('(a,b)AND  c')).toEqual(['(', 'a', 'OR', 'b', ')', 'AND', 'c']);
  });
});

describe('parseQuery', () => {
  it('empty source has a null root; whitespace-only is an empty node', () => {
    expect(parseQuery('').root).toBeNull();
    expect(parseQuery('   ').root).toEqual({ kind: 'empty' });
  });

  it('parses comparisons with quote stripping', () => {
    const root = parseQuery(`resource="wildShape"`).root;
    expect(root).toEqual({
      kind: 'atom',
      atom: { kind: 'comparison', key: 'resource', operator: '=', value: 'wildShape' },
    });
    expect(parseQuery('proficiency>=1').root).toMatchObject({ atom: { operator: '>=', key: 'proficiency', value: '1' } });
  });

  it('marks dotted tokens as paths', () => {
    expect(parseQuery('movement.fly').root).toMatchObject({ atom: { kind: 'token', isPath: true } });
  });

  it('is case-insensitive on keywords', () => {
    expect(m('a and b', { id: 'a', tags: ['b'] })).toBe(true);
    expect(m('a Or q', { id: 'a' })).toBe(true);
    expect(m('a not b', { id: 'a', tags: ['b'] })).toBe(false);
    expect(m('not a', { id: 'q' })).toBe(true);
  });

  it('joins array tag sources with OR', () => {
    expect(joinTagSource(['a', 'b'])).toBe('a OR b');
    expect(joinTagSource('a b')).toBe('a b');
  });
});

describe('matchQuery (collection items)', () => {
  const item = { id: 'rage', tags: ['barbarian', 'bonusAction'], level: 3, type: 'x' };

  it('bare token: id equals or tags includes', () => {
    expect(m('rage', item)).toBe(true);
    expect(m('barbarian', item)).toBe(true);
    expect(m('nope', item)).toBe(false);
  });

  it('id arrays', () => {
    expect(m('b', { id: ['a', 'b'] })).toBe(true);
    expect(m('c', { id: ['a', 'b'], tags: ['c'] })).toBe(true);
  });

  it('implicit AND, AND, NOT forms, OR, commas', () => {
    expect(m('rage barbarian', item)).toBe(true);
    expect(m('rage AND nope', item)).toBe(false);
    expect(m('rage NOT nope', item)).toBe(true);
    expect(m('rage NOT barbarian', item)).toBe(false);
    expect(m('NOT nope', item)).toBe(true);
    expect(m('NOT NOT rage', item)).toBe(true);
    expect(m('nope OR rage', item)).toBe(true);
    expect(m('nope, rage', item)).toBe(true);
  });

  it('nested parentheses', () => {
    expect(m('(nope OR (rage AND barbarian)) AND NOT (x OR (y AND z))', item)).toBe(true);
    expect(m('((rage))', item)).toBe(true);
    expect(m('(rage', item)).toBe(true); // missing close paren tolerated
    expect(m('rage)', item)).toBe(true); // trailing ')' ignored
  });

  it('AND binds tighter than OR', () => {
    expect(m('nope AND rage OR barbarian', item)).toBe(true);
    expect(m('barbarian OR nope AND nope', item)).toBe(true);
  });

  it('comparisons with numeric coercion', () => {
    expect(m('level>=3', item)).toBe(true);
    expect(m('level>3', item)).toBe(false);
    expect(m('level<4', item)).toBe(true);
    expect(m('level<=2', item)).toBe(false);
    expect(m('level=3', item)).toBe(true);
    expect(m('level="3"', item)).toBe(true);
    expect(m('level>=1', { level: '2' })).toBe(true);
  });

  it('= on arrays means some', () => {
    expect(m('tags=barbarian', item)).toBe(true);
    expect(m('tags=nope', item)).toBe(false);
  });

  it('type= defaults to damage when dice present', () => {
    expect(m('type=damage', { dice: { sides: 6 } })).toBe(true);
    expect(m('type=damage', { type: 'healing', dice: {} })).toBe(false);
    expect(m('type=damage', {})).toBe(false);
  });

  it('missing tokens behave as legacy', () => {
    expect(m('', item)).toBe(true);
    expect(m('   ', item)).toBe(false);
    expect(m('rage AND', item)).toBe(false);
    expect(m('rage OR', item)).toBe(true);
    expect(m('NOT', item)).toBe(true); // NOT of missing factor
  });

  it('special token weaponMastery reads attributes', () => {
    expect(m('weaponMastery', { id: 'x' }, { attributes: { weaponMastery: true } })).toBe(true);
    expect(m('weaponMastery', { id: 'x' }, { attributes: { weaponMastery: 1 } })).toBe(true);
    expect(m('weaponMastery', { id: 'x' }, { attributes: { weaponMastery: false } })).toBe(false);
    expect(m('weaponMastery', { id: 'weaponMastery' }, {})).toBe(false);
  });

  it('evaluates $() in id/tags/fields via injected evaluator', () => {
    const evaluate = (e: string) => e.replace('$(', '').replace(')', '').toUpperCase();
    expect(m('FOO', { id: '$(foo)' }, { evaluate })).toBe(true);
    expect(m('BAR', { id: 'x', tags: ['a', '$(bar)'] }, { evaluate })).toBe(true);
    expect(m('bar', { id: 'x', tags: ['$(bar)'] })).toBe(false);
    expect(m('size=FOO', { size: '$(foo)' }, { evaluate })).toBe(true);
  });

  it('a throwing match yields false', () => {
    expect(m('a', null as unknown as Record<string, unknown>)).toBe(false);
  });
});

describe('findInLibrary', () => {
  it('tags union id', () => {
    expect(find('y')).toEqual(['a', 'b']);
    expect(find('a')).toEqual(['a']);
    expect(find('z')).toEqual(['b', 'c']);
  });
  it('set algebra', () => {
    expect(find('y AND z')).toEqual(['b']);
    expect(find('y z')).toEqual(['b']);
    expect(find('y NOT z')).toEqual(['a']);
    expect(find('x OR z')).toEqual(['a', 'b', 'c']);
    expect(find('x, z')).toEqual(['a', 'b', 'c']);
    expect(find('NOT y')).toEqual(['c', 'd']);
    expect(find('(x OR z) AND NOT (y AND z)')).toEqual(['a', 'c']);
  });
  it('empty source and missing tokens', () => {
    expect(find('')).toEqual([]);
    expect(find('   ')).toEqual([]);
    expect(find('x AND')).toEqual([]);
    expect(find('NOT')).toEqual(['a', 'b', 'c', 'd']);
  });
  it('comparisons and dotted paths against node fields', () => {
    const idx = createLibraryIndex([
      { id: 'a', level: 2, movement: { fly: 30 } } as never,
      { id: 'b', level: 5 } as never,
    ]);
    expect(findInLibrary(parseQuery('level>=3'), idx)).toEqual(['b']);
    expect(findInLibrary(parseQuery('level=2'), idx)).toEqual(['a']);
    expect(findInLibrary(parseQuery('movement.fly'), idx)).toEqual(['a']);
    expect(findInLibrary(parseQuery('NOT movement.fly'), idx)).toEqual(['b']);
  });
});
