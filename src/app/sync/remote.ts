/** The two kinds of synced records. */
export type SyncKind = 'characters' | 'play';
export const SYNC_KINDS: readonly SyncKind[] = ['characters', 'play'];

/** A position in the server's own order of changes. Opaque: only passed back to `pull`. */
export type Cursor = string;

export interface RemoteRecord {
    id: string;
    /** When the player made the change, by the device's clock. Identifies the version. */
    updatedAt: string;
    /** The record as JSON text; null on the marker of a deleted character. */
    data: string | null;
}

/** The records of one player on the server. Every call rejects when the server can't be reached. */
export interface Remote {
    /** The player behind the code; null when the code is unknown. */
    player(): Promise<{ name: string } | null>;
    /** The records changed since `cursor`, oldest first, and the cursor to continue from. */
    pull(kind: SyncKind, cursor: Cursor | null): Promise<{ records: RemoteRecord[]; cursor: Cursor | null }>;
    /** Writes a record if the server still has the version `base` (undefined: none); false when another device was faster. */
    push(kind: SyncKind, record: RemoteRecord, base: string | undefined): Promise<boolean>;
    /** An uploaded portrait as a data URL; null when the server does not have it. Portraits never change. */
    portrait(id: string): Promise<string | null>;
    addPortrait(id: string, dataUrl: string): Promise<void>;
}
