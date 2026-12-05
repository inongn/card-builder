/* eslint-disable @typescript-eslint/no-explicit-any -- options are data-driven library nodes with open shapes */
import type { Character, TreeNode } from '../../engine/build';
import { isPrerequisiteMet } from '../../engine/sheet';
import { isNodeConditionMet } from './nodes';
import type { RenderableItem } from './nodes';
import { canMatchChoicesToSlots, getSlotAllowedMap } from './slotMatching';
import type { GetSlotOptions } from './slotMatching';
import { categorizeNode } from './steps';

/** A library option as the builder lists it: an open-shaped data node. */
export type Opt = Record<string, any>;
export type GetProperty = ((id: string) => Opt | null | undefined) | undefined;
type Translate = (key: string, fallback?: string) => string;

const nameOf = (o: Opt): string => o.displayName || o.name || '';
const byName = (a: Opt, b: Opt): number => nameOf(a).localeCompare(nameOf(b));

// ---------------------------------------------------------------------------
// Option predicates
// ---------------------------------------------------------------------------

export function isSpell(node: Opt | null | undefined): boolean {
    if (!node) return false;
    const tags = Array.isArray(node.tags) ? node.tags : (node.tags ? [node.tags] : []);
    return tags.some((t: unknown) => {
        const lower = String(t).toLowerCase();
        return lower === 'cantrip' || lower === 'spell' || /^level\d+spell$/i.test(lower) || lower.endsWith('spell');
    });
}

export function getSpellLevel(opt: Opt | null | undefined): number {
    const tags = opt?.tags || [];
    if (tags.includes('cantrip')) return 0;
    for (let i = 1; i <= 9; i++) {
        if (tags.includes(`level${i}Spell`)) return i;
    }
    return 99;
}

/** Shield, as the options pane orders and groups equipment. */
export const isShield = (opt: Opt): boolean => {
    const tags = opt.tags || [];
    const category = (opt.variables?.category || '').toLowerCase();
    return tags.includes('shieldEquipment') || category === 'shield';
};

export const isUnarmored = (opt: Opt): boolean => opt.id === 'unarmored' || (opt.tags || []).includes('unarmored');

/** `simple-melee`, `martial-ranged`, `simple`, ... for weapons; null for anything else (and shields). */
function armamentCategory(opt: Opt, isShieldFn: (o: Opt) => boolean): string | null {
    if (isShieldFn(opt)) return null;

    const tags = opt.tags || [];
    const vars = opt.variables || {};
    const category = (vars.category || '').toLowerCase();
    const classification = (vars.classification || '').toLowerCase();

    const isWep = vars.classification || vars.damageRoll || tags.includes('martial') || tags.includes('simple');
    if (!isWep) return null;

    let cat = '';
    if (category === 'simple' || tags.includes('simple')) cat = 'simple';
    else if (category === 'martial' || tags.includes('martial')) cat = 'martial';

    let cls = '';
    if (classification === 'melee' || classification === 'thrown' || classification === 'finesse' || tags.includes('melee')) cls = 'melee';
    else if (classification === 'ranged' || tags.includes('ranged')) cls = 'ranged';

    if (cat && cls) return `${cat}-${cls}`;
    if (cat) return cat;
    return null;
}

/** Equipment group an option falls under in the options pane headers. */
export function equipmentCategory(opt: Opt): string | null {
    if (isUnarmored(opt)) return 'unarmored';
    const tags = opt.tags || [];
    if (tags.includes('lightArmor')) return 'light';
    if (tags.includes('mediumArmor')) return 'medium';
    if (tags.includes('heavyArmor')) return 'heavy';
    const armCat = armamentCategory(opt, isShield);
    if (armCat) return armCat;
    if (isShield(opt)) return 'shield';
    return null;
}

function armorCategory(opt: Opt): string | null {
    if (isUnarmored(opt)) return null;
    const tags = opt.tags || [];
    if (tags.includes('lightArmor')) return 'light';
    if (tags.includes('mediumArmor')) return 'medium';
    if (tags.includes('heavyArmor')) return 'heavy';
    return null;
}

