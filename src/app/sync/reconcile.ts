import type { CharacterId, CharacterRepository, CharacterSummary } from '../characterRepository';
import { normalizeSummary } from '../characterRepository';
import type { PlayState, PlayStateStore, StoredPlayState } from '../playStates';
import { isUploadedPortrait, portraitId } from '../portraits';
import type { PortraitStore } from '../portraits';
import type { Remote, RemoteRecord, SyncKind } from './remote';
import type { SyncState } from './syncState';

export interface LocalData {
    characters: CharacterRepository;
    plays: PlayStateStore;
    portraits: Pick<PortraitStore, 'get' | 'put'>;
    /** Called for each character another device deleted, once it is gone from here. */
    onRemoved?: (character: CharacterSummary) => void;
}

const sameRecipe = (a: CharacterSummary, b: CharacterSummary): boolean => JSON.stringify(a.recipe) === JSON.stringify(b.recipe);

function parseCharacter(record: RemoteRecord): CharacterSummary | null {
    if (record.data === null) return null;
    try {
        const summary = normalizeSummary(JSON.parse(record.data));
        return summary && String(summary.id) === record.id ? { ...summary, timestamp: record.updatedAt } : null;
    } catch {
        return null;
    }
}

function parsePlay(record: RemoteRecord): PlayState | null {
    try {
        const raw = JSON.parse(record.data ?? 'null') as Partial<PlayState> | null;
        return raw && { currentHp: String(raw.currentHp ?? ''), tempHp: String(raw.tempHp ?? ''), usedResources: { ...raw.usedResources } };
    } catch {
        return null;
    }
}

/** The version of a character on this device: when it was saved or deleted; undefined when it was never here. */
const localVersion = ({ characters }: LocalData, id: string): string | undefined =>
    characters.list().find(c => String(c.id) === id)?.timestamp ?? characters.deletions()[id];

/** The losing version of a conflict, as a character of its own: "Tibbet (2)". */
function asCopy(character: CharacterSummary, now: string, id: CharacterId): CharacterSummary {
    const name = `${character.name} (2)`;
    const inputs = character.recipe.inputs.map(i => (i.path.at(-1)?.id === 'name' ? { ...i, value: name } : i));
    return { ...character, id, name, recipe: { ...character.recipe, inputs }, timestamp: now };
}

/** Takes in one character changed elsewhere. When both sides changed it since they last agreed, no edit is lost. */
function receiveCharacter(local: LocalData, record: RemoteRecord, base: string | undefined, now: Date): void {
    const { characters, plays } = local;
    const mine = characters.list().find(c => String(c.id) === record.id);
    const version = localVersion(local, record.id);
    if (version === record.updatedAt) return;
    const changedHere = version !== undefined && version !== base;
    const theirs = parseCharacter(record);

    if (!theirs) {
        // Deleted there: an edit made here meanwhile wins over the deletion.
        if (record.data !== null || !mine || changedHere) return;
        characters.remove(mine.id, record.updatedAt);
        plays.remove(mine.id);
        local.onRemoved?.(mine);
        return;
    }
    const lastPlayed = [mine?.lastPlayed, theirs.lastPlayed].filter(v => v !== undefined).sort().at(-1);
    const incoming = { ...theirs, ...(lastPlayed ? { lastPlayed } : {}) };
    if (!mine || !changedHere || sameRecipe(mine, theirs)) {
        characters.upsert(incoming);
        return;
    }
    const [newer, older] = mine.timestamp > theirs.timestamp ? [mine, theirs] : [incoming, mine];
    let copyId = now.getTime();
    while (characters.get(copyId)) copyId++;
    characters.upsert(asCopy(older, now.toISOString(), copyId));
    plays.copy(mine.id, copyId);
    if (newer !== mine) characters.upsert(newer);
}

function receivePlay({ characters, plays }: LocalData, record: RemoteRecord, base: string | undefined): void {
    const theirs = parsePlay(record);
    if (!theirs || characters.deletions()[record.id]) return;
    const mine = (plays.get(record.id) as Partial<StoredPlayState>).updatedAt;
    const changedHere = mine !== undefined && mine !== base;
    if (mine === record.updatedAt || (changedHere && mine > record.updatedAt)) return;
    plays.update(record.id, () => theirs, record.updatedAt);
}

type Bases = SyncState['bases'][SyncKind];

