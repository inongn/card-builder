import type { Character, TreeNode } from '../../engine/build';
import { getItemUniqueId } from './nodes';
import type { RenderableItem, StepItem } from './nodes';

/** The four top-level sections of the builder. */
export const CATEGORIES = {
    origin: { title: 'Origin', icon: 'person', order: 1 },
    class: { title: 'Class', icon: 'school', order: 2 },
    abilities: { title: 'Abilities', icon: 'fitness_center', order: 3 },
    arsenal: { title: 'Arsenal', icon: 'shield', order: 4 },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

export interface StepDefinition {
    title: string;
    category: CategoryKey;
    /** Lower-case substrings used to classify arbitrary nodes by text (see `stepOfText`). */
    terms: readonly string[];
}

/** Steps in display order. */
export const STEP_DEFINITIONS = {
    // Origin
    name: { title: 'Name', category: 'origin', terms: ['name'] },
    species: { title: 'Species', category: 'origin', terms: ['species'] },
    lineage: { title: 'Lineage', category: 'origin', terms: ['lineage', 'ancestry', 'legacy'] },
    background: { title: 'Background', category: 'origin', terms: ['background'] },
    image: { title: 'Portrait', category: 'origin', terms: ['image', 'portrait'] },

    // Class
    level: { title: 'Level', category: 'class', terms: ['level'] },
    class: { title: 'Class', category: 'class', terms: ['class'] },
    subclass: { title: 'Subclass', category: 'class', terms: ['subclass'] },
    classOptions: { title: 'Class Options', category: 'class', terms: ['vestigetype', 'classoption', 'invocation', 'order', 'fury', 'metamagic', 'maneuver', 'landtype', 'armormodel', 'blessedstrikes', 'huntersprey', 'defensivetactics', 'affinity', 'dreadallegianceo', 'aspectofthewilds', 'lunarwildshape', 'lunar'] },
    feats: { title: 'Feats', category: 'class', terms: ['feat', 'epicboon', 'fightingstyle'] },

    // Abilities
    stats: { title: 'Ability Scores', category: 'abilities', terms: ['str', 'dex', 'con', 'int', 'wis', 'cha', 'allocated', 'origin_', 'asi_'] },
    saves: { title: 'Saving Throws', category: 'abilities', terms: ['strsave', 'dexsave', 'consave', 'intsave', 'wissave', 'chasave', 'savingthrow', 'saveproficiencies', 'saveproficiency'] },
    skills: { title: 'Skills', category: 'abilities', terms: ['proficiency'] },
    expertise: { title: 'Expertise', category: 'abilities', terms: ['expertise'] },
    tools: { title: 'Tools', category: 'abilities', terms: ['tool'] },

    // Arsenal
    spellcasting: { title: 'Spellcasting', category: 'arsenal', terms: ['cantrip', 'spell'] },
    equipment: { title: 'Equipment', category: 'arsenal', terms: ['armor', 'weapon', 'armament'] },
    companion: { title: 'Companion', category: 'arsenal', terms: ['companion', 'primalcompanion'] },
    steed: { title: 'Steed', category: 'arsenal', terms: ['steed'] },
    familiar: { title: 'Familiar', category: 'arsenal', terms: ['familiar'] },
} as const satisfies Record<string, StepDefinition>;
export type StepKey = keyof typeof STEP_DEFINITIONS;

/** Order in which `stepOfText` tries the steps (first match wins). */
export const MATCHING_ORDER: readonly StepKey[] = [
    'image', 'lineage', 'spellcasting', 'feats', 'familiar', 'steed', 'companion', 'classOptions', 'subclass',
    'class', 'species', 'background', 'name', 'level', 'tools', 'saves', 'skills', 'expertise', 'stats', 'equipment',
];

export const getCategoryForStep = (stepKey: string): CategoryKey | null =>
    (STEP_DEFINITIONS as Record<string, StepDefinition>)[stepKey]?.category ?? null;

// ---------------------------------------------------------------------------
// Step table
// ---------------------------------------------------------------------------

/**
 * Which step each Slot of the data belongs to, by slot id (the library derives an id from the name for slots authored without one).
 *
 * This table was produced by running the former text heuristic (`stepOfText`: slot target + name + id against
 * the step terms) over every Slot in the library and freezing the result. `tests/unit/features/builder/steps`
 * fails when a Slot in the data is missing here, or an entry no longer matches a Slot, so a new slot has to be
 * classified on purpose instead of silently landing nowhere.
 */
export const SLOT_STEPS: Readonly<Record<string, StepKey>> = flatten({
    species: ['species'],
    lineage: ['draconicAncestry', 'elvenLineage', 'githLineage', 'gnomishLineage', 'giantAncestry', 'fiendishLegacy'],
    background: ['background'],
    class: ['class'],
    subclass: ['artificerSubclass', 'barbarianSubclass', 'bardSubclass', 'clericSubclass', 'druidSubclass', 'fighterSubclass', 'monkSubclass', 'paladinSubclass', 'psionSubclass', 'rangerSubclass', 'rogueSubclass', 'sorcererSubclass', 'warlockSubclass', 'wizardSubclass'],
    classOptions: ['divineOrder', 'blessedStrikes', 'primalOrder', 'elementalFury', 'psionicDiscipline', 'metamagic', 'armorModel', 'strangeModifications', 'aspectOfTheWilds', 'circleOfTheLandType', 'lunarWildShape', 'arcaneShotOptions', 'maneuvers', 'huntersPrey', 'defensiveTactics', 'dreadAllegiance', 'elementalAffinity', 'vestigeDomainChoice', 'eldritchInvocations'],
    feats: ['level4feat', 'level8feat', 'level4Feat', 'level8Feat', 'lessonsOfTheFirstOnes', 'fightingStyle', 'level6feat', 'additionalFightingStyle', 'energyMastery', 'versatile'],
    saves: ['ironMind', 'savingThrowProficiency'],
    skills: ['artificerSkillProficiencies', 'barbarianSkillProficiencies', 'primalKnowledgeSkill', 'skillProficiencies', 'clericSkillProficiencies', 'druidSkillProficiencies', 'fighterskillproficiencies', 'monkSkillProficiencies', 'paladinSkillProficiencies', 'psionSkillProficiencies', 'rangerSkillProficiencies', 'rogueSkillProficiencies', 'sorcererSkillProficiencies', 'bonusProficiencies', 'primalLoreProficiency', 'blessingsOfKnowledgeSkills', 'wellSpokenSkill', 'studentOfWarSkill', 'geniesSplendorSkill', 'otherworldlyGlamourSkill', 'whispersOfTheDead', 'bladesingerSkillProficiencies', 'warlockSkillProficiencies', 'wizardSkillProficiencies', 'loreKnowledge', 'keenObserver', 'skillExpertSkillProficiency', 'skilledSkillProficiency', 'keenSenses', 'githyankiSkillProficiency', 'skillful', 'leoninSkillProficiency', 'specializedDesignSkill'],
    expertise: ['expertise', 'deftExplorerExpertise', 'rogueExpertise1', 'rogueExpertise2', 'blessingsOfKnowledgeExpertise', 'scholar', 'skillExpertExpertise'],
    tools: ['artisansTools', 'monkToolProficiency', 'blessingsOfKnowledgeTools', 'studentOfPreservationTool', 'studentOfWarTool', 'specializedDesignTool'],
    spellcasting: ['artificerSpells', 'artificerCantrips', 'replicateMagicItem', 'bardCantrips', 'bardSpells', 'thaumaturgeCantrip', 'magicianCantrip', 'arcaneWarriorCantrips', 'blessedWarriorCantrips', 'druidicWarriorCantrips', 'tomeCantrips', 'tomeRituals', 'clericCantrips', 'clericPreparedSpells', 'druidCantrips', 'druidSpells', 'paladinSpells', 'psionCantrips', 'psionPreparedSpells', 'rangerSpells', 'sorcererCantrips', 'sorcererPreparedSpells', 'magicalDiscoveries', 'primalLoreCantrip', 'arcaneArcherLoreCantrip', 'eldritchKnightCantrips', 'eldritchKnightSpells', 'mysticArtsCantrips', 'mysticArtsPreparedSpells', 'arcaneTricksterCantrips', 'arcaneTricksterSpells', 'warlockCantrips', 'warlockPreparedSpells', 'wizardCantrips', 'wizardPreparedSpells', 'feyMagicSpell', 'ritualCasterSpells', 'shadowMagicSpell', 'magicInitiateClericCantrips', 'magicInitiateClericPreparedSpell', 'magicInitiateDruidCantrips', 'magicInitiateDruidPreparedSpell', 'magicInitiateWizardCantrips', 'magicInitiateWizardPreparedSpell', 'highElfCantrip'],
    equipment: ['armor', 'armamentSlot'],
    companion: ['primalCompanion', 'vestigeCompanion'],
    steed: ['steedType'],
    familiar: ['familiarType', 'familiarEnvironment'],
});

/** Which step each Input of the data belongs to, by input id. Frozen from the heuristic like `SLOT_STEPS`. */
export const INPUT_STEPS: Readonly<Record<string, StepKey>> = flatten({
    name: ['name', 'steelDefenderName'],
    image: ['image'],
    level: ['level'],
    stats: [
        'allocated_str', 'allocated_dex', 'allocated_con', 'allocated_int', 'allocated_wis', 'allocated_cha',
        'origin_str', 'origin_dex', 'origin_con', 'origin_int', 'origin_wis', 'origin_cha',
        'asi_str', 'asi_dex', 'asi_con', 'asi_int', 'asi_wis', 'asi_cha',
    ],
    companion: ['beastCompanionName', 'vestigeCompanionName'],
    steed: ['steedName'],
    familiar: ['familiarName'],
});

function flatten(byStep: Partial<Record<StepKey, readonly string[]>>): Readonly<Record<string, StepKey>> {
    const table: Record<string, StepKey> = {};
    for (const [step, keys] of Object.entries(byStep) as [StepKey, readonly string[]][]) {
        for (const key of keys) {
            if (key in table) throw new Error(`Step table lists "${key}" twice`);
            table[key] = step;
        }
    }
    return Object.freeze(table);
}

type Classifiable = { type?: string; node?: TreeNode } | TreeNode;

/**
 * Text heuristic for nodes outside the table (any node a step may grant): name, id, tags, target and type
 * against the step terms, in `MATCHING_ORDER`.
 */
export function stepOfText(node: TreeNode): StepKey | null {
    let searchText = `${(node.name || '').toLowerCase()} ${(node.id || '').toLowerCase()}`;
    if (node.tags) searchText += ` ${(Array.isArray(node.tags) ? node.tags.join(' ') : String(node.tags)).toLowerCase()}`;
    if (node.target) searchText += ` ${(Array.isArray(node.target) ? node.target.join(' ') : String(node.target)).toLowerCase()}`;
    if (node.type) searchText += ` ${String(node.type).toLowerCase()}`;
    for (const stepKey of MATCHING_ORDER) {
        if (STEP_DEFINITIONS[stepKey].terms.some(term => searchText.includes(term))) return stepKey;
    }
    return null;
}

/**
 * The step a renderable item (or a bare tree node) belongs to: table lookup for Slots and Inputs, the text
 * heuristic for any other node. Null when a Slot or Input is not in the table.
 */
export function categorizeNode(item: Classifiable | null | undefined): StepKey | null {
    if (!item) return null;
    const node = ('node' in item && item.node ? item.node : item) as TreeNode;
    const type = ('type' in item && item.type) || node.type;
    if (type === 'Slot') return SLOT_STEPS[node.id || node.name] ?? null;
    if (type === 'Input') return INPUT_STEPS[node.id || node.name] ?? null;
    return stepOfText(node);
}

// ---------------------------------------------------------------------------
// Step statistics
// ---------------------------------------------------------------------------

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
const ABILITY_INPUT = /^(allocated|origin|asi)_(str|dex|con|int|wis|cha)$/;

export const MERGED_CATEGORIES: readonly StepKey[] = ['skills', 'expertise', 'tools', 'saves', 'spellcasting', 'equipment', 'feats', 'classOptions'];

export function getAvailableCategories(items: readonly RenderableItem[]): CategoryKey[] {
    const available = new Set<CategoryKey>();
    for (const item of items) {
        if (ABILITY_INPUT.test(item.node.name)) {
            available.add('abilities');
            continue;
        }
        const stepKey = categorizeNode(item);
        const category = stepKey && getCategoryForStep(stepKey);
        if (category) available.add(category);
    }
    return Array.from(available);
}

interface PoolSums { allocated: number; origin: number; asi: number }
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0);