// ---------------------------------------------------------------------------
// Options of a single slot or group
// ---------------------------------------------------------------------------

/** Complements an option with its library node (`description`, `tags`, ...) and fills in the requirement fields. */
function completeOption(opt: Opt, getProperty: GetProperty, char: Character): Opt {
    let fullOpt = opt;
    if (!opt.description && getProperty) {
        const full = getProperty(opt.id);
        if (full) fullOpt = { ...opt, ...full, displayName: opt.displayName || opt.name || full.displayName || full.name };
    }
    let requirementText = fullOpt.requirementText;
    let isRequirementMet = fullOpt.isRequirementMet;
    if (requirementText === undefined && (fullOpt.prerequisite || fullOpt.prerequisiteCondition)) {
        const rawPrereq = fullOpt.prerequisite ? String(fullOpt.prerequisite).trim() : null;
        requirementText = rawPrereq
            ? (/^(requires|prerequisite:?)/i.test(rawPrereq) ? rawPrereq : `Requires ${rawPrereq}`)
            : 'Prerequisites required';
        isRequirementMet = fullOpt.prerequisiteCondition ? isPrerequisiteMet(char, fullOpt.prerequisiteCondition) : true;
    }
    return {
        ...fullOpt,
        requirementText,
        isRequirementMet,
        disabledReason: fullOpt.disabledReason || (requirementText && !isRequirementMet ? requirementText : null),
    };
}

/**
 * Options of a Slot or Group item, completed and ordered for display. The current selections are kept in the
 * list (so they can be deselected) even when the slot no longer offers them.
 */
export function slotItemOptions(
    item: { type?: string; node?: TreeNode; items?: RenderableItem[] },
    getSlotOptions: GetSlotOptions | undefined,
    getProperty: GetProperty,
    char: Character,
): Opt[] {
    const node = item.type === 'Slot' ? item.node! : item.items![0].node;
    const opts = getSlotOptions ? getSlotOptions(node) : [];

    const filledNodes = item.type === 'Slot' ? [item.node!] : item.items!.map(i => i.node);
    for (const n of filledNodes) {
        const currentFilled = n.filled;
        if (currentFilled && !opts.some(o => o.id === currentFilled.id)) {
            opts.push({ ...currentFilled, displayName: currentFilled.displayName || currentFilled.name });
        }
    }

    const resolved = opts.map(opt => completeOption(opt, getProperty, char));

    if (resolved.some(isSpell)) {
        return resolved.filter(isSpell).sort((a, b) => getSpellLevel(a) - getSpellLevel(b) || byName(a, b));
    }

    const hasArmament = resolved.some(opt => isShield(opt) || armamentCategory(opt, isShield) !== null);
    const hasArmor = resolved.some(opt => isUnarmored(opt) || armorCategory(opt) !== null);
    if (hasArmament || hasArmor) {
        const sortValue = (opt: Opt): number => {
            const arm = armamentCategory(opt, isShield);
            const armo = armorCategory(opt);
            if (isUnarmored(opt)) return 1;
            if (isShield(opt)) return 2;
            if (arm === 'simple-melee') return 3;
            if (arm === 'simple-ranged') return 4;
            if (arm === 'martial-melee') return 5;
            if (arm === 'martial-ranged') return 6;
            if (armo === 'light') return 7;
            if (armo === 'medium') return 8;
            if (armo === 'heavy') return 9;
            return 99;
        };
        return [...resolved].sort((a, b) => sortValue(a) - sortValue(b) || byName(a, b));
    }

    return [...resolved].sort(byName);
}

// ---------------------------------------------------------------------------
// Section headers of the options pane
// ---------------------------------------------------------------------------

export type OptionRow = { kind: 'header'; key: string; title: string } | { kind: 'option'; option: Opt };

