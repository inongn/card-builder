import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCharacterRepository, toSummary } from '../../../../src/app/characterRepository';
import { createPlayStateStore } from '../../../../src/app/playStates';
import { createPortraitStore } from '../../../../src/app/portraits';
import { createSafeStorage } from '../../../../src/app/storage';
import type { Remote, RemoteRecord, SyncKind } from '../../../../src/app/sync/remote';
import { createSyncEngine } from '../../../../src/app/sync/syncEngine';

const CODE = 'maple-anchor-violet-storm';

/** The server: per kind, records in the order they were last written. */
function createServer() {
  const records: Record<SyncKind, (RemoteRecord & { seq: number })[]> = { characters: [], play: [] };
  const portraits = new Map<string, string>();
  let seq = 0;
  const check = () => { if (!server.online) throw new Error('offline'); };
  const server: { online: boolean; known: boolean; uploads: number; portraits: typeof portraits; records: typeof records; beforePush?: () => Promise<void>; remote: Remote } = {
    online: true,
    known: true,
    uploads: 0,
    portraits,
    records,
    remote: {
      async player() { check(); return server.known ? { name: 'Ana' } : null; },
      async pull(kind, cursor) {
        check();
        const changed = records[kind].filter(r => r.seq > Number(cursor ?? 0));
        return { records: changed.map(({ id, updatedAt, data }) => ({ id, updatedAt, data })), cursor: changed.length ? String(changed.at(-1)!.seq) : cursor };
      },
      async push(kind, record, base) {
        const hook = server.beforePush;
        server.beforePush = undefined;
        await hook?.();
        check();
        const i = records[kind].findIndex(r => r.id === record.id);
        if (records[kind][i]?.updatedAt !== base) return false;
        if (i >= 0) records[kind].splice(i, 1);
        records[kind].push({ ...record, seq: ++seq });
        return true;
      },
      async portrait(id) { check(); return portraits.get(id) ?? null; },
      async addPortrait(id, dataUrl) { check(); portraits.set(id, dataUrl); server.uploads++; },
    },
  };
  return server;
}

const recipe = (name: string, note = '') => ({ inputs: [{ path: [{ id: 'name' }], value: name }, { path: [{ id: 'note' }], value: note }], slots: [] });
const character = (id: number, name: string, at: string, note = '') => toSummary({ meta: { name } }, recipe(name, note), { id, now: at });

function createDevice(server: ReturnType<typeof createServer>, paused = () => false) {
  const data = new Map<string, string>();
  const storage = createSafeStorage({ getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => { data.delete(k); } });
  const characters = createCharacterRepository(storage);
  const plays = createPlayStateStore(storage);
  const portraits = createPortraitStore(storage);
  const open = () => createSyncEngine({ storage, local: { characters, plays, portraits }, openRemote: async () => server.remote, paused });
  const engine = open();
  return {
    storage, characters, plays, portraits, engine, open,
    async connect() { expect(await engine.connect(CODE)).toBe('ok'); await engine.sync(); },
    names: () => characters.list().map(c => c.name).sort(),
    note: (id: number) => characters.get(id)?.recipe.inputs[1].value,
    hp: (id: number) => plays.get(id).currentHp,
  };
}
const hp = (currentHp: string) => () => ({ currentHp, tempHp: '', usedResources: {} });

async function twoDevices() {
  const server = createServer();
  const a = createDevice(server);
  const b = createDevice(server);
  a.characters.upsert(character(1, 'Tibbet', 't1', 'first'));
  a.plays.update(1, hp('10'), 't1');
  await a.connect();
  await b.connect();
  return { server, a, b };
}

afterEach(() => { vi.useRealTimers(); });

