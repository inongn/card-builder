import { describe, expect, it, vi } from 'vitest';
import { initialNavigation } from '../../../src/app/navigation';
import type { NavigationState, View } from '../../../src/app/navigation';
import { createDraftStorage, createRouter, formatRoute, parseRoute, routeOf } from '../../../src/app/router';
import type { BuilderDraft, RouterEnv, SavedTarget } from '../../../src/app/router';
import { createStore } from '../../../src/app/store';
import { emptyRecipe } from '../../../src/engine/recipe';

describe('parseRoute / formatRoute', () => {
  it('parses every route shape', () => {
    expect(parseRoute('')).toEqual({ view: 'dashboard' });
    expect(parseRoute('#')).toEqual({ view: 'dashboard' });
    expect(parseRoute('#/')).toEqual({ view: 'dashboard' });
    expect(parseRoute('#/builder')).toEqual({ view: 'builder', step: null });
    expect(parseRoute('#/builder/')).toEqual({ view: 'builder', step: null });
    expect(parseRoute('#/builder/class')).toEqual({ view: 'builder', step: 'class' });
    expect(parseRoute('#/play/123')).toEqual({ view: 'play', id: '123' });
    expect(parseRoute('#/print/sample_wizard_evoker')).toEqual({ view: 'print', id: 'sample_wizard_evoker' });
  });

  it('decodes ids and rejects everything else', () => {
    expect(parseRoute('#/play/a%20b%2Fc')).toEqual({ view: 'play', id: 'a b/c' });
    for (const bad of ['#/play', '#/play/', '#/play/%E0%A4%A', '#/print/a/b', '#/nowhere', '#foo', '#/builder/a/b']) {
      expect(parseRoute(bad), bad).toBeNull();
    }
  });

  it('round-trips', () => {
    for (const hash of ['#/', '#/builder', '#/builder/abilities', '#/play/42', '#/print/sample_x', '#/play/a%20b%2Fc']) {
      expect(formatRoute(parseRoute(hash)!), hash).toBe(hash);
    }
  });

  it('maps a navigation state to its route', () => {
    const base = initialNavigation();
    expect(routeOf(base)).toEqual({ view: 'dashboard' });
    expect(routeOf({ ...base, view: 'builder', selectedCategory: 'class' })).toEqual({ view: 'builder', step: 'class' });
    expect(routeOf({ ...base, view: 'play', loadedCharacterId: 7 })).toEqual({ view: 'play', id: '7' });
    expect(routeOf({ ...base, view: 'print', loadedCharacterId: null })).toBeNull();
  });
});

