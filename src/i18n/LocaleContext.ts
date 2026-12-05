import { createContext } from 'react';
import type { ActivityInput, CharacterInput, Translations } from './mechanic';
import type { Lang } from './terms';

export interface LocaleValue {
  lang: Lang;
  setLang: (lang: string) => void;
  toggleLang: () => void;
  /** UI string by dot-notation key (`dashboard.newCharacter`); `fallback`, else the key, when missing. */
  t: (key: string, fallback?: string) => string;
  /** Translated `field` (name, summary, description) of the data item `id`, else `defaultVal`. */
  localize: <T = unknown>(id: string | null | undefined, field: string, defaultVal?: T) => string | T | undefined;
  translations: Translations;
  formatMechanic: (activity: ActivityInput | null | undefined, characterData?: CharacterInput | null) => string;
  formatRecovery: (code: string | null | undefined) => string;
  /** Closed-vocabulary lookup (`locales/<lang>/terms.json`). */
  term: <T = string>(kind: string, key: string | null | undefined, fallback?: T) => T | undefined;
}

export const LocaleContext = createContext<LocaleValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key, fallback) => fallback || key,
  localize: (_id, _field, defaultVal) => defaultVal,
  translations: {},
  formatMechanic: () => '',
  formatRecovery: (type) => type ?? '',
  term: (_kind, _key, fallback) => fallback,
});