function poolSums(meta: Record<string, unknown>): PoolSums {
    const sum = (prefix: string): number => ABILITIES.reduce((total, s) => total + num(meta[`${prefix}_${s}`]), 0);
    return { allocated: sum('allocated'), origin: sum('origin'), asi: sum('asi') };
}

/** True when every slot is filled, the character has a name and all ability pools are spent. */
export function isBuilderComplete(items: readonly RenderableItem[], char: Character): boolean {
    if (items.some(item => item.type === 'Slot' && !item.node.filled)) return false;

    const nameNode = items.find(item => item.node.name === 'name');
    if (nameNode && !nameNode.node.value && !nameNode.node.default) return false;

    const attr = char.attributes as Record<string, number | undefined>;
    const sums = poolSums(char.meta);
    if (sums.allocated < (attr.pointBuyLimit || 0)) return false;
    if (sums.origin < (attr.originPoolLimit || 0)) return false;
    if (sums.asi < (attr.asiPoolLimit || 0)) return false;
    return true;
}

export interface StepStat { pending: number; isComplete: boolean }

/** Unfilled-slot counts per category and step, plus the unspent ability points under `stats` / `abilities`. */
export function getCategoryStats(items: readonly RenderableItem[], char: Character): Record<string, StepStat> {
    const stats: Record<string, StepStat> = {};
    const attr = char.attributes as Record<string, number | undefined>;
    for (const key of [...Object.keys(CATEGORIES), ...Object.keys(STEP_DEFINITIONS)]) stats[key] = { pending: 0, isComplete: true };

    for (const item of items) {
        const stepKey = categorizeNode(item);
        if (!stepKey || item.type !== 'Slot' || item.node.filled) continue;
        const categoryKey = getCategoryForStep(stepKey);
        stats[stepKey].pending++;
        stats[stepKey].isComplete = false;
        if (categoryKey) {
            stats[categoryKey].pending++;
            stats[categoryKey].isComplete = false;
        }
    }

    const sums = poolSums(char.meta);
    let statsPending = 0;
    if (sums.allocated < (attr.pointBuyLimit || 0)) statsPending += (attr.pointBuyLimit as number) - sums.allocated;
    if (sums.origin < (attr.originPoolLimit || 0)) statsPending += (attr.originPoolLimit as number) - sums.origin;
    if (sums.asi < (attr.asiPoolLimit || 0)) statsPending += (attr.asiPoolLimit as number) - sums.asi;
    for (const key of ['stats', 'abilities']) {
        stats[key].pending += statsPending;
        if (statsPending > 0) stats[key].isComplete = false;
    }
    return stats;
}

