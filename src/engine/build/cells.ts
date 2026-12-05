import { bakeLocals, legacyEvaluate } from '../expr';
import type { ExprContext } from '../expr';
import { createProficiencies, withIncludes } from '../rules';
import type { Obj, Scope } from './types';
import { DiagnosticSink } from './types';

// ---------------------------------------------------------------------------
// Lazy leaf values
// ---------------------------------------------------------------------------

/** Environment lazy values evaluate in. */
export interface LazyEnv {
    ctx: ExprContext;
    diag: DiagnosticSink;
    /** Text of the dependency chain currently being evaluated (for cycle reports). */
    stack: string[];
}

/** A leaf value that is computed on first read and memoized. A read during its own computation is a cycle. */
export abstract class Lazy {
    private state: 0 | 1 | 2 = 0;
    private memo: unknown;
    abstract readonly label: string;
    protected abstract compute(env: LazyEnv): unknown;
    force(env: LazyEnv): unknown {
        if (this.state === 2) return this.memo;
        if (this.state === 1) {
            env.diag.add({ severity: 'error', code: 'cycle', message: `Dependency cycle: ${[...env.stack, this.label].join(' -> ')}`, path: this.label });
            return undefined;
        }
        this.state = 1;
        env.stack.push(this.label);
        try {
            this.memo = this.compute(env);
        } finally {
            env.stack.pop();
            this.state = 2;
        }
        return this.memo;
    }
}

/** `$(...)` template with the `local` scope it was authored in. Failures yield `undefined` when read by expressions. */
export class TemplateLazy extends Lazy {
    /** Set when the template could not be resolved (final materialization emits its source text). */
    failed = false;
    constructor(readonly template: string, readonly scope: Scope, readonly origin: { nodeId?: string; field?: string } = {}) { super(); }
    get label(): string { return this.origin.nodeId ? `${this.origin.nodeId}:${this.template}` : this.template; }
    protected compute(env: LazyEnv): unknown {
        const r = legacyEvaluate(this.template, env.ctx, this.scope, this.origin);
        if (r.ok) return r.value;
        this.failed = true;
        if (r.reason !== 'undefined' && r.reason !== 'nan') {
            env.diag.add({ severity: 'warning', code: `eval-${r.reason}`, message: `Cannot evaluate "${r.source}"`, nodeId: this.origin.nodeId, field: this.origin.field });
        } else {
            env.diag.add({ severity: 'warning', code: 'unresolved', message: `"${r.source}" evaluated to ${r.reason}`, nodeId: this.origin.nodeId, field: this.origin.field });
        }
        return undefined;
    }
    /** Text legacy leaves in the output when the template stays unresolved. */
    sourceText(ctx: ExprContext): string { return bakeLocals(this.template, this.scope, ctx); }
}

class FnLazy extends Lazy {
    constructor(readonly label: string, private readonly fn: (env: LazyEnv) => unknown) { super(); }
    protected compute(env: LazyEnv): unknown { return this.fn(env); }
}

const isLazy = (v: unknown): v is Lazy => v instanceof Lazy;
export const isPlainObject = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Lazy);

/** Copies a value, turning template strings into lazy leaves bound to `scope`. */
export function thunkify(raw: unknown, scope: Scope, origin?: { nodeId?: string; field?: string }): unknown {
    if (typeof raw === 'string') return raw.includes('$') || raw.includes('local.') ? new TemplateLazy(raw, scope, origin) : raw;
    if (Array.isArray(raw)) return raw.map(v => thunkify(v, scope, origin));
    if (raw && typeof raw === 'object' && !(raw instanceof Lazy)) {
        const out: Obj = {};
        for (const k of Object.keys(raw)) out[k] = thunkify((raw as Obj)[k], scope, origin);
        return out;
    }
    return raw;
}

// ---------------------------------------------------------------------------
// Draft structures (what a cell is while contributions are applied)
// ---------------------------------------------------------------------------

type Parent = { parent: Obj; key: string };

