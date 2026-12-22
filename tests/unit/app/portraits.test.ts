import { describe, expect, it } from 'vitest';
import { createPortraitStore, isUploadedPortrait, withoutUploadedPortrait, MAX_PORTRAITS_LENGTH, PORTRAITS_KEY } from '../../../src/app/portraits';
import { createSafeStorage } from '../../../src/app/storage';

const DAY = 24 * 60 * 60 * 1000;
const picture = (fill = 'AAAA') => `data:image/webp;base64,${fill}`;

function setup(quota = Infinity) {
  const data = new Map<string, string>();
  const inner = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { if (v.length > quota) throw new Error('quota'); data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
  return { data, open: () => createPortraitStore(createSafeStorage(inner)) };
}

describe('portrait store', () => {
  it('stores a picture behind a short reference that survives a reload', () => {
    const { open } = setup();
    const ref = open().add(picture())!;
    expect(isUploadedPortrait(ref)).toBe(true);
    expect(ref.length).toBeLessThan(40);
    expect(open().get(ref)).toBe(picture());
    expect(open().get('upload:unknown')).toBeNull();
  });

  it('refuses a picture past the budget or the browser quota and keeps the earlier ones', () => {
    for (const { open } of [setup(), setup(200)]) {
      const store = open();
      const ref = store.add(picture())!;
      expect(store.add(picture('A'.repeat(MAX_PORTRAITS_LENGTH)))).toBeNull();
      expect(store.get(ref)).toBe(picture());
      expect(open().get(ref)).toBe(picture());
    }
  });

  it('prunes unused pictures once they are a day old', () => {
    const store = setup().open();
    const now = 1_800_000_000_000;
    const used = store.add(picture(), now - 2 * DAY)!;
    const old = store.add(picture(), now - 2 * DAY)!;
    const recent = store.add(picture(), now)!;
    store.prune([used], now);
    expect([used, old, recent].map(r => store.get(r) !== null)).toEqual([true, false, true]);
    store.remove(used);
    expect(store.get(used)).toBeNull();
  });

  it('ignores corrupt or foreign data', () => {
    const { data, open } = setup();
    data.set(PORTRAITS_KEY, '{oops');
    expect(open().get('upload:1')).toBeNull();
    data.set(PORTRAITS_KEY, '{"1":"https://example.com/a.png"}');
    expect(open().get('upload:1')).toBeNull();
  });
});

describe('withoutUploadedPortrait', () => {
  const recipe = (image: string) => ({ inputs: [{ path: [{ id: 'name' }], value: 'X' }, { path: [{ id: 'image' }], value: image }], slots: [] });
  it('drops an upload and keeps a preset', () => {
    expect(withoutUploadedPortrait(recipe('upload:1')).inputs).toHaveLength(1);
    expect(withoutUploadedPortrait(recipe('/portraits/a.webp'))).toEqual(recipe('/portraits/a.webp'));
  });
});
