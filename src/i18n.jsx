import React, { useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { LocaleContext } from './context/LocaleContext.js';
import { formatMechanic as formatMechanicText } from './i18n/mechanic';
import { composeTranslations } from './i18n/locales.ts';
import { DEFAULT_LANG, LANGS, isSupportedLang, term as lookupTerm } from './i18n/terms.ts';

export { LocaleContext };

// locales/<lang>/ui.json: small, bundled statically so the UI never waits on a fetch.
const UI_LOCALES = Object.fromEntries(
  Object.entries(import.meta.glob('../locales/*/ui.json', { eager: true, import: 'default' }))
    .map(([file, json]) => [file.split('/').at(-2), json])
);

const dataCache = {};

const fetchJson = (url) => fetch(url).then(res => {
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
});

/** Fetches (once) a language's data.json and mechanic.json, hashed assets from `virtual:aspida/locales`. */
async function loadLocaleData(lang) {
  const { default: locales } = await import('virtual:aspida/locales');
  const files = locales[lang] || {};
  const [data, mechanic] = await Promise.all([
    files.data ? fetchJson(files.data) : {},
    files.mechanic ? fetchJson(files.mechanic) : null
  ]);
  return composeTranslations(data, mechanic);
}

export const LocaleProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    try {
      const stored = localStorage.getItem('aspida_locale');
      return isSupportedLang(stored) ? stored : DEFAULT_LANG;
    } catch {
      return DEFAULT_LANG;
    }
  });

  const [dataTranslations, setDataTranslations] = useState(() => dataCache[lang] || {});

  const setLang = useCallback((newLang) => {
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
    if (dataCache[lang]) {
      setDataTranslations(dataCache[lang]);
      return;
    }

    let isCurrent = true;
    loadLocaleData(lang)
      .then(json => {
        dataCache[lang] = json;
        if (isCurrent) {
          setDataTranslations(json);
        }
      })
      .catch(err => {
        console.warn(`Could not load data translations for ${lang}:`, err);
        if (isCurrent) {
          setDataTranslations({});
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [lang]);

  // UI translation lookup with dot notation (e.g. "dashboard.newCharacter")
  const t = useCallback((key, fallback = '') => {
    if (!key) return fallback;
    const parts = key.split('.');
    
    // Check current locale
    let curr = UI_LOCALES[lang];
    for (const part of parts) {
      if (curr && typeof curr === 'object' && part in curr) {
        curr = curr[part];
      } else {
        curr = undefined;
        break;
      }
    }
    if (curr !== undefined) return curr;

    // Fallback to the default language
    if (lang !== DEFAULT_LANG) {
      let enVal = UI_LOCALES[DEFAULT_LANG];
      for (const part of parts) {
        if (enVal && typeof enVal === 'object' && part in enVal) {
          enVal = enVal[part];
        } else {
          enVal = undefined;
          break;
        }
      }
      if (enVal !== undefined) return enVal;
    }

    return fallback || key;
  }, [lang]);

  // Database field localization (name, summary, description)
  const localize = useCallback((id, field, defaultVal) => {
    if (!id || !field) return defaultVal;
    const entry = dataTranslations[id];
    if (entry && entry[field]) {
      return entry[field];
    }
    return defaultVal;
  }, [dataTranslations]);

  // Mechanic formatter based on active language
  const formatMechanic = useCallback((activity, characterData) => {
    return formatMechanicText(activity, characterData, lang, dataTranslations);
  }, [lang, dataTranslations]);

  // Recovery code translation (LR -> DL, SR -> DC)
  const formatRecovery = useCallback((code) => {
    if (!code) return '';
    const upper = String(code).toUpperCase();
    return lookupTerm(lang, 'recovery', upper, upper);
  }, [lang]);

  // Closed vocabularies (locales/<lang>/terms.json): term('damageTypes', 'fire', 'Fire')
  const term = useCallback((kind, key, fallback) => lookupTerm(lang, kind, key, fallback), [lang]);

  const value = useMemo(() => ({
    lang,
    setLang,
    toggleLang,
    t,
    localize,
    translations: dataTranslations,
    formatMechanic,
    formatRecovery,
    term
  }), [lang, setLang, toggleLang, t, localize, dataTranslations, formatMechanic, formatRecovery, term]);

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
};

export const useLocale = () => useContext(LocaleContext);
export const useMechanicFormatter = () => {
  const { formatMechanic } = useLocale();
  return formatMechanic;
};