/** Legacy `resolvePaths` for plain dotted paths over a draft: arrays fan out, missing containers are created. */
function resolveDraft(box: Obj, parts: string[], createMissing: boolean): Parent[] {
    let nodes: unknown[] = [box];
    for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        const next: unknown[] = [];
        const pushFrom = (o: unknown): void => {
            if (!isPlainObject(o) || o[part] === undefined) return;
            const v = o[part];
            if (Array.isArray(v)) next.push(...v);
            else next.push(v);
        };
        for (const node of nodes) {
            if (Array.isArray(node)) node.forEach(pushFrom);
            else pushFrom(node);
        }
        if (next.length === 0 && createMissing) {
            for (const node of nodes) {
                if (isPlainObject(node)) {
                    const created: Obj = {};
                    node[part] = created;
                    next.push(created);
                }
            }
        }
        nodes = next;
        if (nodes.length === 0) return [];
    }
    const key = parts[parts.length - 1];
    const out: Parent[] = [];
    for (const node of nodes) {
        if (Array.isArray(node)) {
            for (const item of node) if (isPlainObject(item)) out.push({ parent: item, key });
        } else if (isPlainObject(node)) out.push({ parent: node, key });
    }
    return out;
}

export type CellOp = 'set' | 'softSet' | 'add' | 'push' | 'remove';

export interface Contribution {
    op: CellOp;
    /** Path below the cell key (may be empty = the cell itself). */
    path: string[];
    value?: unknown;
    conds: string[];
    scope: Scope;
    nodeId?: string;
    /** Marks definitions (Input/Stat/Attribute/Skill/Save) vs effects; informational. */
    kind: 'definition' | 'effect';
}

const feetRe = /^(\d+)\s+feet$/i;

/** Applies one contribution to a cell box (`{ [cellKey]: draft }`). Mirrors legacy `setFieldWithPriority`/`applyEffect`. */
export function applyContribution(box: Obj, cellKey: string, c: Contribution): void {
    const parts = [cellKey, ...c.path];
    const origin = { nodeId: c.nodeId };
    switch (c.op) {
        case 'set': {
            const value = thunkify(c.value, c.scope, origin);
            for (const { parent, key } of resolveDraft(box, parts, true)) {
                const old = parent[key];
                if (isPlainObject(value) && isPlainObject(old)) {
                    // Smart merge: keys of the new object overwrite, others survive.
                    for (const k of Object.keys(value)) old[k] = value[k];
                } else if (value === null || value === undefined) {
                    delete parent[key];
                } else {
                    parent[key] = value;
                }
            }
            break;
        }
        case 'remove':
            for (const { parent, key } of resolveDraft(box, parts, true)) delete parent[key];
            break;
        case 'softSet': {
            const value = thunkify(c.value, c.scope, origin);
            for (const { parent, key } of resolveDraft(box, parts, true)) {
                if (parent[key] === null || parent[key] === undefined) parent[key] = value;
            }
            break;
        }
        case 'add': {
            const raw = c.value;
            const dyn = typeof raw === 'string' && raw.includes('$');
            for (const { parent, key } of resolveDraft(box, parts, true)) {
                const val: unknown = dyn ? new TemplateLazy(raw as string, c.scope, origin) : raw;
                const cur = parent[key];
                const read = (env: LazyEnv): unknown => (isLazy(val) ? val.force(env) : val);
                if (isLazy(cur)) {
                    parent[key] = new FnLazy(`${cur.label} + ${c.nodeId ?? ''}`, env => (cur.force(env) as number) + (read(env) as number));
                } else if (typeof cur === 'string') {
                    parent[key] = new FnLazy(`${c.nodeId ?? ''}:add`, env => {
                        const addVal = Number(read(env) || 0);
                        const m = cur.match(feetRe);
                        return m ? `${Number(m[1]) + addVal} feet` : addVal;
                    });
                } else if (dyn) {
                    const curVal = cur !== undefined && cur !== null ? cur : 0;
                    parent[key] = curVal ? new FnLazy(`${c.nodeId ?? ''}:add`, env => (curVal as number) + (read(env) as number)) : val;
                } else {
                    parent[key] = Number(cur || 0) + Number(raw || 0);
                }
            }
            break;
        }
        case 'push': {
            const items = Array.isArray(c.value) ? c.value : [c.value];
            for (const { parent, key } of resolveDraft(box, parts, true)) {
                let existing: unknown[];
                const cur = parent[key];
                if (Array.isArray(cur)) existing = cur;
                else if (cur !== null && cur !== undefined) existing = parent[key] = [cur];
                else existing = parent[key] = [];
                const norm = (item: unknown): string => {
                    if (item instanceof TemplateLazy) return item.template.trim().toLowerCase();
                    if (typeof item === 'object' && item !== null && !isLazy(item)) {
                        const o = item as Obj;
                        if (o.name || o.description) return `**${o.name || ''}.** ${o.description || ''}`.trim().toLowerCase();
                        return JSON.stringify(item).toLowerCase();
                    }
                    return String(item).trim().toLowerCase();
                };
                for (const raw of items) {
                    const item = thunkify(raw, c.scope, origin);
                    const n = norm(typeof raw === 'string' || typeof raw !== 'object' || raw === null ? item : raw);
                    if (!existing.some(e => norm(e) === n)) existing.push(item);
                }
            }
            break;
        }
    }
}