describe('sync', () => {
  it('merges the characters of two devices, with their play state', async () => {
    const server = createServer();
    const a = createDevice(server);
    const b = createDevice(server);
    a.characters.upsert(character(1, 'Tibbet', 't1'));
    a.plays.update(1, hp('10'), 't1');
    b.characters.upsert(character(2, 'Enya', 't1'));
    await a.connect();
    await b.connect();
    await a.engine.sync();
    expect(a.names()).toEqual(['Enya', 'Tibbet']);
    expect(b.names()).toEqual(['Enya', 'Tibbet']);
    expect(b.hp(1)).toBe('10');
    expect(a.engine.store.getState()).toEqual({ player: 'Ana', status: 'idle' });
    expect(a.engine.hasPending() || b.engine.hasPending()).toBe(false);
  });

  it('carries edits and deletions over, and does not bring a deleted character back', async () => {
    const { server, a, b } = await twoDevices();
    a.characters.upsert(character(1, 'Tibbet', 't2', 'second'));
    await a.engine.sync();
    await b.engine.sync();
    expect(b.note(1)).toBe('second');
    b.characters.remove(1, 't3');
    b.plays.remove(1);
    await b.engine.sync();
    await a.engine.sync();
    await b.engine.sync();
    expect(a.names()).toEqual([]);
    expect(b.names()).toEqual([]);
    expect(server.records.characters).toMatchObject([{ id: '1', data: null }]);
  });

  it('is not confused by its own writes coming back', async () => {
    const server = createServer();
    const a = createDevice(server);
    a.characters.upsert(character(1, 'Tibbet', 't1'));
    await a.connect();
    a.characters.upsert(character(1, 'Tibbet', 't2', 'edited'));
    await a.engine.sync();
    a.characters.remove(1, 't3');
    await a.engine.sync();
    await a.engine.sync();
    expect(a.names()).toEqual([]);
  });

  it.each([['the first', 't2', 't3', 'from b'], ['the second', 't3', 't2', 'from a']])('keeps both versions of a conflict; %s device to sync has the older or newer one', async (_, atA, atB, winner) => {
    const { a, b } = await twoDevices();
    a.characters.upsert(character(1, 'Tibbet', atA, 'from a'));
    b.characters.upsert(character(1, 'Tibbet', atB, 'from b'));
    await a.engine.sync();
    await b.engine.sync();
    await a.engine.sync();
    for (const device of [a, b]) {
      expect(device.names()).toEqual(['Tibbet', 'Tibbet (2)']);
      expect(device.note(1)).toBe(winner);
      const copy = device.characters.list().find(c => c.id !== 1)!;
      expect(copy.recipe.inputs.map(i => i.value)).toEqual(['Tibbet (2)', winner === 'from a' ? 'from b' : 'from a']);
      expect(device.engine.hasPending()).toBe(false);
    }
  });

  it('makes no copy when both devices made the same edit', async () => {
    const { a, b } = await twoDevices();
    a.characters.upsert(character(1, 'Tibbet', 't2', 'same'));
    b.characters.upsert(character(1, 'Tibbet', 't3', 'same'));
    await a.engine.sync();
    await b.engine.sync();
    await a.engine.sync();
    expect([a.names(), b.names()]).toEqual([['Tibbet'], ['Tibbet']]);
  });

  it('lets an edit win over a deletion, whichever syncs first', async () => {
    for (const editFirst of [true, false]) {
      const { a, b } = await twoDevices();
      a.characters.upsert(character(1, 'Tibbet', 't2', 'edited'));
      b.characters.remove(1, 't3');
      for (const device of editFirst ? [a, b, a] : [b, a, b]) await device.engine.sync();
      expect([a.note(1), b.note(1)]).toEqual(['edited', 'edited']);
      expect(b.characters.deletions()).toEqual({});
    }
  });

  it('keeps the latest hit points', async () => {
    const { a, b } = await twoDevices();
    a.plays.update(1, hp('8'), 't3');
    b.plays.update(1, hp('5'), 't2');
    await a.engine.sync();
    await b.engine.sync();
    await a.engine.sync();
    expect([a.hp(1), b.hp(1)]).toEqual(['8', '8']);
  });

  it('takes in a change made between its pull and its push', async () => {
    const { server, a, b } = await twoDevices();
    a.characters.upsert(character(1, 'Tibbet', 't2', 'from a'));
    b.characters.upsert(character(1, 'Tibbet', 't3', 'from b'));
    server.beforePush = () => b.engine.sync();
    await a.engine.sync();
    expect(a.names()).toEqual(['Tibbet', 'Tibbet (2)']);
    expect(a.note(1)).toBe('from b');
    expect(a.engine.store.getState().status).toBe('idle');
  });

  it('keeps working offline and sends the changes later, also after a restart', async () => {
    const { server, a, b } = await twoDevices();
    server.online = false;
    a.characters.upsert(character(3, 'Offline', 't4'));
    await a.engine.sync();
    expect(a.engine.store.getState().status).toBe('failed');
    expect(a.engine.hasPending()).toBe(true);
    server.online = true;
    const restarted = a.open();
    expect(restarted.store.getState().player).toBe('Ana');
    await restarted.sync();
    await b.engine.sync();
    expect(b.names()).toEqual(['Offline', 'Tibbet']);
  });

  it('checks a typed code', async () => {
    const server = createServer();
    const a = createDevice(server);
    expect(await a.engine.connect('ana')).toBe('unknown');
    server.known = false;
    expect(await a.engine.connect(CODE)).toBe('unknown');
    server.online = false;
    expect(await a.engine.connect(CODE)).toBe('failed');
    expect(a.engine.store.getState().player).toBeNull();
    server.online = server.known = true;
    expect(await a.engine.connect('  Maple anchor  VIOLET-storm ')).toBe('ok');
    server.known = false;
    await a.engine.sync();
    await a.engine.sync();
    expect(a.engine.store.getState().status).toBe('refused');
  });

  it('forgets a code without deleting anything on the server, and gets it all back with the code', async () => {
    const { server, a } = await twoDevices();
    a.engine.disconnect();
    a.characters.clear('t5');
    a.plays.remove(1);
    await a.engine.sync();
    expect(server.records.characters[0].data).not.toBeNull();
    await a.connect();
    expect(a.names()).toEqual(['Tibbet']);
    expect(a.hp(1)).toBe('10');
  });

  it('drops what arrives after the code was removed', async () => {
    const { server, a, b } = await twoDevices();
    b.characters.upsert(character(2, 'Late', 't2'));
    await b.engine.sync();
    const pull = server.remote.pull;
    vi.spyOn(server.remote, 'pull').mockImplementationOnce(async (kind, cursor) => { const r = await pull(kind, cursor); a.engine.disconnect(); return r; });
    await a.engine.sync();
    expect(a.names()).toEqual(['Tibbet']);
    expect(a.engine.store.getState()).toEqual({ player: null, status: 'idle' });
  });

  it('takes nothing in while a draft is open, so saving it is seen as a conflict', async () => {
    const server = createServer();
    let editing = false;
    const a = createDevice(server, () => editing);
    const b = createDevice(server);
    a.characters.upsert(character(1, 'Tibbet', 't1'));
    await a.connect();
    await b.connect();
    editing = true;
    b.characters.upsert(character(1, 'Tibbet', 't2', 'from b'));
    await b.engine.sync();
    await a.engine.sync();
    expect(a.note(1)).toBe('');
    a.characters.upsert(character(1, 'Tibbet', 't3', 'draft'));
    editing = false;
    await a.engine.sync();
    expect(a.names()).toEqual(['Tibbet', 'Tibbet (2)']);
    expect(a.note(1)).toBe('draft');
  });

  it('sends a portrait once and fetches it where it is missing', async () => {
    const { server, a, b } = await twoDevices();
    const picture = 'data:image/webp;base64,AAAA';
    const image = a.portraits.add(picture)!;
    a.characters.upsert({ ...character(1, 'Tibbet', 't2'), image });
    expect(a.engine.hasPending()).toBe(true);
    await a.engine.sync();
    await b.engine.sync();
    expect(b.portraits.get(image)).toBe(picture);
    b.characters.upsert({ ...character(1, 'Tibbet', 't3', 'edited'), image });
    await b.engine.sync();
    await a.engine.sync();
    expect(server.uploads).toBe(1);
    expect(a.engine.hasPending() || b.engine.hasPending()).toBe(false);
  });

  it('sends the portraits of characters that synced before portraits did', async () => {
    const server = createServer();
    const a = createDevice(server);
    const image = a.portraits.add('data:image/webp;base64,AAAA')!;
    a.characters.upsert({ ...character(1, 'Tibbet', 't1'), image });
    await a.connect();
    server.portraits.clear();
    const before = JSON.parse(a.storage.get('sync_state')!);
    delete before.portraits;
    a.storage.set('sync_state', JSON.stringify(before));
    await a.open().sync();
    expect(server.portraits.size).toBe(1);
  });

  it('syncs the rest when a portrait is missing or does not fit', async () => {
    const { server, a, b } = await twoDevices();
    a.characters.upsert({ ...character(1, 'Tibbet', 't2', 'lost'), image: 'upload:lost' });
    const big = a.portraits.add('data:image/webp;base64,AAAA')!;
    a.characters.upsert({ ...character(2, 'Enya', 't2'), image: big });
    await a.engine.sync();
    vi.spyOn(b.portraits, 'put').mockReturnValue(false);
    await b.engine.sync();
    expect(b.names()).toEqual(['Enya', 'Tibbet']);
    expect(b.engine.store.getState().status).toBe('idle');
    expect(b.engine.hasPending()).toBe(false);
    expect(server.uploads).toBe(1);
  });

  it('schedules a round only when there is something to send', async () => {
    const { server, a } = await twoDevices();
    vi.useFakeTimers();
    const pull = vi.spyOn(server.remote, 'pull');
    a.engine.schedule(500);
    await vi.advanceTimersByTimeAsync(1000);
    expect(pull).not.toHaveBeenCalled();
    a.plays.update(1, hp('1'), 't9');
    a.engine.schedule(500);
    await vi.advanceTimersByTimeAsync(1000);
    expect(server.records.play).toMatchObject([{ id: '1', updatedAt: 't9' }]);
  });
});
