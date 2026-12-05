/** Names an expression body can reference as free variables. */
export type RootName = 'stats' | 'attributes' | 'meta' | 'skills' | 'saves' | 'activities' | 'local' | 'mechanic';

export type Scope = Record<string, unknown>;

/** Character-derived values an expression can read. Missing roots behave as legacy (`{}` / `[]`). */
export interface ExprContext {
    stats?: Record<string, unknown> | null;
    attributes?: Record<string, unknown> | null;
    meta?: Record<string, unknown> | null;
    skills?: Record<string, unknown> | null;
    saves?: Record<string, unknown> | null;
    activities?: readonly unknown[] | null;
}

/** A parsed piece of a template. */
export type Segment = LiteralSegment | ExprSegment;
export interface LiteralSegment { kind: 'literal'; text: string }
export interface ExprSegment {
    kind: 'expr';
    /** Full `$(...)` source text including delimiters. */
    source: string;
    /** Body between the delimiters, nested `$(...)` included verbatim. */
    body: string;
    /** Body split into literal text and nested expressions (innermost-first evaluation). */
    parts: readonly Segment[];
}

export interface Template {
    readonly source: string;
    readonly segments: readonly Segment[];
    /** True when a `$(` had no matching `)` (legacy leaves such text unresolved). */
    readonly malformed: boolean;
}

export type FailureReason = 'undefined' | 'nan' | 'throw' | 'syntax' | 'unresolved';

export interface EvalOrigin { nodeId?: string; field?: string }

export interface EvalFailure {
    ok: false;
    /**
     * undefined: body returned undefined; nan: returned NaN; throw: threw at runtime;
     * syntax: body did not compile or the template is unbalanced;
     * unresolved: body returned a string that still contains `$(` (legacy: "wait for next pass").
     */
    reason: FailureReason;
    error?: unknown;
    /** The offending expression body (or the template source for unbalanced templates). */
    source: string;
    origin?: EvalOrigin;
}
export interface EvalSuccess { ok: true; value: unknown }
export type EvalResult = EvalSuccess | EvalFailure;