// ---------------------------------------------------------------------------
// Views: lazily evaluated read access to a draft
// ---------------------------------------------------------------------------

/** Read view of a draft: leaf templates evaluate (and memoize) on first read; objects expose lazy getters. */
export function makeView(draft: unknown, env: LazyEnv): unknown {
    if (isLazy(draft)) return draft.force(env);
    if (Array.isArray(draft)) return draft.map(v => makeView(v, env));
    if (draft && typeof draft === 'object') {
        const src = draft as Obj;
        const view: Obj = {};
        for (const k of Object.keys(src)) {
            const v = src[k];
            if (v === null || typeof v !== 'object' && !(v instanceof Lazy)) {
                view[k] = v;
                continue;
            }
            let done = false;
            let memo: unknown;
            Object.defineProperty(view, k, {
                enumerable: true,
                configurable: true,
                get() {
                    if (!done) { memo = makeView(v, env); done = true; }
                    return memo;
                },
            });
        }
        const inc = Object.getOwnPropertyDescriptor(src, 'includes');
        if (inc && !inc.enumerable) Object.defineProperty(view, 'includes', inc);
        return view;
    }
    return draft;
}

/** Fully evaluated plain copy of a draft. Unresolved templates become their source text. */
export function materialize(draft: unknown, env: LazyEnv): unknown {
    if (draft instanceof TemplateLazy) {
        const v = draft.force(env);
        return draft.failed ? draft.sourceText(env.ctx) : v;
    }
    if (isLazy(draft)) return draft.force(env);
    if (Array.isArray(draft)) return draft.map(v => materialize(v, env));
    if (draft && typeof draft === 'object') {
        const out: Obj = {};
        for (const k of Object.keys(draft)) out[k] = materialize((draft as Obj)[k], env);
        return out;
    }
    return draft;
}

// ---------------------------------------------------------------------------
// The cell store
// ---------------------------------------------------------------------------

export const CELL_ROOTS = ['stats', 'attributes', 'meta', 'skills', 'saves'] as const;
export type CellRoot = (typeof CELL_ROOTS)[number];

export interface Cell {
    root: CellRoot;
    key: string;
    contributions: Contribution[];
    state: 0 | 1 | 2;
    box: Obj;
    view?: unknown;
}

export type ConditionCheck = (conds: string[], scope: Scope, nodeId: string | undefined, cellId: string) => boolean;

export class CellStore {
    readonly roots: Record<CellRoot, Map<string, Cell>> = {
        stats: new Map(), attributes: new Map(), meta: new Map(), skills: new Map(), saves: new Map(),
    };
    readonly env: LazyEnv;
    /** Evaluates contribution conditions against the live context (set by the builder). */
    condition: ConditionCheck = () => true;
    readonly ctx: ExprContext;

