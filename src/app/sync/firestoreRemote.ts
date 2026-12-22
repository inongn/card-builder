import { initializeApp } from 'firebase/app';
import type { FirebaseOptions } from 'firebase/app';
import {
    Timestamp, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, orderBy, query, runTransaction, serverTimestamp, setDoc, where,
} from 'firebase/firestore/lite';
import type { Firestore } from 'firebase/firestore/lite';
import type { Cursor, Remote, RemoteRecord } from './remote';

const toCursor = (t: Timestamp): Cursor => `${t.seconds}.${t.nanoseconds}`;
function fromCursor(cursor: Cursor): Timestamp {
    const [seconds, nanoseconds] = cursor.split('.').map(Number);
    return new Timestamp(seconds, nanoseconds);
}

let db: Firestore | null = null;

/** Opens the database once. `emulator` is the port of a local Firestore emulator (tests). */
export function openDatabase(config: FirebaseOptions, emulator?: number): Firestore {
    if (!db) {
        db = getFirestore(initializeApp(config));
        if (emulator) connectFirestoreEmulator(db, '127.0.0.1', emulator);
    }
    return db;
}

/** One player's records in Firestore: `characters`, `play` and `portraits` under `players/<code>` (rules: firebase/firestore.rules). */
export function createFirestoreRemote(database: Firestore, code: string): Remote {
    const player = doc(database, 'players', code);
    return {
        async player() {
            const found = await getDoc(player);
            return found.exists() ? { name: String(found.get('name') ?? '') } : null;
        },
        async pull(kind, cursor) {
            const changed = cursor ? [where('syncedAt', '>', fromCursor(cursor))] : [];
            const { docs } = await getDocs(query(collection(player, kind), ...changed, orderBy('syncedAt')));
            const records = docs.map((d): RemoteRecord => ({ id: d.id, updatedAt: String(d.get('updatedAt')), data: (d.get('data') as string | undefined) ?? null }));
            const last = docs.at(-1)?.get('syncedAt') as Timestamp | undefined;
            return { records, cursor: last ? toCursor(last) : cursor };
        },
        push(kind, { id, updatedAt, data }, base) {
            const ref = doc(player, kind, id);
            return runTransaction(database, async tx => {
                const current = await tx.get(ref);
                if (current.get('updatedAt') !== base) return false;
                tx.set(ref, { ...(data === null ? {} : { data }), updatedAt, syncedAt: serverTimestamp() });
                return true;
            });
        },
        async portrait(id) {
            return ((await getDoc(doc(player, 'portraits', id))).get('data') as string | undefined) ?? null;
        },
        addPortrait: (id, data) => setDoc(doc(player, 'portraits', id), { data }),
    };
}
