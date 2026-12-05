import { legacyEvaluate } from '../expr';
import type { ExprContext } from '../expr';
import { IGNORED_ACTIVITY_IDS, REPEATABLE_ACTIVITY_MARKER, createProficiencies, withIncludes } from '../rules';
import { CELL_ROOTS, CellStore, isPlainObject } from './cells';
import type { CellOp, CellRoot } from './cells';
import { collectProps, mergedConditionText } from './collect';
import type { Prop } from './collect';
import { applyLateEffect, conditionHolds } from './effects';
import { evalOrText, own } from './expand';
import { applyForms } from './forms';
import { bakeLocalsForLegacyUi } from './legacyBridge';
import { slotMetadata, withVisibility } from './slots';
import type { Character, Obj, Scope, TreeNode } from './types';
import { DiagnosticSink } from './types';

const CORE_TARGET = /^(attributes|stats|meta|skills|saves)\./;
const CONTENT_TYPES = new Set(['Resource', 'Activity', 'Statblock', 'Trait']);
const SET_LIKE = new Set(['set', 'softSet']);

const isCoreEffect = (p: Prop): boolean => {
    const t = (p.node.target as string) || '';
    return CORE_TARGET.test(t) && !t.includes('[');
};

export function emptyCharacter(): Character {
    return {
        meta: {}, stats: {}, attributes: { proficiencies: createProficiencies() }, skills: {}, saves: {},
        resources: [], features: [], activities: [], statblocks: [], traits: [], forms: {}, transformations: {},
    };
}

interface ComputeOutput { character: Character; ctx: ExprContext }