    constructor(diag: DiagnosticSink, getActivities: () => readonly unknown[]) {
        const store = this;
        const rootProxy = (root: CellRoot): Obj =>
            new Proxy({} as Obj, {
                get(_t, prop) {
                    if (typeof prop !== 'string') return undefined;
                    return store.read(root, prop);
                },
                has: (_t, prop) => typeof prop === 'string' && store.roots[root].has(prop),
                ownKeys: () => [...store.roots[root].keys()],
                getOwnPropertyDescriptor(_t, prop) {
                    if (typeof prop !== 'string' || !store.roots[root].has(prop)) return undefined;
                    return { enumerable: true, configurable: true, writable: true, value: store.read(root, prop) };
                },
            });
        this.ctx = {
            stats: rootProxy('stats'), attributes: rootProxy('attributes'), meta: rootProxy('meta'),
            skills: rootProxy('skills'), saves: rootProxy('saves'),
            get activities() { return getActivities(); },
        };
        this.env = { ctx: this.ctx, diag, stack: [] };
        // attributes.proficiencies always exists (legacy createEmptyCharacter).
        this.contribute('attributes', 'proficiencies', { op: 'set', path: [], value: undefined, conds: [], scope: {}, kind: 'definition' }, true);
    }

    cell(root: CellRoot, key: string): Cell {
        let c = this.roots[root].get(key);
        if (!c) {
            c = { root, key, contributions: [], state: 0, box: {} };
            this.roots[root].set(key, c);
        }
        return c;
    }

    contribute(root: CellRoot, key: string, c: Contribution, seedProficiencies = false): void {
        const cell = this.cell(root, key);
        if (seedProficiencies) { cell.box[key] = createProficiencies(); return; }
        cell.contributions.push(c);
    }

    private build(cell: Cell): void {
        cell.state = 1;
        const id = `${cell.root}.${cell.key}`;
        this.env.stack.push(id);
        try {
            for (const c of cell.contributions) {
                if (c.conds.length > 0 && !this.condition(c.conds, c.scope, c.nodeId, id)) continue;
                applyContribution(cell.box, cell.key, c);
            }
        } finally {
            this.env.stack.pop();
            cell.state = 2;
        }
    }

    /** Value of a cell as seen by expressions. */
    read(root: CellRoot, key: string): unknown {
        const cell = this.roots[root].get(key);
        if (!cell) return undefined;
        if (cell.state === 1) {
            // A contribution's own condition may read the cell it contributes to: it sees the draft so far
            // (e.g. "set proficiency to 0.5 when proficiency < 0.5"). Any other read of a cell under construction is a cycle.
            if (this.env.stack[this.env.stack.length - 1] === `${root}.${key}`) return makeView(cell.box[key], this.env);
            this.env.diag.add({ severity: 'error', code: 'cycle', message: `Dependency cycle: ${[...this.env.stack, `${root}.${key}`].join(' -> ')}`, path: `${root}.${key}` });
            return undefined;
        }
        if (cell.state === 0) this.build(cell);
        if (cell.view === undefined && cell.box[key] !== undefined) cell.view = makeView(cell.box[key], this.env);
        return cell.view;
    }

    /** Plain materialized value of every cell: `{ stats, attributes, ... }`. */
    materializeAll(): Record<CellRoot, Obj> {
        const out = {} as Record<CellRoot, Obj>;
        for (const root of CELL_ROOTS) {
            const o: Obj = {};
            for (const [key, cell] of this.roots[root]) {
                if (cell.state === 0) this.build(cell);
                const v = cell.box[key];
                if (v !== undefined) o[key] = materialize(v, this.env);
            }
            out[root] = o;
        }
        if (out.attributes.proficiencies && typeof out.attributes.proficiencies === 'object') withIncludes(out.attributes.proficiencies as object);
        return out;
    }
}
