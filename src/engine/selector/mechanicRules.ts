/**
 * The ONLY place that knows the shape of an activity `mechanic`
 * (data/schema/activityMechanic.schema.json): which keys fan out through
 * `blocks`, which keys may be auto-created under which `pattern`, the payload
 * keys, the `damage` alias and the `damageType`/`dice` filters.
 *
 * Every rule cites the legacy line(s) in src/engine/CharacterBuilder.js
 * (`resolvePaths`) that it replaces. Rules are data; `selector/resolve.ts`
 * contains no mechanic knowledge.
 *
 * Schema patterns: attack, save, healing, automatic, text, aura. A node with
 * `mode` + `blocks` is a multi-block mechanic whose blocks are pattern blocks.
 */

export type MechanicNode = Record<string, unknown>;

export interface ResolvedKey {
  readonly parent: MechanicNode;
  readonly key: string;
}

// ---------------------------------------------------------------------------
// Intermediate segments
// ---------------------------------------------------------------------------

/** Keys that are searched through `blocks` recursively (L1553 `payloadKeys`). */
export const PAYLOAD_KEYS: ReadonlySet<string> = new Set([
  'hit',
  'failure',
  'failureOrSuccess',
  'healing',
  'payloads',
  'damage',
]);

/**
 * The `damage` pseudo-key (L1565-1573): when a node has no real `damage`
 * field, `damage` selects the payload items of these keys that are damage
 * payloads (`type === 'damage'` or carrying `dice`).
 */
export const DAMAGE_ALIAS = {
  key: 'damage',
  sources: ['hit', 'failure', 'payloads'] as readonly string[],
  isDamagePayload: (item: MechanicNode): boolean => item.type === 'damage' || !!item.dice,
} as const;

/** Key through which multi-block mechanics nest (L1575, L1590, L1645). */
export const BLOCKS_KEY = 'blocks';

// ---------------------------------------------------------------------------
// Auto-create blockers (L1600-1628)
// ---------------------------------------------------------------------------

interface CreateBlockRule {
  /** Applies when `node.pattern` is one of these. */
  readonly pattern?: readonly string[];
  /** Applies when `node.mode` is truthy and `node.blocks` is an array. */
  readonly multiBlock?: true;
  /** Applies when `node.type` is truthy and not one of these. */
  readonly typeNotIn?: readonly string[];
  /** Keys that must NOT be auto-created on a matching node. */
  readonly keys: readonly string[];
}

const CREATE_BLOCK_RULES: readonly CreateBlockRule[] = [
  // L1603: a save mechanic has no attack-side keys, and no healing
  { pattern: ['save'], keys: ['hit', 'attack', 'miss', 'crit', 'hitOrMiss', 'healing'] },
  // L1606: an attack mechanic has no save-side keys, and no healing
  { pattern: ['attack'], keys: ['save', 'failure', 'success', 'failureOrSuccess', 'healing'] },
  // L1609: healing/automatic/aura have neither attack nor save keys
  { pattern: ['healing', 'automatic', 'aura'], keys: ['hit', 'attack', 'save', 'failure'] },
  // L1612: automatic/aura cannot carry healing
  { pattern: ['automatic', 'aura'], keys: ['healing'] },
  // L1615: a multi-block container takes payload keys only inside its blocks
  { multiBlock: true, keys: ['hit', 'failure', 'save', 'attack', 'healing', 'payloads'] },
  // L1618: only damage/healing/rollModifier payloads have dice
  { typeNotIn: ['damage', 'healing', 'rollModifier'], keys: ['dice'] },
  // L1621: only damage payloads have damageType
  { typeNotIn: ['damage'], keys: ['damageType'] },
];

/** True when `part` must not be auto-created under `node` (L1600-1628). */
export function isCreateBlocked(node: MechanicNode, part: string): boolean {
  return CREATE_BLOCK_RULES.some((rule) => {
    if (!rule.keys.includes(part)) return false;
    if (rule.pattern) return rule.pattern.includes(node.pattern as string);
    if (rule.multiBlock) return !!node.mode && Array.isArray(node.blocks);
    if (rule.typeNotIn) return !!node.type && !rule.typeNotIn.includes(node.type as string);
    return false;
  });
}

