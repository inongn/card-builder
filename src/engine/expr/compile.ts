import { capitalize, formatBonus, formatDice, formatObject } from './helpers';

/**
 * Compiled expression body. Parameter order is the legacy one:
 * stats, attributes, meta, skills, saves, activities, progression, local,
 * formatBonus, formatObject, capitalize, formatDice, mechanic.
 */
export type CompiledBody = (
    stats: unknown, attributes: unknown, meta: unknown, skills: unknown, saves: unknown, activities: unknown,
    progression: unknown, local: unknown,
    formatBonus: unknown, formatObject: unknown, capitalize: unknown, formatDice: unknown,
    mechanic: unknown,
) => unknown;

export const PARAM_NAMES = [
    'stats', 'attributes', 'meta', 'skills', 'saves', 'activities', 'progression', 'local',
    'formatBonus', 'formatObject', 'capitalize', 'formatDice', 'mechanic',
] as const;

/** Fixed helpers passed as the trailing arguments of every call. */
export const HELPERS = { formatBonus, formatObject, capitalize, formatDice } as const;

export const MAX_COMPILE_CACHE = 4096;
const cache = new Map<string, CompiledBody | null>();

/**
 * Compiles an expression body (cached by body text, FIFO-bounded). Returns null on a syntax error.
 * The body is wrapped as `return <body>` exactly like legacy, with no `with` and no
 * substitution of `local`: the scope is a plain argument.
 */
export function compileBody(body: string): CompiledBody | null {
    const hit = cache.get(body);
    if (hit !== undefined) return hit;
    let fn: CompiledBody | null;
    try {
        fn = new Function(...PARAM_NAMES, `return ${body}`) as CompiledBody;
    } catch {
        fn = null;
    }
    if (cache.size >= MAX_COMPILE_CACHE) cache.delete(cache.keys().next().value as string);
    cache.set(body, fn);
    return fn;
}

export function clearCompileCache(): void { cache.clear(); }
export function compileCacheSize(): number { return cache.size; }