/** Builds the character from a resolved tree: scalar cells, then collections, late effects, forms. */
export function computeCharacter(tree: TreeNode, diag: DiagnosticSink): ComputeOutput {
    const char = emptyCharacter();
    const store = new CellStore(diag, () => char.activities);
    const ctx = store.ctx;
    store.condition = (conds, scope) => conditionHolds(conds, ctx, scope);

    const props = collectProps(tree);
    const baseProps = props.filter(p => !p.node.form || p.node.type === 'Form');
    const formProps = props.filter(p => p.node.form && p.node.type !== 'Form');

    // ---- Cell contributions, in legacy order: slot metadata, Foundation (Input/Stat), then
    // definitions + set-like effects (tree order), then the remaining effects (tree order).
    for (const [k, v] of Object.entries(slotMetadata(tree))) {
        store.contribute('meta', k, { op: 'set', path: [], value: v, conds: [], scope: {}, kind: 'definition' });
    }
    const noScope: Scope = {};
    const queue: { group: number; idx: number; run: () => void }[] = [];
    baseProps.forEach((p, idx) => {
        const n = p.node;
        const put = (root: CellRoot, key: string, path: string[], value: unknown): void => {
            if (value === undefined) return;
            store.contribute(root, key, { op: 'set', path, value, conds: p.conds, scope: p.variables, nodeId: n.id, kind: 'definition' });
        };
        switch (n.type) {
            case 'Input': {
                const rawKey = (n.id || n.name || '').replace(/^ui\./i, '');
                const key = rawKey.toLowerCase();
                if (!key) break;
                const val = n.value !== undefined && n.value !== null ? n.value : n.default;
                queue.push({ group: 1, idx, run: () => { for (const k of rawKey !== key ? [key, rawKey] : [key]) put('meta', k, [], val === undefined ? null : val); } });
                break;
            }
            case 'Meta':
                queue.push({ group: 1, idx, run: () => put('meta', (n.id || '').replace(/^ui\./i, '').toLowerCase(), [], n.value || n.default) });
                break;
            case 'Stat':
                queue.push({ group: 1, idx, run: () => { put('stats', n.id, ['score'], n.score); put('stats', n.id, ['mod'], n.mod); } });
                break;
            case 'Attribute':
                queue.push({ group: 2, idx, run: () => {
                    let key = evalOrText(n.target, {}, p.variables);
                    if (!key) key = evalOrText(n.id, {}, p.variables);
                    if (typeof key !== 'string') return;
                    const parts = key.split('.');
                    put('attributes', parts[0], parts.slice(1), n.value);
                } });
                break;
            case 'Skill':
            case 'Save': {
                const root: CellRoot = n.type === 'Skill' ? 'skills' : 'saves';
                const fields = n.type === 'Skill' ? ['stat', 'proficiency', 'name', 'bonus', 'adv', 'dis'] : ['stat', 'bonus', 'proficiency', 'adv', 'dis'];
                queue.push({ group: 2, idx, run: () => { for (const f of fields) put(root, n.id, [f], n[f]); } });
                break;
            }
            case 'Effect':
                if (isCoreEffect(p)) queue.push({ group: SET_LIKE.has(n.operation as string) ? 2 : 3, idx, run: () => registerEffect(p) });
                break;
        }
    });
    function registerEffect(p: Prop): void {
        const n = p.node;
        const evaluated = evalOrText(n.target, {}, p.variables, diag, n.id, 'target');
        if (typeof evaluated !== 'string') return;
        const parts = evaluated.split('.');
        if (parts.length < 2 || !(CELL_ROOTS as readonly string[]).includes(parts[0])) {
            diag.add({ severity: 'warning', code: 'bad-target', message: `Effect target "${evaluated}" is not a character path`, nodeId: n.id, field: 'target' });
            return;
        }
        const op = n.operation as string;
        const cellOp: CellOp | null = op === 'set' ? 'set' : op === 'softSet' ? 'softSet' : op === 'add' ? 'add' : op === 'push' ? 'push' : op === 'remove' || op === 'delete' ? 'remove' : null;
        if (!cellOp) return; // `replace` needs a substring (bracket target): never a cell effect.
        store.contribute(parts[0] as CellRoot, parts[1], { op: cellOp, path: parts.slice(2), value: n.value, conds: p.conds, scope: p.variables, nodeId: n.id, kind: 'effect' });
    }
    queue.sort((x, y) => x.group - y.group || x.idx - y.idx);
    for (const q of queue) q.run();
    void noScope;

    // ---- Scalars
    const scalars = store.materializeAll();
    for (const root of CELL_ROOTS) char[root] = scalars[root];
    if (!char.attributes.proficiencies) char.attributes.proficiencies = createProficiencies();
    withIncludes(char.attributes.proficiencies as object);

    // ---- Foundation (Form) + Content
    const forms: { id: string; prop: Prop }[] = [];
    for (const p of baseProps) {
        if (p.node.type === 'Form') {
            const formId = p.node.id || (p.node.form as string);
            if (formId && !forms.some(f => f.id === formId)) forms.push({ id: formId, prop: p });
        }
    }
    for (const f of forms) {
        const scope = f.prop.variables;
        char.transformations[f.id] = {
            id: f.id,
            name: evalOrText(f.prop.node.name || f.id, ctx, scope),
            abbreviation: evalOrText(f.prop.node.abbreviation || f.id.charAt(0).toUpperCase(), ctx, scope),
            saves: {}, skills: {}, attributes: { resistances: [], immunities: [] }, activities: [], extras: [],
        };
    }
    for (const p of baseProps) {
        if (!CONTENT_TYPES.has(p.node.type as string)) continue;
        if (p.conds.length > 0 && !conditionHolds(p.conds, ctx, p.variables)) continue;
        applyContent(char, ctx, p, diag);
    }
    evaluateTagsField(char, ctx);

    // ---- Late effects (set-like first, stable)
    const late = baseProps.filter(p => p.node.type === 'Effect' && !isCoreEffect(p));
    const ordered = [...late.filter(p => SET_LIKE.has(p.node.operation as string)), ...late.filter(p => !SET_LIKE.has(p.node.operation as string))];
    for (const p of ordered) {
        if (p.conds.length > 0 && !conditionHolds(p.conds, ctx, p.variables)) continue;
        applyLateEffect(char, ctx, { id: p.node.id, target: p.node.target as string, operation: p.node.operation as string, value: p.node.value, scope: p.variables }, diag);
    }

    // ---- Final evaluation of every remaining template
    evaluateObject(char, ctx, {}, diag);

    // ---- Forms
    applyForms(char, ctx, formProps, diag);

    return { character: char, ctx };
}

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

