/* eslint-disable @typescript-eslint/no-explicit-any -- options are data-driven library nodes with open shapes */
import type { Character } from '../../engine/build';
import { getPresetForCharacter } from './autoPickPresets';
import type { AutoPickPreset } from './autoPickPresets';
import { findMatchingForChoices, fillsForMatching, getSlotAllowedMap } from './slotMatching';
import type { GetSlotOptions, SlotFillRequest, SlotItem } from './slotMatching';
import type { GetProperty } from './optionLists';
import type { Stat } from './nodes';

type Opt = Record<string, any>;

/** What auto-pick looks at: a step item as the builder shows it. */
export interface AutoPickItem {
    type?: string;
    step?: string;
    category?: string;
    items?: SlotItem[];
    node?: SlotItem['node'];
    logicalPath?: SlotItem['logicalPath'];
}

export const AUTO_PICK_POOLS = ['classOptions', 'feats', 'skills', 'expertise', 'spellcasting', 'equipment', 'tools', 'stats'];

const ASI_IDS = ['abilityScoreImprovement', 'abilityScoreImprovement2', 'abilityScoreImprovement3'];

export const UNIVERSAL_SPELL_PREFERENCES = [
    // Top utility and combat cantrips across all lists
    'guidance', 'fireBolt', 'tollTheDead', 'sacredFlame', 'minorIllusion', 'mageHand',
    'prestidigitation', 'rayOfFrost', 'shockingGrasp', 'viciousMockery', 'eldritchBlast',
    'thaumaturgy', 'druidcraft', 'message', 'chillTouch', 'wordOfRadiance', 'spareTheDying',
    'produceFlame', 'shillelagh', 'thornWhip', 'lightSpell', 'mending', 'bladeWard', 'trueStrike',
    // Top 1st-level spells across all lists (including Divination, Enchantment, Illusion, Necromancy for Fey/Shadow Touched)
    'shieldSpell', 'absorbElements', 'bless', 'healingWord', 'cureWounds', 'findFamiliar',
    'silveryBarbs', 'magicMissile', 'guidingBolt', 'inflictWounds', 'thunderwave', 'featherFall',
    'dissonantWhispers', 'faerieFire', 'goodberry', 'entangle', 'fogCloud', 'detectMagic',
    'shieldOfFaith', 'sanctuary', 'command', 'huntersMark', 'hex', 'armorOfAgathys', 'falseLife',
    'disguiseSelf', 'silentImage', 'sleepSpell', 'giftOfAlacrity', 'tashasHideousLaughter',
    'comprehendLanguages', 'unseenServant',
    // Top 2nd-level spells
    'mistyStep', 'invisibility', 'mirrorImage', 'spiritualWeapon', 'holdPerson', 'lesserRestoration',
    'aid', 'web', 'scorchingRay', 'shatter', 'passWithoutTrace', 'blur', 'shadowBlade', 'vortexWarp',
    // Top 3rd-level spells
    'counterspell', 'fireball', 'spiritGuardians', 'revivify', 'haste', 'flySpell', 'dispelMagic',
    'lightningBolt', 'hypnoticPattern', 'slow', 'massHealingWord',
];

const poolStepOf = (item: AutoPickItem): string | null => item.step || (item.category === 'abilities' ? 'stats' : null);

/** The pool step an item takes part in when auto-picking (null when it takes no part). */
export const autoPickStep = poolStepOf;

/** Whether a step item is eligible for Auto-Pick at all. */
export function isStepAutoPickEligible(item: AutoPickItem | null | undefined): boolean {
    if (!item) return false;
    if (item.type === 'Abilities') return true;
    const step = poolStepOf(item);
    return Boolean(step && AUTO_PICK_POOLS.includes(step));
}

/** Slot items an item covers: its group/merged members, or itself when it is a single slot. */
const slotItemsOf = (item: AutoPickItem): SlotItem[] =>
    item.type === 'MergedCategory' || item.type === 'Group' ? item.items || [] : (item.type === 'Slot' ? [item as SlotItem] : []);

/** Checks that a preset exists for the item and, when options are given, offers at least one of its preferences. */
export function hasAutoPickSetup(item: AutoPickItem | null | undefined, character: Character | null | undefined, options: readonly Opt[] = []): boolean {
    if (!item) return false;
    if (item.type === 'Abilities') return Boolean((character as any)?.meta?.class || (character as any)?.class);
    const preset = getPresetForCharacter(character);
    if (!preset) return false;

    const step = poolStepOf(item);
    if (!step || !AUTO_PICK_POOLS.includes(step)) return false;

    const slotItems = slotItemsOf(item);
    // For a merged step every slot type (e.g. armor + armament) counts, so preferences are not narrowed to one slot.
    const slotForPrefs = item.type === 'MergedCategory' ? null : (slotItems[0] || item);
    const prefs = getPreferencesForStep(preset, step, slotForPrefs as Opt | null);
    if (!prefs || prefs.length === 0) return false;

    if (options && options.length > 0) {
        const optionIds = new Set(options.map(o => o.id));
        return prefs.some((pId: string) => optionIds.has(pId));
    }
    return true;
}

