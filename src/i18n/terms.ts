/**
 * Locale terms: the small closed vocabularies (damage types, conditions, senses, movement, abilities,
 * sizes, recovery codes, statblock subjects, action names, statblock traits, patterns) that
 * `locales/<lang>/terms.json` translates. Static (both languages are a few KB) so non-React code and
 * Node tools can use them. Components call `term(kind, key)` from `useLocale()`; code outside React
 * calls the functions below with an explicit language.
 */
import enTerms from '../../locales/en/terms.json';
import esTerms from '../../locales/es/terms.json';

export const LANGS = ['en', 'es'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

export type TermTable = Record<string, Record<string, unknown>>;

export const TERMS: Record<Lang, TermTable> = { en: enTerms as TermTable, es: esTerms as TermTable };

export const isSupportedLang = (lang: unknown): lang is Lang => (LANGS as readonly unknown[]).includes(lang);

/** The entries of one term kind in `lang` (empty when the language has none). */
export function termMap<T = string>(lang: string, kind: string): Record<string, T> {
    return ((TERMS[lang as Lang] ?? TERMS[DEFAULT_LANG])[kind] ?? {}) as Record<string, T>;
}

/**
 * Looks up `kind`/`key` in `lang`, then in the default language, then returns `fallback`
 * (`undefined` if none, so callers can chain `??`).
 */
export function term<T = string>(lang: string, kind: string, key: string | null | undefined, fallback?: T): T | undefined {
    if (key === null || key === undefined) return fallback;
    const own = TERMS[lang as Lang]?.[kind];
    if (own && Object.hasOwn(own, key)) return own[key] as T;
    const base = TERMS[DEFAULT_LANG][kind];
    return base && Object.hasOwn(base, key) ? (base[key] as T) : fallback;
}

/** `{name}` placeholders of a `patterns` entry. */
export function pattern(lang: string, name: string, vars: Record<string, string | number> = {}): string {
    const tpl = term<string>(lang, 'patterns', name, '') as string;
    return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
