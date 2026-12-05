/**
 * Statblock entry formatting.
 *
 * Statblock `actions`, `bonusActions` and `reactions` entries are Activity-like:
 *   { id, name, tags?, recharge?, limit?, mechanic?, description? }
 * Entries with a `mechanic` are rendered through the mechanic formatter; entries
 * without one fall back to their (already evaluated) `description` prose.
 */
import { resolveActivity } from '../engine/sheet';
import { formatActivityMechanic } from '../i18n/mechanic';
import { pattern, term, termMap } from '../i18n/terms.ts';

const NAME_PLACEHOLDER = '@@entry@@';

const SECTION_TIME = {
  actions: 'action',
  bonusActions: 'bonus action',
  reactions: 'reaction',
};

/** Display label: name plus a structured "(Recharge 5-6)" / "(1/Day)" suffix. */
export function statblockEntryLabel(entry, locale = 'en', translations = null) {
  if (!entry) return '';
  const rawName = entry.name || entry.id || '';
  const transName = typeof translations === 'function'
    ? translations(entry.id, 'name', rawName)
    : (translations?.[entry.id]?.name || translations?.[rawName]?.name);
  const name = (transName && transName !== rawName)
    ? transName
    : (term(locale, 'actionNames', entry.id) || term(locale, 'actionNames', rawName) || rawName);

  if (entry.recharge) {
    const s = String(entry.recharge);
    if (/^after\s+a\s+long\s+rest\b/i.test(s)) return pattern(locale, 'rechargeLongRest', { name });
    if (/^after\s+a\s+short\s+or\s+long\s+rest\b/i.test(s)) return pattern(locale, 'rechargeShortOrLongRest', { name });
    if (/^after\b/i.test(s)) return pattern(locale, 'rechargeAfter', { name, value: s });
    return pattern(locale, 'recharge', { name, value: s });
  }
  if (entry.limit) {
    let limitStr = String(entry.limit);
    const words = termMap(locale, 'limitWords');
    for (const [from, to] of [['/day', '\\/day\\b'], ['/rest', '\\/rest\\b'], ['long rest', '\\blong rest\\b'], ['short rest', '\\bshort rest\\b']]) {
      if (words[from]) limitStr = limitStr.replace(new RegExp(to, 'gi'), words[from]);
    }
    return `${name} (${limitStr})`;
  }
  return name;
}

/**
 * Resolves the natural-language third-person subject for a statblock creature.
 * Player-transformed forms (Wild Shape, Titan Form) retain 'You' / 'Tú'.
 * Summons and companions use their appropriate creature name and 3rd-person phrasing.
 */
export function getStatblockSubject(statblock, locale = 'en') {
  const subject = (key) => term(locale, 'statblockSubjects', key);
  if (!statblock) return subject('you');
  const id = statblock.id || '';
  const tags = Array.isArray(statblock.tags) ? statblock.tags : (statblock.tags ? [statblock.tags] : []);
  const cat = statblock.category || '';

  if (cat === 'wildShape' || id === 'wildShapeTemplate' || id === 'titanForm') return subject('you');
  if (id === 'steelDefender' || tags.includes('steelDefender')) return subject('defender');
  if (tags.includes('steed') || id.startsWith('otherworldlySteed')) return subject('steed');
  if (tags.includes('familiar') || tags.includes('familiarOption') || id.startsWith('otherworldlyFamiliar') || id.startsWith('familiar')) {
    return subject('familiar');
  }
  if (tags.includes('vestige') || id.endsWith('Vestige')) return subject('vestige');
  if (tags.includes('primalCompanion') || id.startsWith('beastOf')) return subject('beast');
  if (id === 'reanimatedCompanion') return subject('companion');

  if (cat === 'summon' || tags.includes('summon')) {
    if (id === 'skeleton' || tags.includes('skeletonTemplate')) return subject('skeleton');
    if (id === 'zombie' || tags.includes('zombieTemplate')) return subject('zombie');
    return subject('spirit');
  }

  if (cat === 'companion' || tags.includes('companion')) return subject('companion');

  return subject('creature');
}

/**
 * Returns the markdown body (no leading bold name) for a statblock entry.
 *
 * @param {object} entry        The action / bonus action / reaction entry.
 * @param {object} statblock    The owning statblock (its `variables` form the scope).
 * @param {object} characterData The character the expressions evaluate against.
 * @param {string} section      'actions' | 'bonusActions' | 'reactions'
 * @param {Function} [formatter] Locale-aware `(activity, characterData) => string`.
 */
export function formatStatblockEntry(entry, statblock, characterData, section = 'actions', formatter = (activity, character) => formatActivityMechanic(resolveActivity(activity, { character }), character)) {
  if (!entry) return '';
  if (!entry.mechanic) return entry.description || '';

  const activity = {
    id: entry.id,
    name: NAME_PLACEHOLDER,
    time: SECTION_TIME[section] || 'action',
    range: entry.range || '',
    subject: getStatblockSubject(statblock, 'en'),
    subjectEs: getStatblockSubject(statblock, 'es'),
    variables: {
      ...(statblock?.variables || {}),
      ...(statblock?.variables?.['local.maxLevel'] !== undefined ? { maxLevel: statblock.variables['local.maxLevel'] } : {}),
    },
    mechanic: entry.mechanic,
  };
  const prose = formatter(activity, characterData) || '';
  const prefix = `**${NAME_PLACEHOLDER}.**`;
  const stripped = prose.startsWith(prefix) ? prose.slice(prefix.length) : prose;
  return stripped.replace(/^\*\*[^*]+\*\*\.?\s*/, '').trim();
}