/** The preferred option ids of a pool step, in priority order. */
export function getPreferencesForStep(preset: AutoPickPreset | null | undefined, poolStep: string, slotItem: Opt | null = null): string[] {
    if (!preset) return [];

    if (poolStep === 'feats') return [...ASI_IDS, ...(preset.feats || [])]; // feats default to an ability score improvement
    if (poolStep === 'skills') return preset.skills || [];
    if (poolStep === 'expertise') return preset.expertise || [];
    if (poolStep === 'spellcasting') return Array.from(new Set([...(preset.spellcasting || []), ...UNIVERSAL_SPELL_PREFERENCES]));
    if (poolStep === 'tools') return preset.tools || [];

    if (poolStep === 'equipment') {
        const target = slotItem?.node?.target || '';
        const targetStr = (Array.isArray(target) ? target.join(' ') : String(target)).toLowerCase();
        if (targetStr.includes('armor') && !targetStr.includes('weapon')) return preset.equipment?.armor || [];
        if (targetStr.includes('armament') || targetStr.includes('weapon')) return preset.equipment?.armament || [];
        return [...(preset.equipment?.armor || []), ...(preset.equipment?.armament || [])];
    }

    if (poolStep === 'classOptions') {
        const slotId = slotItem?.node?.id || '';
        const slotName = slotItem?.node?.name || '';
        const target = slotItem?.node?.target || '';
        const targetStr = (Array.isArray(target) ? target.join(' ') : String(target)).toLowerCase();

        const optMap: Record<string, string[]> = preset.classOptions || {};
        const matched: string[] = [];
        // Slot-specific entries of the preset (metamagic, fightingStyle...), matched by slot id, name or target.
        for (const [key, vals] of Object.entries(optMap)) {
            const cleanKey = key.toLowerCase();
            if (slotId.toLowerCase().includes(cleanKey) || slotName.toLowerCase().includes(cleanKey) || targetStr.includes(cleanKey)) matched.push(...vals);
        }
        return matched.length > 0 ? matched : Object.values(optMap).flat();
    }

    return [];
}

export interface AutoPickChoicesInput {
    poolStep: string | null;
    displaySlotItem: AutoPickItem;
    options?: Opt[];
    characterData: Character;
    getSlotOptions?: GetSlotOptions;
    getProperty?: GetProperty;
}

/**
 * Slot fills for a step item. If any slot is unfilled, fills the unfilled slots and keeps existing picks;
 * if every slot is filled, replaces all of them with the preset's recommendations.
 */
export function computeAutoPickChoices({ poolStep, displaySlotItem, options = [], characterData, getSlotOptions, getProperty }: AutoPickChoicesInput): SlotFillRequest[] {
    const preset = getPresetForCharacter(characterData);
    if (!preset) return [];

    const isMerged = displaySlotItem.type === 'MergedCategory';
    const slotItems = slotItemsOf(displaySlotItem);
    if (slotItems.length === 0) return [];

    const hasUnfilled = slotItems.some(i => !i.node.filled);

    const categoryOptionsMap = new Map<string, { option: Opt }>();
    options.forEach(opt => {
        let fullOpt = opt;
        if (!fullOpt.tags && getProperty) {
            const fetched = getProperty(opt.id);
            if (fetched) fullOpt = { ...opt, ...fetched };
        }
        categoryOptionsMap.set(opt.id, { option: fullOpt });
    });

    const slotAllowedMap = getSlotAllowedMap(slotItems, categoryOptionsMap, getSlotOptions, characterData);
    const step = poolStep as string;

    if (isMerged) {
        const candidateChoices: string[] = hasUnfilled ? slotItems.map(i => i.node.filled?.id).filter((id): id is string => Boolean(id)) : [];

        let prioritizedPreferences = getPreferencesForStep(preset, step);
        if (step === 'equipment') prioritizedPreferences = [...(preset.equipment?.armor || []), ...(preset.equipment?.armament || [])];

        const usedIds = new Set(candidateChoices);

        const tryAdd = (id: string): void => {
            if (findMatchingForChoices([...candidateChoices, id], slotItems, slotAllowedMap)) {
                candidateChoices.push(id);
                usedIds.add(id);
            }
        };

        for (const prefId of prioritizedPreferences) {
            if (candidateChoices.length >= slotItems.length) break;
            if (usedIds.has(prefId)) continue;
            const optEntry = categoryOptionsMap.get(prefId);
            if (!optEntry || optEntry.option?.isHardcoded || optEntry.option?.isDisabled) continue;
            tryAdd(prefId);
        }

        if (candidateChoices.length < slotItems.length) {
            for (const opt of options) {
                if (candidateChoices.length >= slotItems.length) break;
                if (usedIds.has(opt.id) || opt.isHardcoded || opt.isDisabled) continue;
                tryAdd(opt.id);
            }
        }

        const matching = findMatchingForChoices(candidateChoices, slotItems, slotAllowedMap);
        return matching ? fillsForMatching(slotItems, matching) : [];
    }

    // Single slot or group.
    const fills: SlotFillRequest[] = [];
    const usedGroupIds = new Set<string>(hasUnfilled ? slotItems.map(i => i.node.filled?.id).filter((id): id is string => Boolean(id)) : []);

    for (const slotItem of slotItems) {
        if (hasUnfilled && slotItem.node.filled) continue; // keep the existing selection

        const slotOpts: Opt[] = getSlotOptions ? getSlotOptions(slotItem.node) : options;
        const validOpts = (slotOpts || []).filter(o => !o.isHardcoded && !o.isDisabled);
        const validIds = new Set(validOpts.map(o => o.id));

        let chosenId: string | null = null;
        for (const prefId of getPreferencesForStep(preset, step, slotItem as unknown as Opt)) {
            if (validIds.has(prefId) && !usedGroupIds.has(prefId)) {
                chosenId = prefId;
                break;
            }
        }
        if (!chosenId) chosenId = validOpts.find(o => !usedGroupIds.has(o.id))?.id ?? null;

        if (chosenId) {
            usedGroupIds.add(chosenId);
            fills.push({ logicalPath: slotItem.logicalPath, propertyId: chosenId });
        }
    }
    return fills;
}