function applyContent(char: Character, ctx: ExprContext, p: Prop, diag: DiagnosticSink): void {
    const n = p.node;
    const scope = p.variables;
    const mergedCondition = p.ignoreCondition ? null : p.conds.length ? mergedConditionText(p.conds) : undefined;
    // Legacy clones the node after the Attributes-stage visibility sync, so cloned children carry `visible`.
    const children = (n.type === 'Activity' || n.type === 'Statblock') && n.children.length > 0 ? n.children.map(c => withVisibility(c, ctx)) : n.children;
    const item = (): Obj => ({
        ...(n as Obj),
        children,
        priority: p.priority,
        variables: scope,
        ignoreCondition: p.ignoreCondition,
        condition: mergedCondition,
        sourceAncestry: p.ancestry,
    });

    switch (n.type) {
        case 'Resource': {
            const qty = evalOrText(n.quantity, ctx, scope, diag, n.id, 'quantity');
            const sr = n.sr !== undefined ? evalOrText(n.sr, ctx, scope, diag, n.id, 'sr') : undefined;
            const existing = char.resources.find(r => r.name === n.name);
            if (existing) {
                if (n.icon && !existing.icon) existing.icon = n.icon;
                if (n.color && !existing.color) existing.color = n.color;
                if (n.restore && !existing.restore) existing.restore = n.restore;
                if (sr !== undefined && existing.sr === undefined) existing.sr = sr;
            } else {
                char.resources.push({ id: n.id, name: n.name, quantity: qty, icon: n.icon, color: n.color, restore: own(n.restore), sr });
            }
            if (sr && sr !== 0 && sr !== '0') {
                const one = sr === 1 || sr === '1';
                applyLateEffect(char, ctx, {
                    target: 'activities[shortRest].extra', operation: 'push', scope: {},
                    value: { name: n.name, description: `Restore ${!one ? String(sr) : 'a'} ${n.name} charge${!one ? 's' : ''}.` },
                }, diag);
            }
            break;
        }
        case 'Activity': {
            const id = bakeLocalsForLegacyUi(n.id, scope, ctx);
            if (IGNORED_ACTIVITY_IDS.has(id)) break;
            if (char.activities.some(a => a.id === id) && !id.includes(REPEATABLE_ACTIVITY_MARKER)) break;
            const clone = structuredClone(item());
            const extra = own(Array.isArray(n.extra) ? n.extra : n.extra ? [n.extra] : []);
            char.activities.push({
                ...clone,
                id,
                name: n.name,
                time: clone.time || 'free action',
                range: clone.range || 'self',
                duration: clone.duration || 'instantaneous',
                resource: clone.resource || '',
                tags: bakeLocalsForLegacyUi(n.tags, scope, ctx),
                type: bakeLocalsForLegacyUi(n.subtype, scope, ctx),
                description: own(n.description),
                extra,
                variables: { ...scope, ...((n.variables as Obj) || {}) },
                sourceAncestry: p.ancestry,
            });
            break;
        }
        case 'Statblock': {
            const clone = structuredClone(item());
            char.statblocks.push({
                ...clone,
                id: bakeLocalsForLegacyUi(n.id, scope, ctx),
                name: evalOrText(n.name, ctx, scope),
                tags: bakeLocalsForLegacyUi(n.tags, scope, ctx),
                variables: { ...scope, ...((n.variables as Obj) || {}) },
            });
            break;
        }
        case 'Trait': {
            // Legacy evaluates traits against the node's own `variables` (merged scope is not used here).
            const traitScope = (n.variables as Scope) || {};
            const name = evalOrText(n.name, ctx, traitScope);
            const description = own(evalOrText(n.description, ctx, traitScope));
            const traitId = n.id || name;
            if (!char.traits.some(t => t.id === traitId)) char.traits.push({ id: traitId, name, description });
            break;
        }
    }
}

// ---------------------------------------------------------------------------
// Evaluation passes over the character
// ---------------------------------------------------------------------------

/** Legacy `evaluateSpecificField(char, 'tags')`: resolves every `tags` field after the Content stage. */
function evaluateTagsField(obj: unknown, ctx: ExprContext, scope: Scope = {}): void {
    if (typeof obj !== 'object' || obj === null) return;
    const o = obj as Obj;
    const current = o.variables && typeof o.variables === 'object' ? { ...scope, ...(o.variables as Obj) } : scope;
    for (const key in o) {
        if (key === 'tags') {
            const v = o[key];
            if (typeof v === 'string') {
                const r = evalOrText(v, ctx, current);
                if (r !== v) o[key] = r;
            } else if (Array.isArray(v)) {
                o[key] = v.map(item => (typeof item === 'string' ? evalOrText(item, ctx, current) : item));
            }
        } else if (typeof o[key] === 'object') evaluateTagsField(o[key], ctx, current);
    }
}

const SKIP_KEYS = new Set(['id', 'type', 'subtype', 'variables', 'mechanic']);

/** Legacy `evaluateObject`: evaluates every template string left in the character, to a fixed point (max 5 passes). */
export function evaluateObject(obj: Obj, ctx: ExprContext, scope: Scope, diag: DiagnosticSink): void {
    for (let pass = 0; pass < 5; pass++) if (!evalRecursive(obj, ctx, scope, diag)) break;
}

function evalRecursive(obj: unknown, ctx: ExprContext, scope: Scope, diag: DiagnosticSink): boolean {
    if (typeof obj !== 'object' || obj === null) return false;
    const o = obj as Obj;
    let modified = false;
    const current = o.variables && typeof o.variables === 'object' ? { ...scope, ...(o.variables as Obj) } : scope;
    for (const key in o) {
        if (SKIP_KEYS.has(key)) continue;
        const val = o[key];
        if (typeof val === 'string') {
            if (!val.includes('$') && !val.includes('local.')) continue;
            const r = legacyEvaluate(val, ctx, current);
            let result: unknown;
            if (r.ok) result = r.value;
            else {
                diag.add({ severity: 'warning', code: 'unresolved', message: `Cannot resolve "${val.length > 120 ? val.slice(0, 120) + '...' : val}"`, field: key });
                result = evalOrText(val, ctx, current);
            }
            if (result !== val) { o[key] = result; modified = true; }
        } else if (typeof val === 'object') {
            if (evalRecursive(val, ctx, current, diag)) modified = true;
        }
    }
    return modified;
}

export { isPlainObject };