/** A browser history in memory: entries with a hash and a router entry number. */
function fakeBrowser(initialHash = '') {
  const entries: Array<{ hash: string; entry: number | null; previous?: View }> = [{ hash: initialHash, entry: null }];
  let index = 0;
  const listeners = new Set<() => void>();
  const env: RouterEnv = {
    hash: () => entries[index].hash,
    entry: () => entries[index].entry,
    previousView: () => entries[index].previous ?? null,
    push(hash, entry, previous) {
      entries.splice(index + 1);
      entries.push({ hash, entry, previous });
      index++;
    },
    replace(hash, entry) {
      entries[index] = { ...entries[index], hash: hash ?? entries[index].hash, entry };
    },
    back: () => go(-1),
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  const go = (delta: number) => {
    index += delta;
    for (const l of [...listeners]) l();
  };
  return { env, entries, go, at: () => index, edit(hash: string) { entries.splice(index + 1); entries.push({ hash, entry: null }); index++; for (const l of [...listeners]) l(); } };
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const recipe = (marker: string) => ({ ...emptyRecipe(), marker });

function setup(options: { hash?: string; saved?: Record<string, SavedTarget>; draft?: BuilderDraft | null } = {}) {
  const browser = fakeBrowser(options.hash);
  const nav = createStore<NavigationState>(initialNavigation());
  const loaded: unknown[] = [];
  const saved = options.saved ?? { '1': { id: 1, recipe: recipe('one') }, sample_a: { id: 'sample_a', recipe: recipe('sample') } };
  const drafts = { read: vi.fn(() => options.draft ?? null), write: vi.fn(), clear: vi.fn() };
  const router = createRouter({
    nav,
    env: browser.env,
    find: async id => saved[id],
    loadRecipe: r => { loaded.push(r); },
    drafts,
  });
  const patch = (p: Partial<NavigationState>) => nav.setState(s => ({ ...s, ...p }));
  return { browser, nav, router, loaded, patch, drafts };
}

describe('router', () => {
  it('boots to the dashboard on an empty hash without touching the URL', async () => {
    const { browser, nav, router } = setup();
    await router.start();
    expect(nav.getState().view).toBe('dashboard');
    expect(browser.env.hash()).toBe('');
    expect(browser.entries).toHaveLength(1);
    expect(browser.entries[0].entry).toBe(0);
  });

  it('pushes on view changes and replaces on builder step changes', async () => {
    const { browser, router, patch } = setup();
    await router.start();
    patch({ view: 'builder', selectedCategory: 'origin', loadedCharacterId: 5, isNewCharacterCreation: true });
    expect(browser.entries.map(e => e.hash)).toEqual(['', '#/builder/origin']);
    patch({ selectedCategory: 'class' });
    patch({ selectedCategory: 'abilities' });
    expect(browser.entries.map(e => e.hash)).toEqual(['', '#/builder/abilities']);
    patch({ view: 'play' });
    expect(browser.entries.map(e => e.hash)).toEqual(['', '#/builder/abilities', '#/play/5']);
  });

  it('does not put anything but the route in the URL (dialog-only state changes nothing)', async () => {
    const { browser, router, patch } = setup();
    await router.start();
    patch({ loadedCharacterId: 9 });
    expect(browser.entries).toHaveLength(1);
  });

  it('back and forward move the store', async () => {
    const { browser, nav, router, patch } = setup();
    await router.start();
    patch({ loadedCharacterId: 1 });
    patch({ view: 'play' });
    expect(nav.getState().view).toBe('play');
    browser.go(-1);
    await tick();
    expect(nav.getState().view).toBe('dashboard');
    expect(browser.entries).toHaveLength(2);
    browser.go(1);
    await tick();
    expect(nav.getState().view).toBe('play');
    expect(nav.getState().loadedCharacterId).toBe(1);
  });

  it('restores a saved or sample character from the URL and loads its recipe', async () => {
    const saved = setup({ hash: '#/play/1' });
    await saved.router.start();
    expect(saved.nav.getState()).toMatchObject({ view: 'play', loadedCharacterId: 1, isNewCharacterCreation: false });
    expect(saved.loaded).toEqual([recipe('one')]);

    const sample = setup({ hash: '#/print/sample_a' });
    await sample.router.start();
    expect(sample.nav.getState()).toMatchObject({ view: 'print', loadedCharacterId: 'sample_a' });
    expect(sample.loaded).toEqual([recipe('sample')]);
    expect(sample.browser.env.hash()).toBe('#/print/sample_a');
  });

  it('falls back to the dashboard, replacing the entry, for unknown ids and garbage', async () => {
    for (const hash of ['#/play/nope', '#/print/x', '#/nowhere', '#/builder/class']) {
      const { browser, nav, router } = setup({ hash });
      await router.start();
      expect(nav.getState().view, hash).toBe('dashboard');
      expect(browser.entries.map(e => e.hash), hash).toEqual(['#/']);
    }
  });

  it('restores the builder from the draft', async () => {
    const draft: BuilderDraft = { recipe: recipe('draft'), builderSource: 'play', isNewCharacterCreation: true, loadedCharacterId: 77 };
    const { nav, router, loaded, browser } = setup({ hash: '#/builder/class', draft });
    await router.start();
    expect(nav.getState()).toMatchObject({ view: 'builder', selectedCategory: 'class', builderSource: 'play', isNewCharacterCreation: true, loadedCharacterId: 77 });
    expect(loaded).toEqual([draft.recipe]);
    expect(browser.env.hash()).toBe('#/builder/class');
  });

  it('keeps the session when moving back into the builder within the page', async () => {
    const { browser, nav, router, loaded, patch } = setup();
    await router.start();
    patch({ view: 'builder', selectedCategory: 'class', loadedCharacterId: 5, isNewCharacterCreation: true });
    patch({ view: 'dashboard' });
    browser.go(-1);
    await tick();
    expect(nav.getState()).toMatchObject({ view: 'builder', selectedCategory: 'class', loadedCharacterId: 5, isNewCharacterCreation: true });
    expect(loaded).toEqual([]);
  });

  it('follows hash edits', async () => {
    const { browser, nav, router } = setup();
    await router.start();
    browser.edit('#/play/sample_a');
    await tick();
    expect(nav.getState()).toMatchObject({ view: 'play', loadedCharacterId: 'sample_a' });
  });

  it('goBackTo uses history when the previous entry is that view, otherwise the fallback', async () => {
    const { browser, nav, router, patch } = setup();
    await router.start();
    const fallback = vi.fn();
    router.goBackTo('dashboard', fallback);
    expect(fallback).toHaveBeenCalledTimes(1);

    patch({ view: 'builder', selectedCategory: 'origin', loadedCharacterId: 5, builderSource: 'dashboard' });
    router.goBackTo('dashboard', fallback);
    await tick();
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(browser.at()).toBe(0);
    expect(nav.getState().view).toBe('dashboard');

    // previous entry is another view: fallback runs
    patch({ loadedCharacterId: 1 });
    patch({ view: 'play' });
    router.goBackTo('builder', fallback);
    expect(fallback).toHaveBeenCalledTimes(2);
  });
});

describe('router after a reload', () => {
  it('goBackTo still uses history: the entry remembers the view it was pushed from', async () => {
    const first = setup();
    await first.router.start();
    first.patch({ loadedCharacterId: 1, view: 'play' });
    expect(first.browser.env.previousView()).toBe('dashboard');
    first.router.stop();

    // A reload: same browser history, fresh store and router
    const nav = createStore<NavigationState>(initialNavigation());
    const router = createRouter({
      nav,
      env: first.browser.env,
      find: async id => (id === '1' ? { id: 1, recipe: recipe('one') } : undefined),
      loadRecipe: () => {},
      drafts: { read: () => null, write: () => {}, clear: () => {} },
    });
    await router.start();
    expect(nav.getState().view).toBe('play');
    const fallback = vi.fn();
    router.goBackTo('dashboard', fallback);
    await tick();
    expect(fallback).not.toHaveBeenCalled();
    expect(first.browser.at()).toBe(0);
    expect(nav.getState().view).toBe('dashboard');
  });
});

describe('draft storage', () => {
  const memory = () => {
    const map = new Map<string, string>();
    return { get: (k: string) => map.get(k) ?? null, set: (k: string, v: string) => { map.set(k, v); }, remove: (k: string) => { map.delete(k); } };
  };

  it('round-trips a draft and ignores garbage', () => {
    const storage = memory();
    const drafts = createDraftStorage(storage);
    expect(drafts.read()).toBeNull();
    const draft: BuilderDraft = { recipe: recipe('x'), builderSource: 'play', isNewCharacterCreation: true, loadedCharacterId: 12 };
    drafts.write(draft);
    expect(drafts.read()).toEqual(draft);
    drafts.clear();
    expect(drafts.read()).toBeNull();
    storage.set('aspida_builder_draft', '{not json');
    expect(drafts.read()).toBeNull();
    storage.set('aspida_builder_draft', JSON.stringify({ recipe: {} }));
    expect(drafts.read()).toBeNull();
  });
});