const SPELL_LEVEL_KEYS = ['cantrips', 'spellsLevel1', 'spellsLevel2', 'spellsLevel3', 'spellsLevel4', 'spellsLevel5', 'spellsLevel6', 'spellsLevel7', 'spellsLevel8', 'spellsLevel9'];
const SPELL_LEVEL_DEFAULTS = ['Cantrips', '1st Level Spells', '2nd Level Spells', '3rd Level Spells', '4th Level Spells', '5th Level Spells', '6th Level Spells', '7th Level Spells', '8th Level Spells', '9th Level Spells'];

/** Interleaves section headers into an ordered option list: spell levels, feat kinds, class option kinds or equipment kinds. */
export function sectionOptions(options: readonly Opt[], t: Translate): OptionRow[] {
    const rows: OptionRow[] = [];
    const plain = (list: readonly Opt[]): OptionRow[] => list.map(option => ({ kind: 'option', option }));

    /** Header whenever the category changes (only when more than one category is present). */
    const byCategory = (categoryOf: (o: Opt) => string | null, keyPrefix: string, titleOf: (cat: string) => string | undefined): OptionRow[] => {
        const showHeaders = new Set(options.map(categoryOf).filter(Boolean)).size > 1;
        let current: string | null = null;
        for (const option of options) {
            const cat = categoryOf(option);
            if (cat && cat !== current) {
                current = cat;
                const title = showHeaders ? titleOf(cat) : undefined;
                if (title) rows.push({ kind: 'header', key: `${keyPrefix}-${cat}`, title });
            }
            rows.push({ kind: 'option', option });
        }
        return rows;
    };

    if (options.some(isSpell)) {
        const spells = options.filter(isSpell);
        const showHeaders = new Set(spells.map(getSpellLevel)).size > 1;
        let currentLvl = -1;
        for (const option of spells) {
            const lvl = getSpellLevel(option);
            if (lvl !== currentLvl) {
                currentLvl = lvl;
                if (showHeaders) {
                    const title = lvl < SPELL_LEVEL_KEYS.length
                        ? t(`builder.${SPELL_LEVEL_KEYS[lvl]}`, SPELL_LEVEL_DEFAULTS[lvl])
                        : `${t('builder.level', 'Level')} ${lvl} ${t('builder.steps.spellcasting', 'Spells')}`;
                    rows.push({ kind: 'header', key: `lvl-header-${lvl}`, title });
                }
            }
            rows.push({ kind: 'option', option });
        }
        return rows;
    }

    if (options.some(opt => {
        const tags = opt.tags || [];
        return tags.some((tag: string) => tag.includes('Feat') || tag === 'feat') || tags.includes('fightingStyle') || opt.id === 'blessedWarrior' || opt.id === 'druidicWarrior' || opt.id === 'arcaneWarrior';
    })) {
        return byCategory(opt => {
            const tags = opt.tags || [];
            if (tags.includes('fightingStyle') || opt.id === 'blessedWarrior' || opt.id === 'druidicWarrior' || opt.id === 'arcaneWarrior') return t('builder.fightingStyles', 'Fighting Styles');
            if (tags.includes('feat')) return t('builder.steps.feats', 'Feats');
            return null;
        }, 'feat-header', cat => cat);
    }

    const CLASS_OPTION_TAGS: Array<[string, string, string]> = [
        ['primalOrder', 'classOptionPrimalOrder', 'Primal Order Options'],
        ['lunarWildShape', 'classOptionLunarWildShape', 'Lunar Wild Shape Options'],
        ['elementalFury', 'classOptionElementalFury', 'Elemental Fury Options'],
        ['circleLand', 'classOptionLandTypes', 'Land Types'],
        ['blessedStrikes', 'classOptionBlessedStrikes', 'Blessed Strikes Options'],
        ['divineOrder', 'classOptionDivineOrder', 'Divine Order Options'],
        ['elementalAffinity', 'classOptionElementalAffinity', 'Elemental Affinity Options'],
        ['metamagic', 'classOptionMetamagic', 'Metamagic Options'],
        ['eldritchInvocation', 'classOptionEldritchInvocation', 'Eldritch Invocation Options'],
        ['vestigeType', 'classOptionVestige', 'Vestige Options'],
        ['psionicDiscipline', 'classOptionPsionicDiscipline', 'Psionic Disciplines'],
    ];
    if (options.some(opt => {
        const tags = opt.tags || [];
        return tags.includes('circleLand') || tags.includes('elementalFury') || tags.includes('primalOrder') || tags.includes('divineOrder') || tags.includes('blessedStrikes') || tags.includes('elementalAffinity') || tags.includes('metamagic') || tags.includes('vestigeType') || tags.includes('eldritchInvocation') || tags.includes('psionicDiscipline') || tags.includes('lunarWildShape');
    })) {
        return byCategory(opt => {
            const tags = opt.tags || [];
            const hit = CLASS_OPTION_TAGS.find(([tag]) => tags.includes(tag));
            return hit ? t(`builder.${hit[1]}`, hit[2]) : null;
        }, 'feat-header', cat => cat);
    }

    if (options.some(opt => equipmentCategory(opt) !== null)) {
        const headers: Record<string, string> = {
            unarmored: t('builder.unarmored', 'Unarmored'),
            light: t('builder.lightArmor', 'Light Armor'),
            medium: t('builder.mediumArmor', 'Medium Armor'),
            heavy: t('builder.heavyArmor', 'Heavy Armor'),
            'simple-melee': t('builder.simpleMelee', 'Simple Melee Weapons'),
            'simple-ranged': t('builder.simpleRanged', 'Simple Ranged Weapons'),
            'martial-melee': t('builder.martialMelee', 'Martial Melee Weapons'),
            'martial-ranged': t('builder.martialRanged', 'Martial Ranged Weapons'),
            shield: t('builder.shields', 'Shields'),
        };
        return byCategory(equipmentCategory, 'equip-header', cat => headers[cat]);
    }

    return plain(options);
}

