import { useState, useEffect, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import { LocaleContext } from './LocaleContext';
import type { LocaleValue } from './LocaleContext';
import { formatMechanic as formatMechanicText, formatMechanicParts as formatMechanicPartsOf } from './mechanic';
import type { ActivityInput, CharacterInput, Translations } from './mechanic';
import { composeTranslations } from './locales';
import type { MechanicTable } from './locales';
import { DEFAULT_LANG, LANGS, isSupportedLang, term as lookupTerm } from './terms';
import type { Lang } from './terms';

// locales/<lang>/ui.json: small, bundled statically so the UI never waits on a fetch.
/** A node of `ui.json`: nested objects down to string leaves. */
type UiNode = string | { [key: string]: UiNode };

const UI_LOCALES: Record<string, UiNode> = Object.fromEntries(
  Object.entries(import.meta.glob('../../locales/*/ui.json', { eager: true, import: 'default' }) as Record<string, UiNode>)
    .map(([file, json]) => [file.split('/').at(-2), json])
);

const dataCache: Record<string, Translations> = {};

const fetchJson = <T,>(url: string): Promise<T> => fetch(url).then(res => {
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
});

/** Fetches (once) a language's data.json and mechanic.json, hashed assets from `virtual:aspida/locales`. */
async function loadLocaleData(lang: string): Promise<Translations> {
  const { default: locales } = await import('virtual:aspida/locales');
  const files = locales[lang] || {};
  const [data, mechanic] = await Promise.all([
    files.data ? fetchJson<Record<string, unknown>>(files.data) : {},
    files.mechanic ? fetchJson<MechanicTable>(files.mechanic) : null
  ]);
  return composeTranslations(data, mechanic);
}

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const stored = localStorage.getItem('aspida_locale');
      return isSupportedLang(stored) ? stored : DEFAULT_LANG;
    } catch {
      return DEFAULT_LANG;
    }
  });

  // Last loaded data translations: kept while the next language loads, so the old text stays up instead of flashing English.
  const [loadedTranslations, setLoadedTranslations] = useState<Translations>(() => dataCache[lang] || {});
  const dataTranslations = dataCache[lang] ?? loadedTranslations;

  const setLang = useCallback((newLang: string) => {
    const validLang = isSupportedLang(newLang) ? newLang : DEFAULT_LANG;
    setLangState(validLang);
    try {
      localStorage.setItem('aspida_locale', validLang);
    } catch (e) {
      console.warn('Failed to persist locale:', e);
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]);
  }, [lang, setLang]);

  // Load database locale translations for the active language
  useEffect(() => {
    if (dataCache[lang]) return;

    let isCurrent = true;
    loadLocaleData(lang)
      .then(json => {
        dataCache[lang] = json;
        if (isCurrent) {
          setLoadedTranslations(json);
        }
      })
      .catch(err => {
        console.warn(`Could not load data translations for ${lang}:`, err);
        if (isCurrent) {
          setLoadedTranslations({});
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [lang]);

  // UI translation lookup with dot notation (e.g. "dashboard.newCharacter")
  const t = useCallback((key: string, fallback = ''): string => {
    if (!key) return fallback;
    const parts = key.split('.');
    
    // Check current locale
    let curr: UiNode | undefined = UI_LOCALES[lang];
    for (const part of parts) {
      if (curr && typeof curr === 'object' && part in curr) {
        curr = curr[part];
      } else {
        curr = undefined;
        break;
      }
    }
    if (curr !== undefined) return curr as string;

    // Fallback to the default language
    if (lang !== DEFAULT_LANG) {
      let enVal: UiNode | undefined = UI_LOCALES[DEFAULT_LANG];
      for (const part of parts) {
        if (enVal && typeof enVal === 'object' && part in enVal) {
          enVal = enVal[part];
        } else {
          enVal = undefined;
          break;
        }
      }
      if (enVal !== undefined) return enVal as string;
    }

    return fallback || key;
  }, [lang]);

  // Database field localization (name, summary, description)
  const localize = useCallback<LocaleValue['localize']>((id, field, defaultVal) => {
    if (!id || !field) return defaultVal;
    const entry = dataTranslations[id] as Record<string, string> | undefined;
    if (entry && entry[field]) {
      return entry[field];
    }
    return defaultVal;
  }, [dataTranslations]);

  // Mechanic formatter based on active language
  const formatMechanic = useCallback((activity: ActivityInput | null | undefined, characterData?: CharacterInput | null) => {
    return formatMechanicText(activity, characterData, lang, dataTranslations);
  }, [lang, dataTranslations]);
  const formatMechanicParts = useCallback((activity: ActivityInput | null | undefined, characterData?: CharacterInput | null) => {
    return formatMechanicPartsOf(activity, characterData, lang, dataTranslations);
  }, [lang, dataTranslations]);

  // Recovery code translation (LR -> DL, SR -> DC)
  const formatRecovery = useCallback((code: string | null | undefined) => {
    if (!code) return '';
    const upper = String(code).toUpperCase();
    return lookupTerm(lang, 'recovery', upper, upper) ?? upper;
  }, [lang]);

  // Closed vocabularies (locales/<lang>/terms.json): term('damageTypes', 'fire', 'Fire')
  const term = useCallback<LocaleValue['term']>((kind, key, fallback) => lookupTerm(lang, kind, key, fallback), [lang]);

  const value = useMemo((): LocaleValue => ({
    lang,
    setLang,
    toggleLang,
    t,
    localize,
    translations: dataTranslations,
    formatMechanic,
    formatMechanicParts,
    formatRecovery,
    term
  }), [lang, setLang, toggleLang, t, localize, dataTranslations, formatMechanic, formatMechanicParts, formatRecovery, term]);

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
};

