import type { SafeStorage } from '../storage';
import { createStore } from '../store';
import type { Store } from '../store';
import type { LocalData } from './reconcile';
import { fetchPortraits, hasPending, sendPortraits, syncKind } from './reconcile';
import type { Remote } from './remote';
import { SYNC_KINDS } from './remote';
import { isPlausibleCode, newSyncState, normalizeCode, readSyncState, writeSyncState } from './syncState';
import type { SyncState } from './syncState';

/** `refused`: the server no longer accepts the code. `failed`: no connection, or the server is out of quota. */
export type SyncStatus = 'idle' | 'syncing' | 'failed' | 'refused';

export interface SyncView {
    /** The player whose code this device has; null without a code. */
    player: string | null;
    status: SyncStatus;
}

export interface SyncEngine {
    store: Pick<Store<SyncView>, 'getState' | 'subscribe'>;
    /** Checks a typed code and starts syncing with it. */
    connect(typed: string): Promise<'ok' | 'unknown' | 'failed'>;
    /** Forgets the code. The characters are the caller's to remove. */
    disconnect(): void;
    /** Syncs now, or right after the round under way. Never rejects. */
    sync(): Promise<void>;
    /** Syncs after a pause, when this device has something to send. */
    schedule(delayMs: number): void;
    hasPending(): boolean;
}

export interface SyncEngineOptions {
    storage: SafeStorage;
    local: LocalData;
    openRemote: (code: string) => Promise<Remote>;
    /** While true (an open builder draft) nothing is taken in, so that saving the draft is seen as a conflict. */
    paused?: () => boolean;
    onSynced?: () => void;
}

const MAX_ROUNDS = 3;

export function createSyncEngine({ storage, local, openRemote, paused = () => false, onSynced }: SyncEngineOptions): SyncEngine {
    let state = readSyncState(storage);
    const store = createStore<SyncView>({ player: state?.name ?? null, status: 'idle' });
    const setStatus = (status: SyncStatus) => store.setState(v => (v.status === status ? v : { ...v, status }));

    let running: Promise<void> | null = null;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const pending = () => state !== null && hasPending(local, state);

    async function round(): Promise<void> {
        const started = state;
        if (!started) return;
        /** The code was removed or replaced meanwhile: this round's results are no longer wanted. */
        const stale = () => state?.code !== started.code;
        const save = (next: SyncState) => {
            if (stale()) throw new Error('disconnected');
            state = next;
            writeSyncState(storage, next);
        };
        setStatus('syncing');
        try {
            const remote = await openRemote(started.code);
            const player = await remote.player();
            if (stale()) return;
            if (!player) {
                setStatus('refused');
                return;
            }
            const server = guarded(remote, () => stale() || paused());
            await sendPortraits(server, local, state!, save);
            let retry = true;
            for (let i = 0; retry && i < MAX_ROUNDS; i++) {
                retry = false;
                for (const kind of SYNC_KINDS) {
                    const result = await syncKind(server, local, state!, kind, save);
                    retry ||= result.retry;
                }
            }
            await fetchPortraits(server, local, state!, save);
            setStatus(retry ? 'failed' : 'idle');
            onSynced?.();
        } catch {
            if (!stale()) setStatus(paused() ? 'idle' : 'failed');
        }
    }

    const engine: SyncEngine = {
        store,
        async connect(typed) {
            const code = normalizeCode(typed);
            if (!isPlausibleCode(code)) return 'unknown';
            try {
                const player = await (await openRemote(code)).player();
                if (!player) return 'unknown';
                state = newSyncState(code, player.name);
            } catch {
                return 'failed';
            }
            writeSyncState(storage, state);
            store.setState({ player: state.name, status: 'idle' });
            void engine.sync();
            return 'ok';
        },
        disconnect() {
            clearTimeout(timer);
            state = null;
            writeSyncState(storage, null);
            store.setState({ player: null, status: 'idle' });
        },
        async sync() {
            clearTimeout(timer);
            if (!state || paused()) return;
            if (running) {
                again = true;
                return running;
            }
            running = (async () => {
                do {
                    again = false;
                    await round();
                } while (again && !paused());
            })();
            try {
                await running;
            } finally {
                running = null;
            }
        },
        schedule(delayMs) {
            if (!pending()) return;
            clearTimeout(timer);
            timer = setTimeout(() => void engine.sync(), delayMs);
        },
        hasPending: pending,
    };
    return engine;
}

/** The remote, whose answers are dropped once `unwanted`: the code was removed, or a draft was opened meanwhile. */
function guarded(remote: Remote, unwanted: () => boolean): Remote {
    const check = async <T>(answer: Promise<T>): Promise<T> => {
        const value = await answer;
        if (unwanted()) throw new Error('unwanted');
        return value;
    };
    return {
        player: () => check(remote.player()),
        pull: (kind, cursor) => check(remote.pull(kind, cursor)),
        push: (kind, record, base) => check(remote.push(kind, record, base)),
        portrait: id => check(remote.portrait(id)),
        addPortrait: (id, dataUrl) => check(remote.addPortrait(id, dataUrl)),
    };
}