export type AbilityPools = Record<'allocated' | 'origin' | 'asi', Record<Stat, number>>;

/** Recommended ability scores for the point buy, origin and ASI pools of the character's class. */
export function computeAutoPickAbilities(characterData: Character | null | undefined): AbilityPools {
    const preset = getPresetForCharacter(characterData);
    const attr = (characterData?.attributes || {}) as Record<string, any>;

    const statsList: Stat[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    const priority: Stat[] = preset?.stats?.priority || statsList;

    const pointBuyLimit = attr.pointBuyLimit || 21;
    const pointBuyScoreLimit = attr.pointBuyScoreLimit || 7;
    const originPoolLimit = attr.originPoolLimit || 3;
    const originScoreLimit = attr.originScoreLimit || 2;
    const asiPoolLimit = attr.asiPoolLimit || 0;
    const originEligible: string[] = attr.originEligible || [];

    // 1. Allocated (point buy)
    let allocated: Record<Stat, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    if (preset?.stats?.allocated) {
        allocated = { ...preset.stats.allocated };
    } else {
        // Standard spread: 7, 7, 5, 2, 0, 0 = 21, by priority.
        const spreads = [7, 7, 5, 2, 0, 0];
        priority.forEach((s, idx) => { allocated[s] = spreads[idx] || 0; });
    }

    // The total equals the pool and no stat exceeds the per-stat limit.
    let allocatedSum = statsList.reduce((sum, s) => sum + (allocated[s] || 0), 0);
    for (const s of statsList) {
        if (allocated[s] > pointBuyScoreLimit) {
            allocatedSum -= (allocated[s] - pointBuyScoreLimit);
            allocated[s] = pointBuyScoreLimit;
        }
    }
    while (allocatedSum < pointBuyLimit) {
        const targetStat = priority.find(s => allocated[s] < pointBuyScoreLimit);
        if (!targetStat) break;
        allocated[targetStat]++;
        allocatedSum++;
    }
    while (allocatedSum > pointBuyLimit) {
        const targetStat = [...priority].reverse().find(s => allocated[s] > 0);
        if (!targetStat) break;
        allocated[targetStat]--;
        allocatedSum--;
    }

    // 2. Origin pool (from the background)
    const origin: Record<Stat, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    const eligiblePool = originEligible.length > 0 ? priority.filter(s => originEligible.includes(s)) : priority;
    let remainingOrigin = originPoolLimit;
    for (const stat of eligiblePool) {
        if (remainingOrigin <= 0) break;
        const add = Math.min(remainingOrigin, originScoreLimit);
        origin[stat] += add;
        remainingOrigin -= add;
    }

    // 3. ASI pool (from feats): highest priority stat whose total (8 + allocated + origin + asi) is below 20
    const asi: Record<Stat, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    let remainingAsi = asiPoolLimit;
    while (remainingAsi > 0) {
        const targetStat = priority.find(s => (8 + allocated[s] + origin[s] + asi[s]) < 20);
        if (!targetStat) break;
        asi[targetStat]++;
        remainingAsi--;
    }

    return { allocated, origin, asi };
}