// ---------------------------------------------------------------------------
// Merged steps: aggregated options over several slots
// ---------------------------------------------------------------------------

/** Sorts the aggregated options of a merged step: by spell level, feat kind, class option kind, equipment kind, or name. */
export function sortCategoryOptions(opts: Opt[], getProperty: GetProperty): Opt[] {
    const resolved = opts.map(opt => {
        if (!opt.description && getProperty) {
            const full = getProperty(opt.id);
            if (full) return { ...opt, ...full, displayName: opt.displayName || opt.name || full.displayName || full.name };
        }
        return opt;
    });

    if (resolved.some(isSpell)) {
        return resolved.filter(isSpell).sort((a, b) => getSpellLevel(a) - getSpellLevel(b) || byName(a, b));
    }

    const isFightingStyle = (opt: Opt): boolean => (opt.tags || []).includes('fightingStyle') || opt.id === 'blessedWarrior' || opt.id === 'druidicWarrior' || opt.id === 'arcaneWarrior';

    if (resolved.some(opt => (opt.tags || []).some((t: string) => t.includes('feat') || t === 'fightingStyle') || isFightingStyle(opt))) {
        const featCategory = (opt: Opt): number => (isFightingStyle(opt) ? 0 : (opt.tags || []).includes('feat') ? 1 : 99);
        return [...resolved].sort((a, b) => featCategory(a) - featCategory(b) || byName(a, b));
    }

    const CLASS_OPTION_TAGS = ['landType', 'elementalFury', 'primalOrder', 'divineOrder', 'blessedStrikes', 'elementalAffinity', 'metamagic', 'eldritchInvocation', 'vestigeType', 'lunarWildShape'];
    if (resolved.some(opt => CLASS_OPTION_TAGS.some(tag => (opt.tags || []).includes(tag)))) {
        const classOptionCategory = (opt: Opt): number => {
            const tags = opt.tags || [];
            if (tags.includes('primalOrder') || tags.includes('divineOrder') || tags.includes('metamagic') || tags.includes('eldritchInvocation')) return 1;
            if (tags.includes('elementalFury') || tags.includes('blessedStrikes') || tags.includes('elementalAffinity')) return 2;
            return 3;
        };
        return [...resolved].sort((a, b) => classOptionCategory(a) - classOptionCategory(b) || byName(a, b));
    }

    // Merged equipment steps order unarmored, armor, weapons, shields (shields last, unlike single slots).
    const isShieldTag = (opt: Opt): boolean => (opt.tags || []).includes('shield') || (opt.tags || []).includes('shieldEquipment') || opt.id === 'shieldEquipment';
    const mergedEquipmentCategory = (opt: Opt): string | null => {
        if ((opt.tags || []).includes('unarmored') || opt.id === 'unarmored') return 'unarmored';
        const tags = opt.tags || [];
        if (tags.includes('lightArmor')) return 'light';
        if (tags.includes('mediumArmor')) return 'medium';
        if (tags.includes('heavyArmor')) return 'heavy';
        const arm = armamentCategory(opt, isShieldTag);
        if (arm) return arm;
        if (isShieldTag(opt)) return 'shield';
        return null;
    };
    if (resolved.some(opt => mergedEquipmentCategory(opt) !== null)) {
        const order: Record<string, number> = { unarmored: 1, light: 2, medium: 3, heavy: 4, 'simple-melee': 5, 'simple-ranged': 6, 'martial-melee': 7, 'martial-ranged': 8, shield: 9 };
        const value = (opt: Opt): number => order[mergedEquipmentCategory(opt) ?? ''] ?? 99;
        return [...resolved].sort((a, b) => value(a) - value(b) || byName(a, b));
    }

    return [...resolved].sort(byName);
}

