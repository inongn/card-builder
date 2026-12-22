import { beforeEach, describe, expect, it } from 'vitest';
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { createFirestoreRemote, openDatabase } from '../../src/app/sync/firestoreRemote';

const PROJECT = 'demo-aspida';
const PORT = 8085;
const ANA = 'maple-anchor-violet-storm';
const LEO = 'river-candle-copper-moon';
const UNKNOWN = 'nobody-has-this-code';

const db = openDatabase({ projectId: PROJECT, apiKey: 'demo' }, PORT);
const documents = `http://127.0.0.1:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents`;

beforeEach(async () => {
  await fetch(`http://127.0.0.1:${PORT}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  // As the owner does in the console: `Bearer owner` skips the rules.
  for (const [code, name] of [[ANA, 'Ana'], [LEO, 'Leo']]) {
    const response = await fetch(`${documents}/players/${code}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { name: { stringValue: name } } }),
    });
    expect(response.ok).toBe(true);
  }
});

const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' });
const record = (extra: object = {}) => ({ data: '{}', updatedAt: 't1', syncedAt: serverTimestamp(), ...extra });

describe('access rules', () => {
  it('opens one player by code and never lists players', async () => {
    expect(await createFirestoreRemote(db, ANA).player()).toEqual({ name: 'Ana' });
    expect(await createFirestoreRemote(db, UNKNOWN).player()).toBeNull();
    await denied(getDocs(collection(db, 'players')));
    await denied(getDocs(collectionGroup(db, 'characters')));
  });

  it('refuses everything under an unknown code', async () => {
    await denied(getDocs(collection(db, 'players', UNKNOWN, 'characters')));
    await denied(getDoc(doc(db, 'players', UNKNOWN, 'play', '1')));
    await denied(setDoc(doc(db, 'players', UNKNOWN, 'characters', '1'), record()));
  });

  it('does not let clients create, change or remove players', async () => {
    await denied(setDoc(doc(db, 'players', UNKNOWN), { name: 'Eve' }));
    await denied(setDoc(doc(db, 'players', ANA), { name: 'Eve' }));
    await denied(deleteDoc(doc(db, 'players', ANA)));
  });

  it('accepts only well-formed records of a limited size', async () => {
    const ref = doc(db, 'players', ANA, 'characters', '1');
    await setDoc(ref, record());
    await denied(setDoc(ref, record({ extra: 1 })));
    await denied(setDoc(ref, record({ data: 5 })));
    await denied(setDoc(ref, record({ syncedAt: new Date(0) })));
    await denied(setDoc(ref, record({ data: 'x'.repeat(200_001) })));
    await denied(setDoc(doc(db, 'players', ANA, 'play', '1'), record({ data: 'x'.repeat(20_001) })));
    await denied(setDoc(doc(db, 'players', ANA, 'other', '1'), record()));
    await denied(deleteDoc(ref));
  });
});

describe('portraits', () => {
  const picture = `data:image/webp;base64,${'A'.repeat(100_000)}`;
  const at = (code: string, id = 'p1') => doc(db, 'players', code, 'portraits', id);

  it('are stored once and read back by id', async () => {
    const ana = createFirestoreRemote(db, ANA);
    await ana.addPortrait('p1', picture);
    await ana.addPortrait('p1', picture);
    expect(await ana.portrait('p1')).toBe(picture);
    expect(await ana.portrait('p2')).toBeNull();
    expect(await createFirestoreRemote(db, LEO).portrait('p1')).toBeNull();
  });

  it('accept only pictures under a known code, and are not replaced, listed or removed', async () => {
    await setDoc(at(ANA), { data: picture });
    await denied(setDoc(at(ANA), { data: `${picture}B` }));
    await denied(setDoc(at(ANA, 'p2'), { data: 'text' }));
    await denied(setDoc(at(ANA, 'p2'), { data: picture, more: 1 }));
    await denied(setDoc(at(ANA, 'p2'), { data: `data:image/webp;base64,${'A'.repeat(900_000)}` }));
    await denied(setDoc(at(UNKNOWN), { data: picture }));
    await denied(getDoc(at(UNKNOWN)));
    await denied(getDocs(collection(db, 'players', ANA, 'portraits')));
    await denied(deleteDoc(at(ANA)));
  });
});

describe('Firestore remote', () => {
  it('sends and receives changes since a cursor, for that player only', async () => {
    const ana = createFirestoreRemote(db, ANA);
    expect(await ana.push('characters', { id: '1', updatedAt: 't1', data: '{"a":1}' }, undefined)).toBe(true);
    const first = await ana.pull('characters', null);
    expect(first.records).toEqual([{ id: '1', updatedAt: 't1', data: '{"a":1}' }]);
    expect(await ana.pull('characters', first.cursor)).toEqual({ records: [], cursor: first.cursor });
    expect(await ana.push('characters', { id: '2', updatedAt: 't2', data: null }, undefined)).toBe(true);
    expect((await ana.pull('characters', first.cursor)).records).toEqual([{ id: '2', updatedAt: 't2', data: null }]);
    expect((await ana.pull('play', null)).records).toEqual([]);
    expect((await createFirestoreRemote(db, LEO).pull('characters', null)).records).toEqual([]);
  });

  it('does not overwrite a version it has not seen', async () => {
    const ana = createFirestoreRemote(db, ANA);
    await ana.push('characters', { id: '1', updatedAt: 't1', data: '1' }, undefined);
    expect(await ana.push('characters', { id: '1', updatedAt: 't2', data: '2' }, undefined)).toBe(false);
    expect(await ana.push('characters', { id: '1', updatedAt: 't2', data: '2' }, 't1')).toBe(true);
    expect((await ana.pull('characters', null)).records).toEqual([{ id: '1', updatedAt: 't2', data: '2' }]);
  });
});