/** The records this device has to send: those whose version is not the one last agreed on. */
export function pendingRecords(local: LocalData, kind: SyncKind, bases: Bases): RemoteRecord[] {
    const { characters, plays } = local;
    if (kind === 'play') {
        return characters.list().flatMap((c): RemoteRecord[] => {
            const { updatedAt, ...state } = plays.get(c.id) as Partial<StoredPlayState>;
            const id = String(c.id);
            return updatedAt === undefined || updatedAt === bases[id] ? [] : [{ id, updatedAt, data: JSON.stringify(state) }];
        });
    }
    const saved = characters.list().map((c): RemoteRecord => ({ id: String(c.id), updatedAt: c.timestamp, data: JSON.stringify(c) }));
    // A character that was deleted before it was ever synced is nobody else's business.
    const deleted = Object.entries(characters.deletions()).filter(([id]) => bases[id] !== undefined)
        .map(([id, updatedAt]): RemoteRecord => ({ id, updatedAt, data: null }));
    return [...saved, ...deleted].filter(r => r.updatedAt !== bases[r.id]);
}

/** The references of the uploaded portraits that characters use, each once. */
const usedPortraits = ({ characters }: LocalData): string[] => [...new Set(characters.list().map(c => c.image).filter(isUploadedPortrait))];

const portraitsToSend = (local: LocalData, { portraits }: SyncState): string[] =>
    usedPortraits(local).filter(ref => !portraits.includes(portraitId(ref)) && local.portraits.get(ref) !== null);

/** Sends the portraits the server lacks. Runs before the characters that use them are sent. */
export async function sendPortraits(remote: Remote, local: LocalData, state: SyncState, save: (s: SyncState) => void): Promise<SyncState> {
    let next = state;
    for (const ref of portraitsToSend(local, state)) {
        const picture = local.portraits.get(ref);
        if (picture === null) continue;
        await remote.addPortrait(portraitId(ref), picture);
        next = { ...next, portraits: [...next.portraits, portraitId(ref)] };
        save(next);
    }
    return next;
}

/** Fetches the portraits this device lacks. One that doesn't fit or that the server lacks stays missing. */
export async function fetchPortraits(remote: Remote, local: LocalData, state: SyncState, save: (s: SyncState) => void): Promise<SyncState> {
    let next = state;
    for (const ref of usedPortraits(local).filter(r => local.portraits.get(r) === null)) {
        const picture = await remote.portrait(portraitId(ref));
        if (picture === null || !local.portraits.put(ref, picture) || next.portraits.includes(portraitId(ref))) continue;
        next = { ...next, portraits: [...next.portraits, portraitId(ref)] };
        save(next);
    }
    return next;
}

export const hasPending = (local: LocalData, state: SyncState): boolean =>
    pendingRecords(local, 'characters', state.bases.characters).length > 0 || pendingRecords(local, 'play', state.bases.play).length > 0
    || portraitsToSend(local, state).length > 0;

/**
 * One round for one kind of record: takes in what changed elsewhere, then sends what changed here. Resolves to the new
 * state, and `retry` when another device wrote in between (the next round takes its change in first).
 */
export async function syncKind(remote: Remote, local: LocalData, state: SyncState, kind: SyncKind, save: (s: SyncState) => void, now = () => new Date()): Promise<{ state: SyncState; retry: boolean }> {
    const { records, cursor } = await remote.pull(kind, state.cursors[kind]);
    const bases: Record<string, string> = { ...state.bases[kind] };
    for (const record of records) {
        // The version last agreed on, such as this device's own write coming back: nothing new.
        if (record.updatedAt === bases[record.id]) continue;
        if (kind === 'characters') receiveCharacter(local, record, bases[record.id], now());
        else receivePlay(local, record, bases[record.id]);
        bases[record.id] = record.updatedAt;
    }
    let next: SyncState = { ...state, cursors: { ...state.cursors, [kind]: cursor }, bases: { ...state.bases, [kind]: { ...bases } } };
    save(next);

    let retry = false;
    for (const record of pendingRecords(local, kind, bases)) {
        if (!(await remote.push(kind, record, bases[record.id]))) {
            retry = true;
            continue;
        }
        bases[record.id] = record.updatedAt;
        next = { ...next, bases: { ...next.bases, [kind]: { ...bases } } };
        save(next);
    }
    return { state: next, retry };
}