/** Whether a node that is not a choice (granted by some feature) counts as an option of the step. */
export function isValidHardcodedOption(node: Opt | null | undefined, categoryKey: string): boolean {
    if (!node) return false;

    const nodeType = (node.type || '').toLowerCase();
    if (nodeType === 'slot' || nodeType === 'input' || nodeType === 'resource' || nodeType === 'attribute') return false;
    if (nodeType === 'effect' && !['skills', 'expertise', 'tools', 'saves'].includes(categoryKey)) return false;

    const nodeId = String(node.id || node.name || '').toLowerCase();
    const tags = new Set<string>((node.tags || []).map((t: unknown) => String(t).toLowerCase()));
    const target = String(node.target || '').toLowerCase();

    // Generic features, slots and resources are not options.
    if (nodeId.includes('slot') || nodeId.includes('spellcasting') || nodeId.includes('hitdie') || nodeId.includes('classname') || nodeId.includes('weaponproficiency') || nodeId.includes('training') || nodeId.includes('breathweapon') || nodeId.includes('mastery') || nodeId.includes('unarmed')) {
        return false;
    }

    if (categoryKey === 'spellcasting') return isSpell(node);
    if (categoryKey === 'skills') return tags.has('skillproficiency') || target.startsWith('skills.') || nodeId.endsWith('proficiency');
    if (categoryKey === 'expertise') return tags.has('skillexpertise') || nodeId.endsWith('expertise');
    if (categoryKey === 'tools') return tags.has('tool') || tags.has('toolproficiency') || target === 'attributes.tools' || nodeId.endsWith('tools') || nodeId.endsWith('kit');
    if (categoryKey === 'feats') return tags.has('feat') || tags.has('originfeat') || tags.has('generalfeat') || tags.has('fightingstyle') || tags.has('epicboon');
    if (categoryKey === 'saves') return tags.has('saveproficiency') || tags.has('savingthrow') || target.includes('save');

    if (nodeType === 'folder' && !tags.has('feat') && !tags.has('originfeat') && !tags.has('generalfeat') && !tags.has('fightingstyle')) return false;
    return true;
}

