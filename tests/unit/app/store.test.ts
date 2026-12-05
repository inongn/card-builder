import { describe, expect, it, vi } from 'vitest';
import { createStore } from '../../../src/app/store';

describe('createStore', () => {
  it('notifies subscribers on change, not on identical state, and stops after unsubscribe', () => {
    const s = createStore({ n: 1 });
    const fn = vi.fn();
    const off = s.subscribe(fn);
    s.setState(s.getState());
    expect(fn).not.toHaveBeenCalled();
    s.setState(prev => ({ n: prev.n + 1 }));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(s.getState()).toEqual({ n: 2 });
    off();
    s.setState({ n: 3 });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
