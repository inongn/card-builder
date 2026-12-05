import { legacyEvaluate } from '../expr';
import { bakeLocalsForLegacyUi } from './legacyBridge';
import type { ExprContext } from '../expr';
import { parseTarget, resolveTarget } from '../selector';
import { evalOrText } from './expand';
import { isPlainObject } from './cells';
import type { Obj, Scope } from './types';
import { DiagnosticSink } from './types';

export interface LateEffect {
    id?: string;
    target: string;
    operation: string;
    value: unknown;
    scope: Scope;
}

/** Splits `path["substring"]` before evaluation (legacy order: the substring stays verbatim). */
export function splitSubstring(target: string): { path: string; substring: string | null } {
    const m = target.match(/^([\s\S]+)\["([^"]+)"\]$/);
    return m ? { path: m[1], substring: m[2] } : { path: target, substring: null };
}

const mechanicItems = (v: unknown): unknown[] => (Array.isArray(v) ? v : [v]);

function normExtra(item: unknown): string {
    if (typeof item === 'object' && item !== null) {
        const o = item as Obj;
        if (o.name || o.description) return `**${o.name || ''}.** ${o.description || ''}`.trim().toLowerCase();
        return JSON.stringify(item).toLowerCase();
    }
    return String(item).trim().toLowerCase();
}

/**
 * Applies an effect to the materialized character (collection-targeted and bracket-query effects).
 * Port of legacy `applyEffect` + `setFieldWithPriority` (priorities are dead data and dropped).
 */
export function applyLateEffect(char: Obj, ctx: ExprContext, eff: LateEffect, diag: DiagnosticSink): void {
    const { operation, value, scope } = eff;
    const { path, substring } = typeof eff.target === 'string' ? splitSubstring(eff.target) : { path: eff.target, substring: null };
    const target = evalOrText(path, ctx, scope, diag, eff.id, 'target');
    if (typeof target !== 'string') return;
    const dynamicValue = bakeLocalsForLegacyUi(value, scope, ctx);
    const evaluate = (e: string, s: Scope): unknown => evalOrText(e, ctx, s);
    const resolve = (): { parent: Obj; key: string }[] =>
        resolveTarget(parseTarget(target), char, { createMissing: true, evaluate }) as { parent: Obj; key: string }[];

    if ((operation === 'set' || operation === 'remove' || operation === 'delete') && !substring) {
        const val = operation === 'set' ? dynamicValue : null;
        for (const { parent, key } of resolve()) {
            const old = parent[key];
            const isMechanicReset = key === 'mechanic' || (val && (val as Obj).mode && old && !(old as Obj).mode);
            if (!isMechanicReset && isPlainObject(val) && isPlainObject(old)) {
                for (const k of Object.keys(val)) old[k] = (val as Obj)[k];
            } else if (val === null || val === undefined) delete parent[key];
            else parent[key] = val;
        }
        return;
    }

    const resolutions = resolve();
    if (resolutions.length === 0) return;
    const evaluatedValue = evalOrText(dynamicValue, ctx, scope, diag, eff.id, 'value');

    for (const resolved of resolutions) {
        const current = resolved.parent;
        let finalKey = resolved.key;
        if (operation === 'push' && finalKey === 'description') finalKey = 'extra';
        switch (operation) {
            case 'add': {
                const isDynamic = typeof dynamicValue === 'string' && dynamicValue.includes('$');
                const cur = current[finalKey];
                if (typeof cur === 'string' && cur.includes('$')) {
                    current[finalKey] = `$(${cur} + ${isDynamic ? dynamicValue : evaluatedValue})`;
                } else if (typeof cur === 'string') {
                    const m = cur.match(/^(\d+)\s+feet$/i);
                    const addVal = Number(evaluatedValue || 0);
                    current[finalKey] = m ? `${Number(m[1]) + addVal} feet` : addVal;
                } else if (isDynamic) {
                    const currentVal = cur !== undefined && cur !== null ? cur : 0;
                    current[finalKey] = currentVal ? `$(${String(currentVal)} + ${dynamicValue})` : dynamicValue;
                } else {
                    current[finalKey] = Number(cur || 0) + Number(evaluatedValue || 0);
                }
                break;
            }
            case 'softSet':
                if (current[finalKey] === null || current[finalKey] === undefined) current[finalKey] = evaluatedValue;
                break;
            case 'push': {
                if (finalKey === 'mechanic') {
                    const tm = current[finalKey] as Obj | undefined;
                    const toPush = mechanicItems(dynamicValue);
                    if (tm && typeof tm === 'object') {
                        if (tm.mode) {
                            if (!Array.isArray(tm.blocks)) tm.blocks = [];
                            (tm.blocks as unknown[]).push(...structuredClone(toPush));
                        } else {
                            current[finalKey] = { mode: 'succession', blocks: [{ ...tm }, ...structuredClone(toPush)] };
                        }
                        break;
                    }
                }
                let existing: unknown[];
                const cur = current[finalKey];
                if (Array.isArray(cur)) existing = cur;
                else if (cur !== null && cur !== undefined) existing = current[finalKey] = [cur];
                else existing = current[finalKey] = [];
                const fresh = mechanicItems(dynamicValue).filter(item => {
                    const n = normExtra(item);
                    return !existing.some(e => normExtra(e) === n);
                });
                if (fresh.length > 0) existing.push(...structuredClone(fresh));
                break;
            }
            case 'replace':
                if (substring) {
                    const tv = current[finalKey];
                    const repl = String(evaluatedValue);
                    if (Array.isArray(tv)) {
                        current[finalKey] = tv.map(item => {
                            if (typeof item === 'string') return item.replace(substring, repl);
                            if (item && typeof item === 'object' && typeof (item as Obj).description === 'string') {
                                return { ...(item as Obj), description: ((item as Obj).description as string).replace(substring, repl) };
                            }
                            return item;
                        });
                    } else if (typeof tv === 'string') current[finalKey] = tv.replace(substring, repl);
                }
                break;
            default:
                diag.add({ severity: 'warning', code: 'unsupported-operation', message: `Unsupported effect operation "${operation}"`, nodeId: eff.id, field: 'operation' });
        }
    }
}

/** True when a late/legacy condition check passes: evaluates and requires a resolved truthy value. */
export function conditionHolds(conds: readonly string[], ctx: ExprContext, scope: Scope): boolean {
    for (const c of conds) {
        const r = legacyEvaluate(c, ctx, scope);
        if (!r.ok || !r.value || (typeof r.value === 'string' && r.value.includes('$('))) return false;
    }
    return true;
}