/** Nodes of the step that the character gets without choosing (granted by other selections), with their source. */
export function getMergedCategoryHardcodedNodes(tree: TreeNode | null, char: Character, stepKey: string): Opt[] {
    if (!tree) return [];

    const filledSlotPropertyIds = new Set<string>();
    const collectFilledSlotIds = (node: TreeNode): void => {
        if (!isNodeConditionMet(node, char)) return;
        if (node.type === 'Slot' && node.filled?.id) filledSlotPropertyIds.add(node.filled.id);
        node.children?.forEach(collectFilledSlotIds);
    };
    collectFilledSlotIds(tree);

    const hardcodedNodes: Opt[] = [];
    const seenIds = new Set<string>();

    const sourceOf = (ancestors: TreeNode[]): { source: string; sourceId: string } | null => {
        for (let i = ancestors.length - 1; i >= 0; i--) {
            const a = ancestors[i];
            if (a.type === 'Slot' && a.filled?.name) return { source: (a.filled.displayName || a.filled.name) as string, sourceId: a.filled.id };
            if (a.id !== 'base' && a.name && a.type !== 'Folder') return { source: (a.displayName || a.name) as string, sourceId: a.id };
        }
        return null;
    };

    const traverse = (node: TreeNode, ancestors: TreeNode[]): void => {
        if (!isNodeConditionMet(node, char)) return;

        // A slot of this step that is filled holds a user choice, not a granted feature: do not look inside.
        if (node.type === 'Slot' && node.filled && categorizeNode(node) === stepKey) return;

        const nodeId = node.id || node.name;
        if (nodeId && !filledSlotPropertyIds.has(nodeId) && !seenIds.has(nodeId) && isValidHardcodedOption(node, stepKey) && categorizeNode({ type: node.type, node }) === stepKey) {
            seenIds.add(nodeId);
            const sourceInfo = sourceOf(ancestors);
            const sourceName = (node.source as string | undefined) || sourceInfo?.source;
            const sourceId = (node.sourceId as string | undefined) || sourceInfo?.sourceId;
            hardcodedNodes.push({ ...node, source: sourceName, sourceId, sourceText: sourceName ? `From ${sourceName}` : 'Referenced' });
        }

        node.children?.forEach(child => traverse(child, [...ancestors, node]));
    };

    traverse(tree, []);
    return hardcodedNodes;
}

/**
 * One entry per option offered by any of the step's slots (plus the granted ones), with whether it is selected,
 * granted, and whether picking it is still possible given the other slots.
 */
