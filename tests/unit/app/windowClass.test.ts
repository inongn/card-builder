import { describe, expect, it } from 'vitest';
import { isAtLeast, windowClassForWidth } from '../../../src/app/windowClass';

describe('window size classes', () => {
  it('splits at the M3 breakpoints', () => {
    const at = (w: number) => windowClassForWidth(w);
    expect([at(0), at(412), at(599)]).toEqual(['compact', 'compact', 'compact']);
    expect([at(600), at(839)]).toEqual(['medium', 'medium']);
    expect([at(840), at(1199)]).toEqual(['expanded', 'expanded']);
    expect([at(1200), at(1599)]).toEqual(['large', 'large']);
    expect(at(1600)).toBe('xlarge');
  });

  it('orders the classes', () => {
    expect(isAtLeast('expanded', 'medium')).toBe(true);
    expect(isAtLeast('medium', 'medium')).toBe(true);
    expect(isAtLeast('compact', 'medium')).toBe(false);
  });
});