// ---------------------------------------------------------------------------
// Step items
// ---------------------------------------------------------------------------

const baseNameOf = (item: RenderableItem): string => (item.node.displayName || item.node.name).replace(/ #\d+$/, '');

/**
 * The ordered list the builder shows: one entry per step, merged step or group of repeated slots, each with its
 * category. `titleOf` supplies the (translated) title of merged and ally entries.
 */
export function buildStepItems(renderable: readonly RenderableItem[], titleOf: (stepKey: StepKey) => string = k => STEP_DEFINITIONS[k].title): StepItem[] {
    const ordered: StepItem[] = [];
    if (renderable.length === 0) return ordered;

    for (const [stepKey, stepDef] of Object.entries(STEP_DEFINITIONS) as [StepKey, StepDefinition][]) {
        if (stepKey === 'stats') {
            ordered.push({ type: 'Abilities', category: 'abilities', step: 'stats' });
            continue;
        }

        const stepNodes = renderable.filter(item => categorizeNode(item) === stepKey);
        if (stepNodes.length === 0) continue;

        if (stepKey === 'companion' || stepKey === 'steed' || stepKey === 'familiar') {
            ordered.push({ type: 'Ally', allyType: stepKey, id: `ally-${stepKey}`, title: titleOf(stepKey), items: stepNodes, category: 'arsenal', step: stepKey });
            continue;
        }

        if (stepKey === 'classOptions') {
            const slotNodes = stepNodes.filter(item => item.type === 'Slot');
            if (slotNodes.length > 0 && new Set(slotNodes.map(baseNameOf)).size > 1) {
                ordered.push({ type: 'MergedCategory', category: 'class', step: 'classOptions', id: 'merged-classOptions', title: titleOf('classOptions'), items: slotNodes });
                continue;
            }
        } else if (MERGED_CATEGORIES.includes(stepKey)) {
            const slotNodes = stepNodes.filter(item => item.type === 'Slot');
            if (slotNodes.length > 0) {
                ordered.push({ type: 'MergedCategory', category: stepDef.category, step: stepKey, id: `merged-${stepKey}`, title: titleOf(stepKey), items: slotNodes });
            }
            for (const item of stepNodes.filter(i => i.type === 'Input')) ordered.push({ ...item, category: stepDef.category, step: stepKey });
            continue;
        }

        const visitedGroups = new Set<string>();
        for (const item of stepNodes) {
            if (item.type === 'Slot' && item.node.slotIndex !== undefined) {
                const baseName = baseNameOf(item);
                if (visitedGroups.has(baseName)) continue;
                visitedGroups.add(baseName);
                const groupItems = stepNodes.filter(i => i.type === 'Slot' && baseNameOf(i) === baseName);
                ordered.push({ type: 'Group', id: baseName, items: groupItems, category: stepDef.category, step: stepKey });
            } else {
                ordered.push({ ...item, category: stepDef.category, step: stepKey });
            }
        }
    }
    return ordered;
}

export { getItemUniqueId };
