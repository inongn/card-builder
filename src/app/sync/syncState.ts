import type { SafeStorage } from '../storage';
import type { Cursor, SyncKind } from './remote';

export const SYNC_STATE_KEY = 'sync_state';

/** What this device knows about the server, kept between visits. */
export interface SyncState {
    code: string;
    /** The player's name, as the owner of the app wrote it. */
    name: string;
    cursors: Readonly<Record<SyncKind, Cursor | null>>;
    /** The version (`updatedAt`) of each record that this device and the server last agreed on. */
    bases: Readonly<Record<SyncKind, Readonly<Record<string, string>>>>;
    /** The ids of the portraits this device knows the server has. */
    portraits: readonly string[];
}

export const newSyncState = (code: string, name: string): SyncState =>
    ({ code, name, cursors: { characters: null, play: null }, bases: { characters: {}, play: {} }, portraits: [] });

export function readSyncState(storage: SafeStorage): SyncState | null {
    try {
        const raw = JSON.parse(storage.get(SYNC_STATE_KEY) ?? 'null') as Partial<SyncState> | null;
        if (!raw || typeof raw.code !== 'string' || !raw.code) return null;
        const fresh = newSyncState(raw.code, String(raw.name ?? ''));
        return { ...fresh, cursors: { ...fresh.cursors, ...raw.cursors }, bases: { ...fresh.bases, ...raw.bases }, portraits: raw.portraits ?? [] };
    } catch {
        return null;
    }
}

export function writeSyncState(storage: SafeStorage, state: SyncState | null): void {
    if (state) storage.set(SYNC_STATE_KEY, JSON.stringify(state));
    else storage.remove(SYNC_STATE_KEY);
}

/** Codes are typed by hand: capitals, and spaces for the dashes, are accepted. */
export const normalizeCode = (typed: string): string => typed.trim().toLowerCase().replace(/[\s-]+/g, '-');
export const isPlausibleCode = (code: string): boolean => /^[a-z]+(-[a-z]+){3,}$/.test(code);
