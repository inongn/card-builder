import { createContext } from 'react';

export const LocaleContext = createContext({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key, fallback) => fallback || key,
  localize: (id, field, defaultVal) => defaultVal,
  translations: {},
  formatMechanic: () => '',
  formatRecovery: (type) => type,
  term: (kind, key, fallback) => fallback
});
