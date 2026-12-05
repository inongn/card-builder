// The affix regexes are locale data (`locales/<lang>/terms.json`, `subclassAffixes`).
export { cleanSubclassName } from '../../i18n/subclass';

/** Tag suffix marking a subclass option. */
export const SUBCLASS_TAG_SUFFIX = 'Subclass';
export const isSubclassTag = (t: unknown): boolean => typeof t === 'string' && t.endsWith(SUBCLASS_TAG_SUFFIX);