export function aggregateCategoryOptions(
    slotItems: readonly RenderableItem[] = [],
    getSlotOptions: GetSlotOptions | undefined,
    getProperty: GetProperty,
    hardcodedNodes: readonly Opt[] = [],
    char: Character,
): Opt[] {
    if ((!slotItems || slotItems.length === 0) && (!hardcodedNodes || hardcodedNodes.length === 0)) return [];

    const optMap = new Map<string, { option: Opt; candidateSlotItems: RenderableItem[]; filledSlotItem: RenderableItem | null; isHardcoded: boolean }>();
    const hardcodedOptionIds = new Set<string>();

    const formatReqText = (prereq: unknown): string | null => {
        if (!prereq) return null;
        const raw = String(prereq).trim();
        return /^(requires|prerequisite:?)/i.test(raw) ? raw : `Requires ${raw}`;
    };

    for (const slotItem of slotItems || []) {
        const slotNode = slotItem.node;
        let opts: Opt[] = getSlotOptions ? getSlotOptions(slotNode) : [];
        if (!opts) opts = [];

        // Options whose node conditions fail are not offered.
        opts = opts.filter(opt => isNodeConditionMet(opt as any, char));

        const currentFilled = slotNode.filled;
        if (currentFilled && !opts.some(o => o.id === currentFilled.id)) {
            opts = [...opts, { ...currentFilled, displayName: currentFilled.displayName || currentFilled.name }];
        }

        for (const opt of opts) {
            let fullOpt = opt;
            if (!fullOpt.tags && getProperty) {
                const fetched = getProperty(opt.id);
                if (fetched) fullOpt = { ...opt, ...fetched };
            }

            if (!isNodeConditionMet(fullOpt as any, char)) continue;

            let requirementText = opt.requirementText;
            let isRequirementMet = opt.isRequirementMet;
            if (requirementText === undefined && (fullOpt.prerequisite || fullOpt.prerequisiteCondition)) {
                requirementText = formatReqText(fullOpt.prerequisite) || 'Prerequisites required';
                isRequirementMet = fullOpt.prerequisiteCondition && char ? isPrerequisiteMet(char, fullOpt.prerequisiteCondition) : true;
            }

            if (!optMap.has(opt.id)) {
                optMap.set(opt.id, {
                    option: { ...fullOpt, displayName: fullOpt.displayName || fullOpt.name, requirementText, isRequirementMet },
                    candidateSlotItems: [],
                    filledSlotItem: null,
                    isHardcoded: false,
                });
            }

            const entry = optMap.get(opt.id)!;
            if (!entry.candidateSlotItems.some(s => JSON.stringify(s.logicalPath) === JSON.stringify(slotItem.logicalPath))) entry.candidateSlotItems.push(slotItem);
            if (slotNode.filled?.id === opt.id) entry.filledSlotItem = slotItem;
        }
    }

    for (const hNode of hardcodedNodes || []) {
        if (!isNodeConditionMet(hNode as any, char)) continue;

        const hId = hNode.id || hNode.name;
        if (!hId) continue;
        hardcodedOptionIds.add(hId);

        let fullOpt = hNode;
        if (getProperty) {
            const fetched = getProperty(hId);
            if (fetched) fullOpt = { ...hNode, ...fetched };
        }
        if (!isNodeConditionMet(fullOpt as any, char)) continue;

        const source = hNode.source || fullOpt.source;
        const sourceId = hNode.sourceId || fullOpt.sourceId;
        const sourceText = hNode.sourceText || fullOpt.sourceText || (source ? `From ${source}` : 'Referenced');

        const existing = optMap.get(hId);
        if (!existing) {
            optMap.set(hId, {
                option: { ...fullOpt, displayName: fullOpt.displayName || fullOpt.name, source, sourceId, sourceText },
                candidateSlotItems: [],
                filledSlotItem: null,
                isHardcoded: true,
            });
        } else {
            existing.isHardcoded = true;
            existing.option = {
                ...existing.option,
                ...fullOpt,
                displayName: fullOpt.displayName || fullOpt.name || existing.option.displayName || existing.option.name,
                source: source || existing.option.source,
                sourceId: sourceId || existing.option.sourceId,
                sourceText: sourceText || existing.option.sourceText,
            };
        }
    }

    const slotAllowedMap = getSlotAllowedMap(slotItems || [], optMap, getSlotOptions, char);
    const currentChoiceIds = (slotItems || []).map(s => s.node.filled?.id).filter((id): id is string => Boolean(id) && !hardcodedOptionIds.has(id as string));

    const aggregated = Array.from(optMap.values()).map(entry => {
        if (entry.isHardcoded) {
            return {
                ...entry.option,
                isSelected: true,
                isDisabled: true,
                isHardcoded: true,
                source: entry.option.source,
                sourceId: entry.option.sourceId,
                sourceText: entry.option.sourceText || (entry.option.source ? `From ${entry.option.source}` : 'Referenced'),
                disabledReason: entry.option.sourceText || (entry.option.source ? `From ${entry.option.source}` : 'Referenced'),
                filledSlotPath: null,
                candidateSlotItems: entry.candidateSlotItems,
            };
        }

        const isSelected = !!entry.filledSlotItem;
        const testChoices = isSelected ? currentChoiceIds : [...currentChoiceIds, entry.option.id];
        const isNotSlotMatchable = !isSelected && !canMatchChoicesToSlots(testChoices, slotItems || [], slotAllowedMap);
        const isDisabled = !!entry.option.isDisabled || isNotSlotMatchable;

        return {
            ...entry.option,
            isSelected,
            isDisabled,
            isHardcoded: false,
            requirementText: entry.option.requirementText,
            isRequirementMet: entry.option.isRequirementMet,
            disabledReason: entry.option.disabledReason || (entry.option.requirementText && !entry.option.isRequirementMet ? entry.option.requirementText : null),
            filledSlotPath: entry.filledSlotItem ? entry.filledSlotItem.logicalPath : null,
            candidateSlotItems: entry.candidateSlotItems,
        };
    });

    return sortCategoryOptions(aggregated, getProperty);
}
