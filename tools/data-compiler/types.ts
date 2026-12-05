import type { Document, LineCounter } from 'yaml';

export type Severity = 'error' | 'warning';

export interface Diagnostic {
    severity: Severity;
    /** Stable machine-readable code, e.g. `unknown-type`. */
    code: string;
    /** Path relative to the repository root, posix separators. */
    file: string;
    /** 1-based line in `file`, 0 when unknown. */
    line: number;
    /** Id of the nearest enclosing node, '' when unknown. */
    nodeId: string;
    message: string;
}

export type DbNode = Record<string, unknown> & { id: string };

export interface LoadedFile {
    /** Absolute path. */
    abs: string;
    /** Relative to root, posix separators. */
    file: string;
    content: string;
    doc: Document.Parsed;
    lineCounter: LineCounter;
    /** The emitted top-level node (id fallback applied), undefined when the file yields none. */
    node: DbNode | undefined;
    parsedOk: boolean;
}

/** Parsed form of an Activity `resource:` value. */
export type ParsedResource =
    | { kind: 'resource'; id: string; cost: number }
    | { kind: 'spellSlot'; level: number }
    | { kind: 'limited' }
    | { kind: 'none' };

export interface ActivityResourceEntry {
    file: string;
    line: number;
    nodeId: string;
    /** The raw YAML value. */
    raw: unknown;
    /** Alternatives (an array `resource:` lists alternatives); null when any form is unknown. */
    parsed: ParsedResource[] | null;
}

export interface CompileResult {
    /** Exactly the array the legacy engine consumes (identical to the old `public/db.json`). */
    db: DbNode[];
    diagnostics: Diagnostic[];
    files: LoadedFile[];
    /** Extra output for later phases: every Activity with its parsed `resource:`. */
    activityResources: ActivityResourceEntry[];
}

export const KNOWN_TYPES = [
    'Folder', 'Reference', 'Slot', 'Input', 'Stat', 'Attribute', 'Skill', 'Save', 'Resource',
    'Activity', 'Effect', 'Statblock', 'Trait', 'Form', 'Meta', 'Extra',
] as const;

export const EFFECT_OPERATIONS = ['set', 'softSet', 'add', 'push', 'replace', 'remove', 'delete'] as const;