// ---------------------------------------------------------------------------
// Final-key resolution (L1634-1692)
// ---------------------------------------------------------------------------

/**
 * Pattern-gated keys: when the key is not already defined, it resolves on a
 * node only if the node's pattern is in `patterns` (L1649-1657 for blocks,
 * L1669-1679 for pattern nodes; the two chains are identical).
 */
const PATTERN_GATED_KEYS: ReadonlyArray<{ keys: readonly string[]; patterns: readonly string[] }> = [
  { keys: ['attack', 'hit', 'crit', 'miss', 'hitOrMiss'], patterns: ['attack'] }, // L1651/L1671
  { keys: ['save', 'failure', 'success', 'failureOrSuccess'], patterns: ['save'] }, // L1653/L1673
  { keys: ['healing'], patterns: ['healing'] }, // L1655/L1675
  { keys: ['payloads'], patterns: ['automatic', 'healing'] }, // L1657/L1677
];

/** Container-level keys of a multi-block mechanic that live on the container itself (L1663). */
const CONTAINER_KEYS: readonly string[] = ['trigger', 'text', 'upcast', 'downcast'];
/** Keys of a multi-block mechanic that address the container itself (L1646). */
const MULTI_BLOCK_SELF_KEYS: readonly string[] = ['blocks', 'mode'];

/** L1683-1689: payload types that do not support `dice` / `damageType`. */
const DICE_TYPES: readonly string[] = ['damage', 'healing', 'rollModifier'];

function patternGated(key: string): readonly string[] | undefined {
  return PATTERN_GATED_KEYS.find((g) => g.keys.includes(key))?.patterns;
}

/** Item of a node that is itself an array of payloads (L1637-1643). */
export function resolveArrayItem(item: MechanicNode, key: string): ResolvedKey[] {
  // L1640
  if (key === 'damageType' && item.type && item.type !== 'damage') return [];
  return [{ parent: item, key }];
}

/**
 * Where the final key of a path lands for one (non-array) node: a plain
 * payload, a pattern block, or a multi-block container (L1645-1692).
 */
export function resolveFinalKey(node: MechanicNode, key: string): ResolvedKey[] {
  const out: ResolvedKey[] = [];

  // L1645: multi-block container fans out to its blocks
  if (node.mode && Array.isArray(node.blocks)) {
    if (MULTI_BLOCK_SELF_KEYS.includes(key)) {
      out.push({ parent: node, key });
      return out;
    }
    for (const block of node.blocks as unknown[]) {
      if (!block || typeof block !== 'object') continue;
      const b = block as MechanicNode;
      if (b[key] !== undefined) {
        out.push({ parent: b, key });
      } else {
        // No unconditional fallback for blocks: undefined keys need a matching pattern.
        const patterns = patternGated(key);
        if (patterns && patterns.includes(b.pattern as string)) out.push({ parent: b, key });
      }
    }
    // L1663
    if (CONTAINER_KEYS.includes(key)) out.push({ parent: node, key });
    return out;
  }

  // L1668: single pattern block
  if (node.pattern) {
    if (node[key] !== undefined) {
      out.push({ parent: node, key });
    } else {
      const patterns = patternGated(key);
      // Unlisted keys resolve unconditionally on a pattern block (L1680)
      if (!patterns || patterns.includes(node.pattern as string)) out.push({ parent: node, key });
    }
    return out;
  }

  // L1682: plain payload (or any non-mechanic object)
  if (key === 'damageType' && node.type && node.type !== 'damage') return out; // L1683
  if (key === 'dice' && node.type && !DICE_TYPES.includes(node.type as string)) return out; // L1685
  out.push({ parent: node, key });
  return out;
}
