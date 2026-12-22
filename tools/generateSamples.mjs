/**
 * Generator script: builds fully-filled level-8 sample characters
 * by running the actual CharacterBuilder engine.
 * 
 * Outputs: src/data/sampleCharacters.json
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { compileData } from './data-compiler/index.ts';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// ─── Shim browser APIs ────────────────────────────────────────────────────────

global.fetch = async (url) => {
    const filePath = resolve(root, 'public', url.replace(/^\//, ''));
    const text = readFileSync(filePath, 'utf8');
    return { ok: true, json: async () => JSON.parse(text), text: async () => text };
};
global.console = console;

// ─── Import engine ────────────────────────────────────────────────────────────

const { createDriver } = await import('./lib/sessionDriver.mjs');

const { collectRenderableNodes } = await import('../src/features/builder/nodes.ts');
const { categorizeNode, isBuilderComplete } = await import('../src/features/builder/steps.ts');
const { slotTagExpression } = await import('../src/engine/build/slots.ts');
const { getPreferencesForStep } = await import('../src/features/builder/autoPick.ts');
const { getPresetForCharacter } = await import('../src/features/builder/autoPickPresets.ts');

// ─── Load portraits metadata ──────────────────────────────────────────────────

const portraitsMetadataPath = resolve(root, 'public/portraits/metadata.json');
const portraitsMetadata = existsSync(portraitsMetadataPath)
    ? JSON.parse(readFileSync(portraitsMetadataPath, 'utf8'))
    : [];

// Track which portrait filenames have been used per class+species combo
const usedPortraitFilenames = new Set();

/**
 * Pick a portrait path for a character by class, species, and subclass.
 * Prioritises class+subclass+species match, then class+species match. Cycles through to avoid repeats.
 */
/**
 * Pick a headshot portrait path based directly on the subclass ID.
 * Targets files inside public/subclass_headshot/
 */
function pickPortrait(subcId) {
    if (!subcId) return '';

    // Normalize subclass ID to lowercase without spaces, underscores, or special characters
    const cleanSubc = subcId.toLowerCase().replace(/[^a-z0-9]/g, '');

    const headshotDir = resolve(root, 'public', 'subclass_headshot');

    if (!existsSync(headshotDir)) return '';

    const files = readdirSync(headshotDir).sort();

    // Find matching image file prioritizing .webp over other extensions
    let match = files.find(file => {
        const ext = file.substring(file.lastIndexOf('.')).toLowerCase();
        const nameWithoutExt = file.substring(0, file.lastIndexOf('.')).toLowerCase().replace(/[^a-z0-9]/g, '');
        return nameWithoutExt === cleanSubc && ext === '.webp';
    });

    if (!match) {
        match = files.find(file => {
            const nameWithoutExt = file.substring(0, file.lastIndexOf('.')).toLowerCase().replace(/[^a-z0-9]/g, '');
            return nameWithoutExt === cleanSubc;
        });
    }

    return match ? `subclass_headshot/${match}` : '';
}

// ─── Load DB ──────────────────────────────────────────────────────────────────

const db = compileData({ root }).db;
const driver = createDriver(db);
const library = driver.library;
console.log(`Loaded ${library.properties.size} properties`);


// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Every visible, unfilled Slot of the tree as `{ node, path }`, in tree order. Uses the same traversal as the UI and
 * the audit (`collectRenderableNodes`), so quantity-expanded and nested slots are included.
 */
function findUnfilledSlots(builder) {
    return collectRenderableNodes(builder.propertyTree, builder.characterData)
        .filter(item => item.type === 'Slot' && !item.node.filled)
        .map(item => ({ node: item.node, path: item.logicalPath.slice(1) })); // recipe paths omit the root
}

/** Navigate the tree by logical path, returning the node (or null) */
function navigatePath(root, path) {
    let current = root;
    for (const step of path) {
        if (!current?.children) return null;
        current = current.children.find(c => c.id === step.id && c.slotIndex === step.slotIndex);
        if (!current) return null;
    }
    return current;
}

/**
 * Fill a slot by its logical path using the applyRecipe mechanism.
 * We use builder.applyRecipe to replay + add, which is the safest approach.
 */
function fillSlotByPath(builder, logicalPath, propertyId) {
    const recipe = builder.getRecipe();
    // Add this slot to the recipe
    recipe.slots.push({ path: logicalPath, propertyId });
    builder.applyRecipe(recipe);
}

/**
 * The options the builder offers for a slot (engine `getSlotOptions`: conditions, prerequisites and options already
 * granted elsewhere applied), minus disabled and hardcoded ones.
 */
function getOptions(builder, slotNode) {
    return builder.session.getSlotOptions(slotNode).filter(o => !o.isDisabled && !o.isHardcoded);
}

/** First preferred option that is available, else the first available option (library order, deterministic). */
function pickOption(options, existingIds, prefer = []) {
    for (const pref of prefer) {
        const match = options.find(o => o.id === pref);
        if (match && !existingIds.has(match.id)) return match;
    }
    return options.find(o => !existingIds.has(o.id)) ?? options[0] ?? null;
}

/** Collect all currently active or filled propertyIds in the entire tree */
function collectActivePropertyIds(node, results = new Set()) {
    if (!node || node.visible === false) return results;
    if (node.propertyId) results.add(node.propertyId);
    if (node.id && node.type !== 'Slot') results.add(node.id);
    if (node.children) {
        for (const child of node.children) {
            collectActivePropertyIds(child, results);
        }
    }
    return results;
}

/**
 * Auto-fill all available unfilled slots in the builder.
 * Repeats until no more slots can be filled (some slots only appear after others are filled).
 * 
 * @param {CharacterBuilder} builder
 * @param {Object} preferences - { slotId: propertyId } or { [slotIdPattern]: propertyId[] }
 * @param {number} maxPasses
 */
function autoFill(builder, preferences = {}, maxFills = 400) {
    let totalFilled = 0;
    // Fixpoint: fill one slot, re-read the tree (a fill can reveal nested slots or change the options of others),
    // repeat until no unfilled slot has a selectable option.
    while (totalFilled < maxFills) {
        const existingIds = collectActivePropertyIds(builder.propertyTree);
        let progressed = false;
        for (const { node, path } of findUnfilledSlots(builder)) {
            const options = getOptions(builder, node);
            if (options.length === 0) continue;

            // Check if this slot id or name has a preference
            const slotId = node.id || '';
            const slotNameCamel = (node.name || '').replace(/(?:^\w|[A-Z]|\b\w)/g, (letter, index) => index === 0 ? letter.toLowerCase() : letter.toUpperCase()).replace(/\s+/g, '');
            let preferList = preferences[slotId] || preferences[node.name] || preferences[slotNameCamel] || preferences['*'] || [];
            if (!Array.isArray(preferList)) preferList = [preferList];

            // Dynamic theme/synergy additions to preferList
            const classKey = builder.characterData.meta?.class?.toLowerCase() || '';
            if (node.target && (node.target.includes('cantrip') || node.target.includes('spell') || node.target.includes('Spell'))) {
                const classSpells = {
                    barbarian: [],
                    bard: ['viciousMockery', 'prestidigitation', 'healingWord', 'cureWounds', 'invisibility', 'shatter', 'suggestion', 'disguiseSelf', 'thunderwave', 'detectMagic', 'holdPerson', 'silence', 'mirrorImage', 'compulsion'],
                    cleric: ['guidance', 'sacredFlame', 'bless', 'healingWord', 'cureWounds', 'spiritualWeapon', 'spiritGuardians', 'revivify', 'guidingBolt', 'inflictWounds', 'holdPerson', 'lesserRestoration', 'aid'],
                    druid: ['shillelagh', 'guidance', 'produceFlame', 'entangle', 'healingWord', 'spikeGrowth', 'passWithoutTrace', 'callLightning', 'thunderwave', 'fogCloud', 'barkskin', 'heatMetal'],
                    wizard: ['fireBolt', 'prestidigitation', 'mageHand', 'shield', 'mageArmor', 'magicMissile', 'mistyStep', 'fireball', 'mirrorImage', 'counterspell', 'detectMagic', 'thunderwave', 'shatter', 'web'],
                    sorcerer: ['fireBolt', 'mindSliver', 'prestidigitation', 'shield', 'magicMissile', 'scorchingRay', 'mistyStep', 'fireball', 'haste', 'web', 'shatter'],
                    warlock: ['eldritchBlast', 'prestidigitation', 'hex', 'hellishRebuke', 'mistyStep', 'shatter', 'hungerOfHadar', 'armorOfAgathys', 'holdPerson'],
                    paladin: ['bless', 'heroism', 'cureWounds', 'shieldOfFaith', 'thunderousSmite', 'wrathfulSmite'],
                    ranger: ['huntersMark', 'goodberry', 'longstrider', 'passWithoutTrace', 'fogCloud', 'cureWounds'],
                    psion: ['mindSliver', 'telekineticFling', 'mageHand', 'shield', 'mageArmor', 'mindSpike', 'dissonantWhispers', 'detectThoughts', 'levitate', 'mistyStep', 'shatter', 'holdPerson', 'invisibility', 'fly', 'haste', 'hypnoticPattern', 'telekinesis', 'dimensionDoor']
                };
                const spells = classSpells[classKey] || [];
                preferList = [...preferList, ...spells];
            } else if (node.target && (node.target.includes('proficiency') || node.target.includes('Proficiency') || node.target.includes('skill') || node.target.includes('Skill'))) {
                const classSkills = {
                    barbarian: ['athleticsProficiency', 'intimidationProficiency', 'survivalProficiency', 'perceptionProficiency'],
                    bard: ['performanceProficiency', 'persuasionProficiency', 'deceptionProficiency', 'insightProficiency', 'acrobaticsProficiency'],
                    cleric: ['insightProficiency', 'religionProficiency', 'medicineProficiency', 'historyProficiency'],
                    druid: ['natureProficiency', 'survivalProficiency', 'animalHandlingProficiency', 'insightProficiency'],
                    fighter: ['athleticsProficiency', 'acrobaticsProficiency', 'intimidationProficiency', 'perceptionProficiency'],
                    monk: ['acrobaticsProficiency', 'athleticsProficiency', 'stealthProficiency', 'insightProficiency'],
                    paladin: ['athleticsProficiency', 'persuasionProficiency', 'religionProficiency', 'insightProficiency'],
                    ranger: ['stealthProficiency', 'survivalProficiency', 'perceptionProficiency', 'natureProficiency'],
                    rogue: ['stealthProficiency', 'sleightOfHandProficiency', 'acrobaticsProficiency', 'perceptionProficiency', 'deceptionProficiency'],
                    sorcerer: ['arcanaProficiency', 'deceptionProficiency', 'persuasionProficiency', 'insightProficiency'],
                    warlock: ['deceptionProficiency', 'intimidationProficiency', 'arcanaProficiency', 'historyProficiency'],
                    wizard: ['arcanaProficiency', 'historyProficiency', 'investigationProficiency', 'religionProficiency'],
                    psion: ['arcanaProficiency', 'historyProficiency', 'insightProficiency', 'investigationProficiency', 'perceptionProficiency', 'persuasionProficiency']
                };
                const skills = classSkills[classKey] || [];
                preferList = [...preferList, ...skills];
            }

            // Presets of the class (and subclass) for the step the slot belongs to.
            const preset = getPresetForCharacter(builder.characterData);
            const step = categorizeNode({ type: 'Slot', node });
            if (preset) {
                // Slot-specific class options of the preset (fightingStyle, maneuvers...) come first, whatever step the slot is in.
                const slotText = `${node.id || ''} ${node.name || ''} ${node.target || ''}`.toLowerCase();
                for (const [key, vals] of Object.entries(preset.classOptions || {})) {
                    if (slotText.includes(key.toLowerCase())) preferList = [...preferList, ...vals];
                }
                const stepPrefs = step
                    ? getPreferencesForStep(preset, step, { node })
                    : [...(preset.skills || []), ...(preset.expertise || []), ...Object.values(preset.classOptions || {}).flat()];
                preferList = [...preferList, ...stepPrefs];
            }

            const chosen = pickOption(options, existingIds, preferList);
            if (!chosen) continue;

            fillSlotByPath(builder, path, chosen.id);
            totalFilled++;
            progressed = true;
            break;
        }
        if (!progressed) break;
    }
    return totalFilled;
}

/**
 * A slot can end up with no selectable option because every candidate was already taken by another free pick
 * (e.g. a class skill choice that duplicates a background or domain proficiency). Free that pick: for each such
 * slot, move one of the candidates held by another filled Slot into it, then let the displaced slot refill.
 * A move is kept only if it reduces the number of unfilled slots; returns the number of moves kept.
 */
function unblockSlots(builder, preferences) {
    let moves = 0;
    for (let guard = 0; guard < 50; guard++) {
        const unfilled = findUnfilledSlots(builder);
        const blocked = unfilled.find(({ node }) => getOptions(builder, node).length === 0 && slotTagExpression(node, builder.characterData));
        if (!blocked) break;
        const expr = slotTagExpression(blocked.node, builder.characterData);
        const candidates = library.library.find(expr).filter(o => !o.isDisabled && !o.isHardcoded).map(o => o.id);
        const base = builder.getRecipe();
        let moved = false;
        for (const cand of candidates) {
            const holder = base.slots.findIndex(sl => sl.propertyId === cand);
            if (holder < 0) continue;
            const trial = structuredClone(base);
            trial.slots.splice(holder, 1);
            trial.slots.push({ path: blocked.path, propertyId: cand });
            builder.applyRecipe(trial);
            autoFill(builder, preferences);
            if (findUnfilledSlots(builder).length < unfilled.length) { moved = true; moves++; break; }
            builder.applyRecipe(base);
        }
        if (!moved) break;
    }
    return moves;
}

// ─── Character definitions ────────────────────────────────────────────────────
// Each entry: { id, name, class, sub, species, level, inputs, prefs }
//   inputs: partial input override {path, value}[]
//   prefs: {slotId: [preferredPropertyId, ...]} - slot fill preferences

const args = process.argv.slice(2);
const levelArg = args.find(a => a.startsWith('--level=') || a.match(/^\d+$/));
let parsedLevel = 8;
if (levelArg) {
    if (levelArg.startsWith('--level=')) {
        parsedLevel = parseInt(levelArg.split('=')[1], 10);
    } else {
        parsedLevel = parseInt(levelArg, 10);
    }
}
const LEVEL = isNaN(parsedLevel) ? 8 : parsedLevel;

const CHARACTERS = [

    // ─── BARBARIAN ────────────────────────────────────────────────────────────

    {
        id: 'sample_barbarian_spiritualGuardian',
        name: 'Grak Ironbone',
        class: 'Barbarian', sub: 'Path of the Spiritual Guardian',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'barbarian', subcId: 'spiritualGuardian',
        str: 9, dex: 3, con: 6, int: 1, wis: 2, cha: 0,
        prefs: {
            barbarianSkillProficiencies: ['athleticsProficiency', 'intimidationProficiency'],
            barbarianSubclass: ['spiritualGuardian'],
        }
    },
    {
        id: 'sample_barbarian_lament',
        name: 'Elara Grieve',
        class: 'Barbarian', sub: 'Path of the Lament',
        species: 'Leonin', background: 'hermit',
        speciesId: 'leonin', classId: 'barbarian', subcId: 'lament',
        str: 8, dex: 3, con: 6, int: 1, wis: 3, cha: 0,
        prefs: {
            barbarianSkillProficiencies: ['survivalProficiency', 'insightProficiency'],
            barbarianSubclass: ['lament'],
        }
    },
    {
        id: 'sample_barbarian_berserker',
        name: 'Riven Steel',
        class: 'Barbarian', sub: 'Path of the Berserker',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'barbarian', subcId: 'berserker',
        str: 9, dex: 4, con: 6, int: 1, wis: 4, cha: 0,
        prefs: {
            barbarianSkillProficiencies: ['athleticsProficiency', 'intimidationProficiency', 'animalHandlingProficiency', 'perceptionProficiency'],
            barbarianSubclass: ['berserker'],
            feat: ['crusher', 'alert'],
            asi: ['str'],
        }
    },
    {
        id: 'sample_barbarian_wildHeart',
        name: 'Vael Pathstride',
        class: 'Barbarian', sub: 'Path of the Wild Heart',
        species: 'Satyr', background: 'guide',
        speciesId: 'satyr', classId: 'barbarian', subcId: 'wildHeart',
        str: 8, dex: 5, con: 5, int: 0, wis: 3, cha: 0,
        prefs: {
            barbarianSkillProficiencies: ['animalHandlingProficiency', 'perceptionProficiency'],
            barbarianSubclass: ['wildHeart'],
        }
    },
    {
        id: 'sample_barbarian_worldTree',
        name: 'Soren Deeproot',
        class: 'Barbarian', sub: 'Path of the World Tree',
        species: 'Elf', background: 'hermit',
        speciesId: 'elf', classId: 'barbarian', subcId: 'worldTree',
        str: 8, dex: 3, con: 8, int: 0, wis: 2, cha: 0,
        prefs: {
            barbarianSkillProficiencies: ['survivalProficiency', 'natureProficiency'],
            barbarianSubclass: ['worldTree'],
        }
    },
    {
        id: 'sample_barbarian_zealot',
        name: 'Kaelin Emberbound',
        class: 'Barbarian', sub: 'Path of the Zealot',
        species: 'Dragonborn', background: 'acolyte',
        speciesId: 'dragonborn', classId: 'barbarian', subcId: 'zealot',
        str: 8, dex: 3, con: 5, int: 0, wis: 3, cha: 2,
        prefs: {
            barbarianSkillProficiencies: ['intimidationProficiency', 'athleticsProficiency'],
            barbarianSubclass: ['zealot'],
        }
    },

    // ─── BARD ─────────────────────────────────────────────────────────────────

    {
        id: 'sample_bard_moon',
        name: 'Lyra Lunaris',
        class: 'Bard', sub: 'College of the Moon',
        species: 'Elf', background: 'hermit',
        speciesId: 'elf', classId: 'bard', subcId: 'moon',
        str: 0, dex: 3, con: 3, int: 3, wis: 3, cha: 8,
        prefs: {
            skillProficiencies: ['perceptionProficiency', 'insightProficiency', 'persuasionProficiency'],
            bardSubclass: ['moon'],
        }
    },
    {
        id: 'sample_bard_spirits',
        name: 'Sable Haunt',
        class: 'Bard', sub: 'College of Spirits',
        species: 'Goliath', background: 'charlatan',
        speciesId: 'goliath', classId: 'bard', subcId: 'spirits',
        str: 0, dex: 3, con: 3, int: 3, wis: 2, cha: 8,
        prefs: {
            skillProficiencies: ['deceptionProficiency', 'insightProficiency', 'historyProficiency'],
            bardSubclass: ['spirits'],
        }
    },
    {
        id: 'sample_bard_dance',
        name: 'Morgan Cadence',
        class: 'Bard', sub: 'Dance',
        species: 'Human', background: 'entertainer',
        speciesId: 'human', classId: 'bard', subcId: 'dance',
        str: 0, dex: 5, con: 3, int: 2, wis: 2, cha: 9,
        prefs: {
            skillProficiencies: ['performanceProficiency', 'acrobaticsProficiency', 'persuasionProficiency'],
            bardSubclass: ['dance'],
        }
    },
    {
        id: 'sample_bard_glamour',
        name: 'Sylvan Whisper',
        class: 'Bard', sub: 'Glamour',
        species: 'Elf', background: 'noble',
        speciesId: 'elf', classId: 'bard', subcId: 'glamour',
        str: 0, dex: 3, con: 3, int: 3, wis: 0, cha: 9,
        prefs: {
            skillProficiencies: ['persuasionProficiency', 'deceptionProficiency', 'performanceProficiency'],
            bardSubclass: ['glamour'],
        }
    },
    {
        id: 'sample_bard_lore',
        name: 'Perrin Quill',
        class: 'Bard', sub: 'Lore',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'bard', subcId: 'lore',
        str: 0, dex: 3, con: 2, int: 4, wis: 3, cha: 6,
        prefs: {
            skillProficiencies: ['arcanaProficiency', 'historyProficiency', 'persuasionProficiency'],
            bardSubclass: ['lore'],
        }
    },
    {
        id: 'sample_bard_valor',
        name: 'Darin Harmon',
        class: 'Bard', sub: 'Valor',
        species: 'Dragonborn', background: 'soldier',
        speciesId: 'dragonborn', classId: 'bard', subcId: 'valor',
        str: 4, dex: 4, con: 3, int: 1, wis: 2, cha: 6,
        prefs: {
            skillProficiencies: ['performanceProficiency', 'persuasionProficiency', 'athleticsProficiency'],
            bardSubclass: ['valor'],
        }
    },

    // ─── CLERIC ───────────────────────────────────────────────────────────────

    {
        id: 'sample_cleric_grave',
        name: 'Soren Elegy',
        class: 'Cleric', sub: 'Grave',
        species: 'Elf', background: 'acolyte',
        speciesId: 'elf', classId: 'cleric', subcId: 'graveDomain',
        str: 1, dex: 3, con: 4, int: 2, wis: 7, cha: 2,
        prefs: {
            clericSkillProficiencies: ['medicineProficiency', 'religionProficiency'],
            clericSubclass: ['graveDomain'],
        }
    },
    {
        id: 'sample_cleric_knowledge',
        name: 'Aryn Codex',
        class: 'Cleric', sub: 'Knowledge',
        species: 'Orc', background: 'sage',
        speciesId: 'orc', classId: 'cleric', subcId: 'knowledgeDomain',
        str: 0, dex: 2, con: 3, int: 5, wis: 7, cha: 2,
        prefs: {
            clericSkillProficiencies: ['historyProficiency', 'arcanaProficiency'],
            clericSubclass: ['knowledgeDomain'],
        }
    },
    {
        id: 'sample_cleric_life',
        name: 'Meryn Haven',
        class: 'Cleric', sub: 'Life',
        species: 'Human', background: 'acolyte',
        speciesId: 'human', classId: 'cleric', subcId: 'lifeDomain',
        str: 2, dex: 1, con: 4, int: 1, wis: 7, cha: 2,
        prefs: {
            clericSkillProficiencies: ['medicineProficiency', 'insightProficiency'],
            clericSubclass: ['lifeDomain'],
            armamentSlot: ['mace', 'shieldEquipment', 'longsword'],
        }
    },
    {
        id: 'sample_cleric_light',
        name: 'Valen Dawn',
        class: 'Cleric', sub: 'Light',
        species: 'Elf', background: 'acolyte',
        speciesId: 'elf', classId: 'cleric', subcId: 'lightDomain',
        str: 0, dex: 3, con: 3, int: 4, wis: 5, cha: 2,
        prefs: {
            clericSkillProficiencies: ['religionProficiency', 'perceptionProficiency'],
            clericSubclass: ['lightDomain'],
        }
    },
    {
        id: 'sample_cleric_trickery',
        name: 'Nyx Veil',
        class: 'Cleric', sub: 'Trickery',
        species: 'Halfling', background: 'charlatan',
        speciesId: 'halfling', classId: 'cleric', subcId: 'trickeryDomain',
        str: 0, dex: 4, con: 3, int: 3, wis: 5, cha: 4,
        prefs: {
            clericSkillProficiencies: ['deceptionProficiency', 'insightProficiency'],
            clericSubclass: ['trickeryDomain'],
        }
    },
    {
        id: 'sample_cleric_war',
        name: 'Dael Ironheart',
        class: 'Cleric', sub: 'War',
        species: 'Tiefling', background: 'soldier',
        speciesId: 'tiefling', classId: 'cleric', subcId: 'warDomain',
        str: 4, dex: 2, con: 5, int: 1, wis: 5, cha: 2,
        prefs: {
            clericSkillProficiencies: ['religionProficiency', 'persuasionProficiency'],
            clericSubclass: ['warDomain'],
        }
    },

    // ─── DRUID ────────────────────────────────────────────────────────────────

    {
        id: 'sample_druid_vermin',
        name: 'Tibbet Gutterwhisk',
        class: 'Druid', sub: 'Circle of Vermin',
        species: 'Dragonborn', background: 'wayfarer',
        speciesId: 'dragonborn', classId: 'druid', subcId: 'circleOfVermin',
        str: 0, dex: 4, con: 3, int: 1, wis: 8, cha: 0,
        prefs: { draconicAncestry: ['draconicAncestryCopper'], druidSubclass: ['circleOfVermin'], familiarShape: ['familiarShapeSwarm'], familiarEnvironment: ['familiarLand'] }
    },
    {
        id: 'sample_druid_titan',
        name: 'Boulder Stonehide',
        class: 'Druid', sub: 'Circle of the Titan',
        species: 'Triton', background: 'guide',
        speciesId: 'triton', classId: 'druid', subcId: 'circleOfTheTitan',
        str: 4, dex: 2, con: 5, int: 1, wis: 8, cha: 0,
        prefs: { druidSubclass: ['circleOfTheTitan'] }
    },
    {
        id: 'sample_druid_land',
        name: 'Wren Hollow',
        class: 'Druid', sub: 'Land',
        species: 'Gnome', background: 'hermit',
        speciesId: 'gnome', classId: 'druid', subcId: 'circleOfTheLand',
        str: 0, dex: 3, con: 3, int: 4, wis: 8, cha: 0,
        prefs: { druidSubclass: ['circleOfTheLand'] }
    },
    {
        id: 'sample_druid_moon',
        name: 'Arden Wilds',
        class: 'Druid', sub: 'Moon',
        species: 'Aasimar', background: 'guide',
        speciesId: 'aasimar', classId: 'druid', subcId: 'circleOfTheMoon',
        str: 2, dex: 2, con: 4, int: 1, wis: 9, cha: 0,
        prefs: {
            druidSubclass: ['circleOfTheMoon'],
            savingThrowProficiency: ['conSave'],
            lunarWildShape: [
                'lunarBeastMauler',
                'lunarBeastTackler',
                'lunarBeastPouncer',
                'lunarBeastCharger',
                'aerialLunarBeastSwooper',
                'aquaticLunarBeastCruiser',
                'lunarBeastConstrictor',
                'lunarBeastWebber'
            ]
        }
    },
    {
        id: 'sample_druid_sea',
        name: 'Coral Tides',
        class: 'Druid', sub: 'Sea',
        species: 'Triton', background: 'sailor',
        speciesId: 'triton', classId: 'druid', subcId: 'circleOfTheSea',
        str: 1, dex: 3, con: 3, int: 2, wis: 9, cha: 0,
        prefs: { druidSubclass: ['circleOfTheSea'], keenObserver: ['perceptionProficiency'] }
    },
    {
        id: 'sample_druid_stars',
        name: 'Aster Starlight',
        class: 'Druid', sub: 'Stars',
        species: 'Elf', background: 'sage',
        speciesId: 'elf', classId: 'druid', subcId: 'circleOfTheStars',
        str: 0, dex: 3, con: 3, int: 5, wis: 9, cha: 0,
        prefs: { druidSubclass: ['circleOfTheStars'] }
    },

    // ─── FIGHTER ──────────────────────────────────────────────────────────────

    {
        id: 'sample_fighter_arcaneArcher',
        name: 'Lorn Bowcraft',
        class: 'Fighter', sub: 'Arcane Archer',
        species: 'Elf', background: 'sage',
        speciesId: 'elf', classId: 'fighter', subcId: 'arcaneArcher',
        str: 4, dex: 7, con: 4, int: 3, wis: 2, cha: 0,
        prefs: {
            fighterskillproficiencies: ['arcanaProficiency', 'perceptionProficiency'],
            fightingStyle: ['archery'],
            fighterSubclass: ['arcaneArcher'],
        }
    },
    {
        id: 'sample_fighter_banneret',
        name: 'Valdris Banner',
        class: 'Fighter', sub: 'Banneret',
        species: 'Human', background: 'noble',
        speciesId: 'human', classId: 'fighter', subcId: 'banneret',
        str: 7, dex: 3, con: 5, int: 2, wis: 2, cha: 1,
        prefs: {
            fighterskillproficiencies: ['persuasionProficiency', 'athleticsProficiency'],
            fightingStyle: ['defense'],
            fighterSubclass: ['banneret'],
        }
    },
    {
        id: 'sample_fighter_battleMaster',
        name: 'Kaelin Gale',
        class: 'Fighter', sub: 'Battle Master',
        species: 'Dragonborn', background: 'soldier',
        speciesId: 'dragonborn', classId: 'fighter', subcId: 'battleMaster',
        str: 6, dex: 3, con: 6, int: 3, wis: 3, cha: 0,
        prefs: {
            fighterskillproficiencies: ['athleticsProficiency', 'perceptionProficiency'],
            fightingStyle: ['greatWeaponFighting'],
            fighterSubclass: ['battleMaster'],
        }
    },
    {
        id: 'sample_fighter_champion',
        name: 'Bryn Vanguard',
        class: 'Fighter', sub: 'Champion',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'fighter', subcId: 'champion',
        str: 8, dex: 3, con: 6, int: 1, wis: 2, cha: 0,
        prefs: {
            fighterskillproficiencies: ['athleticsProficiency', 'intimidationProficiency'],
            fightingStyle: ['greatWeaponFighting'],
            fighterSubclass: ['champion'],
        }
    },
    {
        id: 'sample_fighter_eldritchKnight',
        name: 'Valen Weave',
        class: 'Fighter', sub: 'Eldritch Knight',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'fighter', subcId: 'eldritchKnight',
        str: 5, dex: 4, con: 4, int: 5, wis: 2, cha: 0,
        prefs: {
            fighterskillproficiencies: ['arcanaProficiency', 'athleticsProficiency'],
            fightingStyle: ['defense'],
            fighterSubclass: ['eldritchKnight'],
        }
    },
    {
        id: 'sample_fighter_psiWarrior',
        name: 'Callen Mindpulse',
        class: 'Fighter', sub: 'Psi Warrior',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'fighter', subcId: 'psiWarrior',
        str: 5, dex: 3, con: 4, int: 6, wis: 2, cha: 0,
        prefs: {
            fighterskillproficiencies: ['arcanaProficiency', 'insightProficiency'],
            fightingStyle: ['defense'],
            fighterSubclass: ['psiWarrior'],
        }
    },

    // ─── MONK ─────────────────────────────────────────────────────────────────

    {
        id: 'sample_monk_mysticArts',
        name: 'Yuen Arcane',
        class: 'Monk', sub: 'Warrior of the Mystic Arts',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'monk', subcId: 'mysticArts',
        str: 3, dex: 6, con: 3, int: 5, wis: 4, cha: 0,
        prefs: {
            monkSkillProficiencies: ['arcanaProficiency', 'acrobaticsProficiency'],
            monkSubclass: ['mysticArts'],
        }
    },
    {
        id: 'sample_monk_venom',
        name: 'Cobra Strike',
        class: 'Monk', sub: 'Warrior of Venom',
        species: 'Human', background: 'criminal',
        speciesId: 'human', classId: 'monk', subcId: 'venom',
        str: 4, dex: 7, con: 3, int: 2, wis: 4, cha: 0,
        prefs: {
            monkSkillProficiencies: ['stealthProficiency', 'acrobaticsProficiency'],
            monkSubclass: ['venom'],
        }
    },
    {
        id: 'sample_monk_elements',
        name: 'Shuran Breeze',
        class: 'Monk', sub: 'the Elements',
        species: 'Orc', background: 'hermit',
        speciesId: 'orc', classId: 'monk', subcId: 'elements',
        str: 4, dex: 6, con: 4, int: 1, wis: 5, cha: 0,
        prefs: {
            monkSkillProficiencies: ['acrobaticsProficiency', 'insightProficiency'],
            monkSubclass: ['elements'],
        }
    },
    {
        id: 'sample_monk_mercy',
        name: 'Tae Meridian',
        class: 'Monk', sub: 'Mercy',
        species: 'Human', background: 'acolyte',
        speciesId: 'human', classId: 'monk', subcId: 'mercy',
        str: 3, dex: 6, con: 3, int: 3, wis: 6, cha: 0,
        prefs: {
            monkSkillProficiencies: ['insightProficiency', 'acrobaticsProficiency'],
            monkSubclass: ['mercy'],
        }
    },
    {
        id: 'sample_monk_openHand',
        name: 'Jiao Starlight',
        class: 'Monk', sub: 'the Open Hand',
        species: 'Human', background: 'hermit',
        speciesId: 'human', classId: 'monk', subcId: 'openHand',
        str: 4, dex: 6, con: 3, int: 2, wis: 5, cha: 0,
        prefs: {
            monkSkillProficiencies: ['acrobaticsProficiency', 'athleticsProficiency'],
            monkSubclass: ['openHand'],
        }
    },
    {
        id: 'sample_monk_shadows',
        name: 'Shade Umbra',
        class: 'Monk', sub: 'Shadow',
        species: 'Elf', background: 'criminal',
        speciesId: 'elf', classId: 'monk', subcId: 'shadows',
        str: 3, dex: 7, con: 3, int: 2, wis: 4, cha: 1,
        prefs: {
            monkSkillProficiencies: ['stealthProficiency', 'acrobaticsProficiency'],
            monkSubclass: ['shadows'],
        }
    },

    // ─── PALADIN ──────────────────────────────────────────────────────────────

    {
        id: 'sample_paladin_devotion',
        name: 'Lorin Aegis',
        class: 'Paladin', sub: 'Oath of Devotion',
        species: 'Human', background: 'acolyte',
        speciesId: 'human', classId: 'paladin', subcId: 'oathOfDevotion',
        str: 6, dex: 2, con: 4, int: 1, wis: 2, cha: 5,
        prefs: { paladinSubclass: ['oathOfDevotion'] }
    },
    {
        id: 'sample_paladin_glory',
        name: 'Aureli Crest',
        class: 'Paladin', sub: 'Oath of Glory',
        species: 'Tiefling', background: 'noble',
        speciesId: 'tiefling', classId: 'paladin', subcId: 'oathOfGlory',
        str: 6, dex: 3, con: 4, int: 0, wis: 2, cha: 5,
        prefs: { paladinSubclass: ['oathOfGlory'] }
    },
    {
        id: 'sample_paladin_ancients',
        name: 'Elyn Verdant',
        class: 'Paladin', sub: 'Oath of the Ancients',
        species: 'Elf', background: 'guide',
        speciesId: 'elf', classId: 'paladin', subcId: 'oathOfTheAncients',
        str: 5, dex: 3, con: 4, int: 1, wis: 4, cha: 4,
        prefs: { paladinSubclass: ['oathOfTheAncients'] }
    },
    {
        id: 'sample_paladin_vengeance',
        name: 'Sable Nemesis',
        class: 'Paladin', sub: 'Oath of Vengeance',
        species: 'Dragonborn', background: 'criminal',
        speciesId: 'dragonborn', classId: 'paladin', subcId: 'oathOfVengeance',
        str: 6, dex: 3, con: 4, int: 1, wis: 1, cha: 6,
        prefs: { paladinSubclass: ['oathOfVengeance'] }
    },
    {
        id: 'sample_paladin_nobleGenie',
        name: 'Sariel Dao',
        class: 'Paladin', sub: 'Oath of the Noble Genies',
        species: 'Dragonborn', background: 'noble',
        speciesId: 'dragonborn', classId: 'paladin', subcId: 'oathOfGenies',
        str: 5, dex: 3, con: 4, int: 0, wis: 2, cha: 6,
        prefs: { paladinSubclass: ['oathOfGenies'] }
    },
    {
        id: 'sample_paladin_oathbreaker',
        name: 'Malakor Fallen',
        class: 'Paladin', sub: 'Oathbreaker',
        species: 'Tiefling', background: 'soldier',
        speciesId: 'tiefling', classId: 'paladin', subcId: 'oathbreaker',
        str: 6, dex: 2, con: 4, int: 0, wis: 1, cha: 6,
        prefs: { paladinSubclass: ['oathbreaker'] }
    },

    // ─── RANGER ───────────────────────────────────────────────────────────────

    {
        id: 'sample_ranger_beastMaster',
        name: 'Rowan Strider',
        class: 'Ranger', sub: 'Beast Master',
        species: 'Human', background: 'guide',
        speciesId: 'human', classId: 'ranger', subcId: 'beastMaster',
        str: 3, dex: 6, con: 3, int: 2, wis: 6, cha: 0,
        prefs: { rangerSubclass: ['beastMaster'] }
    },
    {
        id: 'sample_ranger_feyWanderer',
        name: 'Lirien Horizon',
        class: 'Ranger', sub: 'Fey Wanderer',
        species: 'Elf', background: 'wayfarer',
        speciesId: 'elf', classId: 'ranger', subcId: 'feyWanderer',
        str: 3, dex: 6, con: 3, int: 2, wis: 5, cha: 1,
        prefs: { rangerSubclass: ['feyWanderer'] }
    },
    {
        id: 'sample_ranger_gloomStalker',
        name: 'Miren Obscura',
        class: 'Ranger', sub: 'Gloom Stalker',
        species: 'Dwarf', background: 'criminal',
        speciesId: 'dwarf', classId: 'ranger', subcId: 'gloomStalker',
        str: 3, dex: 7, con: 3, int: 3, wis: 5, cha: 0,
        prefs: { rangerSubclass: ['gloomStalker'], deftExplorerExpertise: ['stealthExpertise'] }
    },
    {
        id: 'sample_ranger_hunter',
        name: 'Rien Boulder',
        class: 'Ranger', sub: 'Hunter',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'ranger', subcId: 'hunter',
        str: 4, dex: 6, con: 4, int: 2, wis: 4, cha: 0,
        prefs: { rangerSubclass: ['hunter'], deftExplorerExpertise: ['perceptionExpertise'] }
    },
    {
        id: 'sample_ranger_winterWalker',
        name: 'Boreal Frost',
        class: 'Ranger', sub: 'Winter Walker',
        species: 'Goliath', background: 'guide',
        speciesId: 'goliath', classId: 'ranger', subcId: 'winterWalker',
        str: 2, dex: 7, con: 3, int: 1, wis: 6, cha: 0,
        prefs: { rangerSubclass: ['winterWalker'] }
    },
    {
        id: 'sample_ranger_hollowWarden',
        name: 'Thorn Briar',
        class: 'Ranger', sub: 'Hollow Warden',
        species: 'Dragonborn', background: 'hermit',
        speciesId: 'dragonborn', classId: 'ranger', subcId: 'hollowWarden',
        str: 3, dex: 6, con: 3, int: 1, wis: 6, cha: 0,
        prefs: { rangerSubclass: ['hollowWarden'] }
    },

    // ─── ROGUE ────────────────────────────────────────────────────────────────

    {
        id: 'sample_rogue_arcaneTrickster',
        name: 'Gris Trick',
        class: 'Rogue', sub: 'Arcane Trickster',
        species: 'Orc', background: 'charlatan',
        speciesId: 'orc', classId: 'rogue', subcId: 'arcaneTrickster',
        str: 1, dex: 7, con: 3, int: 4, wis: 3, cha: 0,
        prefs: {
            rogueSkillProficiencies: ['sleightOfHandProficiency', 'stealthProficiency', 'deceptionProficiency', 'arcanaProficiency'],
            rogueSubclass: ['arcaneTrickster'],
            rogueExpertise1: ['stealthExpertise', 'arcanaProficiency'],
            rogueExpertise2: ['deceptionExpertise', 'investigationExpertise'],
        }
    },
    {
        id: 'sample_rogue_assassin',
        name: 'Vex Mirage',
        class: 'Rogue', sub: 'Assassin',
        species: 'Dragonborn', background: 'criminal',
        speciesId: 'dragonborn', classId: 'rogue', subcId: 'assassin',
        str: 1, dex: 8, con: 3, int: 4, wis: 2, cha: 1,
        prefs: {
            rogueSkillProficiencies: ['stealthProficiency', 'deceptionProficiency', 'acrobaticsProficiency', 'perceptionProficiency'],
            rogueSubclass: ['assassin'],
            rogueExpertise1: ['stealthExpertise', 'deceptionExpertise'],
            rogueExpertise2: ['perceptionExpertise', 'acrobaticsExpertise'],
        }
    },
    {
        id: 'sample_rogue_soulknife',
        name: 'Kael Psi',
        class: 'Rogue', sub: 'Soulknife',
        species: 'Aasimar', background: 'wayfarer',
        speciesId: 'aasimar', classId: 'rogue', subcId: 'soulknife',
        str: 2, dex: 7, con: 3, int: 4, wis: 3, cha: 0,
        prefs: {
            rogueSkillProficiencies: ['acrobaticsProficiency', 'stealthProficiency', 'insightProficiency', 'perceptionProficiency'],
            rogueSubclass: ['soulknife'],
            rogueExpertise1: ['perceptionExpertise', 'insightExpertise'],
            rogueExpertise2: ['acrobaticsExpertise', 'stealthExpertise'],
        }
    },
    {
        id: 'sample_rogue_thief',
        name: 'Darin Swift',
        class: 'Rogue', sub: 'Thief',
        species: 'Human', background: 'criminal',
        speciesId: 'human', classId: 'rogue', subcId: 'thief',
        str: 1, dex: 8, con: 3, int: 3, wis: 3, cha: 0,
        prefs: {
            rogueSkillProficiencies: ['stealthProficiency', 'sleightOfHandProficiency', 'acrobaticsProficiency', 'deceptionProficiency'],
            rogueSubclass: ['thief'],
            rogueExpertise1: ['stealthExpertise', 'sleightOfHandExpertise'],
            rogueExpertise2: ['deceptionExpertise', 'acrobaticsExpertise'],
        }
    },
    {
        id: 'sample_rogue_phantom',
        name: 'Vael Shroud',
        class: 'Rogue', sub: 'Phantom',
        species: 'Human', background: 'hermit',
        speciesId: 'human', classId: 'rogue', subcId: 'phantom',
        str: 1, dex: 8, con: 3, int: 3, wis: 3, cha: 2,
        prefs: {
            rogueSkillProficiencies: ['stealthProficiency', 'insightProficiency', 'perceptionProficiency', 'deceptionProficiency'],
            rogueSubclass: ['phantom'],
            rogueExpertise1: ['stealthExpertise', 'insightExpertise'],
            rogueExpertise2: ['perceptionExpertise', 'deceptionExpertise'],
        }
    },
    {
        id: 'sample_rogue_scion',
        name: 'Reth Scourge',
        class: 'Rogue', sub: 'Scion',
        species: 'Orc', background: 'criminal',
        speciesId: 'orc', classId: 'rogue', subcId: 'scion',
        str: 2, dex: 8, con: 3, int: 5, wis: 1, cha: 1,
        prefs: {
            rogueSkillProficiencies: ['stealthProficiency', 'deceptionProficiency', 'intimidationProficiency', 'investigationProficiency'],
            rogueSubclass: ['scion'],
            rogueExpertise1: ['stealthExpertise', 'deceptionExpertise'],
            rogueExpertise2: ['intimidationExpertise', 'investigationExpertise'],
            dreadAllegiance: ['myrkulPact'],
        }
    },

    // ─── SORCERER ─────────────────────────────────────────────────────────────

    {
        id: 'sample_sorcerer_aberrant',
        name: 'Qal Mind',
        class: 'Sorcerer', sub: 'Aberrant',
        species: 'Dragonborn', background: 'sage',
        speciesId: 'dragonborn', classId: 'sorcerer', subcId: 'aberrant',
        str: 1, dex: 3, con: 3, int: 4, wis: 2, cha: 6,
        prefs: { sorcererSubclass: ['aberrant'] }
    },
    {
        id: 'sample_sorcerer_clockwork',
        name: 'Keth Meridian',
        class: 'Sorcerer', sub: 'Clockwork',
        species: 'Dwarf', background: 'artisan',
        speciesId: 'dwarf', classId: 'sorcerer', subcId: 'clockwork',
        str: 1, dex: 3, con: 3, int: 4, wis: 2, cha: 6,
        prefs: { sorcererSubclass: ['clockwork'] }
    },
    {
        id: 'sample_sorcerer_draconic',
        name: 'Sylis Flame',
        class: 'Sorcerer', sub: 'Draconic',
        species: 'Human', background: 'noble',
        speciesId: 'human', classId: 'sorcerer', subcId: 'draconic',
        str: 1, dex: 3, con: 3, int: 3, wis: 2, cha: 7,
        prefs: { sorcererSubclass: ['draconic'] }
    },
    {
        id: 'sample_sorcerer_wildMagic',
        name: 'Blythe Flux',
        class: 'Sorcerer', sub: 'Wild Magic',
        species: 'Human', background: 'charlatan',
        speciesId: 'human', classId: 'sorcerer', subcId: 'wildMagic',
        str: 1, dex: 4, con: 3, int: 3, wis: 2, cha: 7,
        prefs: { sorcererSubclass: ['wildMagic'] }
    },
    {
        id: 'sample_sorcerer_shadow',
        name: 'Vesper Shadow',
        class: 'Sorcerer', sub: 'Shadow Sorcery',
        species: 'Human', background: 'criminal',
        speciesId: 'human', classId: 'sorcerer', subcId: 'shadow',
        str: 1, dex: 4, con: 3, int: 2, wis: 2, cha: 7,
        prefs: { sorcererSubclass: ['shadow'] }
    },
    {
        id: 'sample_sorcerer_demonic',
        name: 'Azazel Rift',
        class: 'Sorcerer', sub: 'Demonic Sorcery',
        species: 'Tiefling', background: 'hermit',
        speciesId: 'tiefling', classId: 'sorcerer', subcId: 'demonic',
        str: 1, dex: 3, con: 4, int: 2, wis: 2, cha: 7,
        prefs: { sorcererSubclass: ['demonic'] }
    },

    // ─── WARLOCK ──────────────────────────────────────────────────────────────

    {
        id: 'sample_warlock_archfey',
        name: 'Mire Fey',
        class: 'Warlock', sub: 'Archfey',
        species: 'Elf', background: 'wayfarer',
        speciesId: 'elf', classId: 'warlock', subcId: 'archfeyPatron',
        str: 1, dex: 4, con: 3, int: 3, wis: 2, cha: 7,
        prefs: { warlockSubclass: ['archfeyPatron'] }
    },
    {
        id: 'sample_warlock_celestial',
        name: 'Luce Sol',
        class: 'Warlock', sub: 'Celestial',
        species: 'Dwarf', background: 'acolyte',
        speciesId: 'dwarf', classId: 'warlock', subcId: 'celestialPatron',
        str: 1, dex: 3, con: 3, int: 3, wis: 3, cha: 8,
        prefs: { warlockSubclass: ['celestialPatron'], savingThrowProficiency: ['wisSave'] }
    },
    {
        id: 'sample_warlock_fiend',
        name: 'Bael Cinder',
        class: 'Warlock', sub: 'Fiend',
        species: 'Tiefling', background: 'criminal',
        speciesId: 'tiefling', classId: 'warlock', subcId: 'fiendPatron',
        str: 6, dex: 5, con: 3, int: 3, wis: 2, cha: 7,
        prefs: {
            warlockSubclass: ['fiendPatron'],
            pactOfTheBladeSlot: ['battleaxe'],
            armamentSlot: ['club']
        }
    },
    {
        id: 'sample_warlock_greatOldOne',
        name: 'Zell Void',
        class: 'Warlock', sub: 'Great Old One',
        species: 'Human', background: 'hermit',
        speciesId: 'human', classId: 'warlock', subcId: 'greatOldOnePatron',
        str: 1, dex: 3, con: 3, int: 4, wis: 2, cha: 8,
        prefs: { warlockSubclass: ['greatOldOnePatron'], keenObserver: ['perceptionProficiency'] }
    },
    {
        id: 'sample_warlock_undead',
        name: 'Morbius Dread',
        class: 'Warlock', sub: 'The Undead',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'warlock', subcId: 'undeadPatron',
        str: 1, dex: 3, con: 4, int: 2, wis: 2, cha: 7,
        prefs: { warlockSubclass: ['undeadPatron'] }
    },
    {
        id: 'sample_warlock_vestige',
        name: 'Elysia Relic',
        class: 'Warlock', sub: 'Vestige',
        species: 'Tiefling', background: 'acolyte',
        speciesId: 'tiefling', classId: 'warlock', subcId: 'vestigePatron',
        str: 1, dex: 3, con: 4, int: 2, wis: 2, cha: 7,
        prefs: { warlockSubclass: ['vestigePatron'] }
    },

    // ─── WIZARD ───────────────────────────────────────────────────────────────

    {
        id: 'sample_wizard_abjurer',
        name: 'Alyn Ward',
        class: 'Wizard', sub: 'Abjurer',
        species: 'Dwarf', background: 'sage',
        speciesId: 'dwarf', classId: 'wizard', subcId: 'abjurer',
        str: 1, dex: 2, con: 5, int: 9, wis: 2, cha: 0,
        prefs: { wizardSubclass: ['abjurer'] }
    },
    {
        id: 'sample_wizard_diviner',
        name: 'Oren Sight',
        class: 'Wizard', sub: 'Diviner',
        species: 'Tiefling', background: 'sage',
        speciesId: 'tiefling', classId: 'wizard', subcId: 'diviner',
        str: 1, dex: 2, con: 3, int: 8, wis: 4, cha: 0,
        prefs: { wizardSubclass: ['diviner'], keenObserver: ['investigationProficiency'] }
    },
    {
        id: 'sample_wizard_evoker',
        name: 'Blair Spark',
        class: 'Wizard', sub: 'Evoker',
        species: 'Elf', background: 'sage',
        speciesId: 'elf', classId: 'wizard', subcId: 'evoker',
        str: 1, dex: 3, con: 4, int: 8, wis: 2, cha: 0,
        prefs: { wizardSubclass: ['evoker'] }
    },
    {
        id: 'sample_wizard_illusionist',
        name: 'Fhan Shimmer',
        class: 'Wizard', sub: 'Illusionist',
        species: 'Gnome', background: 'charlatan',
        speciesId: 'gnome', classId: 'wizard', subcId: 'illusionist',
        str: 1, dex: 3, con: 3, int: 8, wis: 2, cha: 1,
        prefs: { wizardSubclass: ['illusionist'] }
    },
    {
        id: 'sample_wizard_bladesinger',
        name: 'Eldrin Blade',
        class: 'Wizard', sub: 'Bladesinging',
        species: 'Elf', background: 'noble',
        speciesId: 'elf', classId: 'wizard', subcId: 'bladesinger',
        str: 1, dex: 5, con: 3, int: 8, wis: 2, cha: 0,
        prefs: { wizardSubclass: ['bladesinger'] }
    },
    {
        id: 'sample_wizard_necromancer',
        name: 'Mortis Grave',
        class: 'Wizard', sub: 'Necromancer',
        species: 'Human', background: 'sage',
        speciesId: 'human', classId: 'wizard', subcId: 'necromancer',
        str: 1, dex: 3, con: 4, int: 8, wis: 2, cha: 0,
        prefs: { wizardSubclass: ['necromancer'] }
    },

    // ─── PSION ────────────────────────────────────────────────────────────────

    {
        id: 'sample_psion_metamorph',
        name: 'Xylar Fleshweaver',
        class: 'Psion', sub: 'Metamorph',
        species: 'Goliath', background: 'hermit',
        speciesId: 'goliath', classId: 'psion', subcId: 'metamorph',
        str: 2, dex: 4, con: 5, int: 8, wis: 2, cha: 0,
        prefs: {
            psionSkillProficiencies: ['arcanaProficiency', 'perceptionProficiency'],
            psionSubclass: ['metamorph'],
            psionicDiscipline: ['biofeedback', 'sharpenedMind', 'inerrantAim'],
            savingThrowProficiency: ['conSave']
        }
    },
    {
        id: 'sample_psion_psiWarper',
        name: 'Zephyr Rift',
        class: 'Psion', sub: 'Psi Warper',
        species: 'Elf', background: 'wayfarer',
        speciesId: 'elf', classId: 'psion', subcId: 'psiWarper',
        str: 0, dex: 5, con: 4, int: 8, wis: 3, cha: 1,
        prefs: {
            psionSkillProficiencies: ['arcanaProficiency', 'insightProficiency'],
            psionSubclass: ['psiWarper'],
            psionicDiscipline: ['bolsteringPrecognition', 'expandedAwareness', 'psionicGuards']
        }
    },
    {
        id: 'sample_psion_psykinetic',
        name: 'Kael Mindforce',
        class: 'Psion', sub: 'Psykinetic',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'psion', subcId: 'psykinetic',
        str: 1, dex: 4, con: 5, int: 8, wis: 2, cha: 1,
        prefs: {
            psionSkillProficiencies: ['arcanaProficiency', 'athleticsProficiency'],
            psionSubclass: ['psykinetic'],
            psionicDiscipline: ['destructiveThoughts', 'psionicBacklash', 'sharpenedMind']
        }
    },
    {
        id: 'sample_psion_seer',
        name: 'Varian Chrono',
        class: 'Psion', sub: 'Seer',
        species: 'Elf', background: 'sage',
        speciesId: 'elf', classId: 'psion', subcId: 'seer',
        str: 0, dex: 5, con: 4, int: 8, wis: 3, cha: 1,
        prefs: {
            psionSkillProficiencies: ['arcanaProficiency', 'insightProficiency'],
            psionSubclass: ['seer'],
            psionicDiscipline: ['bolsteringPrecognition', 'expandedAwareness', 'inerrantAim']
        }
    },
    {
        id: 'sample_psion_shaper',
        name: 'Lyra Astral',
        class: 'Psion', sub: 'Shaper',
        species: 'Gnome', background: 'hermit',
        speciesId: 'gnome', classId: 'psion', subcId: 'shaper',
        str: 0, dex: 4, con: 5, int: 8, wis: 3, cha: 1,
        prefs: {
            psionSkillProficiencies: ['arcanaProficiency', 'natureProficiency'],
            psionSubclass: ['shaper'],
            psionicDiscipline: ['expandedAwareness', 'psionicGuards', 'biofeedback'],
            savingThrowProficiency: ['conSave']
        }
    },
    {
        id: 'sample_psion_telepath',
        name: 'Mindra Vane',
        class: 'Psion', sub: 'Telepath',
        species: 'Tiefling', background: 'charlatan',
        speciesId: 'tiefling', classId: 'psion', subcId: 'telepath',
        str: 0, dex: 3, con: 4, int: 8, wis: 3, cha: 3,
        prefs: {
            psionSkillProficiencies: ['insightProficiency', 'persuasionProficiency'],
            psionSubclass: ['telepath'],
            psionicDiscipline: ['idInsinuation', 'devilishTongue', 'observantMind']
        }
    },

    // ─── ARTIFICER ─────────────────────────────────────────────────────────────

    {
        id: 'sample_artificer_alchemist',
        name: 'Vyla Brewer',
        class: 'Artificer', sub: 'Alchemist',
        species: 'Gnome', background: 'artisan',
        speciesId: 'gnome', classId: 'artificer', subcId: 'alchemist',
        str: 0, dex: 3, con: 3, int: 8, wis: 4, cha: 0,
        prefs: { artificerSubclass: ['alchemist'] }
    },
    {
        id: 'sample_artificer_artillerist',
        name: 'Brem Cog',
        class: 'Artificer', sub: 'Artillerist',
        species: 'Gnome', background: 'artisan',
        speciesId: 'gnome', classId: 'artificer', subcId: 'artillerist',
        str: 1, dex: 4, con: 3, int: 8, wis: 2, cha: 0,
        prefs: { artificerSubclass: ['artillerist'] }
    },
    {
        id: 'sample_artificer_cartographer',
        name: 'Navi Tracker',
        class: 'Artificer', sub: 'Cartographer',
        species: 'Human', background: 'guide',
        speciesId: 'human', classId: 'artificer', subcId: 'cartographer',
        str: 1, dex: 3, con: 3, int: 8, wis: 3, cha: 0,
        prefs: { artificerSubclass: ['cartographer'], keenObserver: ['investigationProficiency'] }
    },
    {
        id: 'sample_artificer_armorer',
        name: 'Kael Bulwark',
        class: 'Artificer', sub: 'Armorer',
        species: 'Dwarf', background: 'soldier',
        speciesId: 'dwarf', classId: 'artificer', subcId: 'armorer',
        str: 1, dex: 3, con: 3, int: 8, wis: 2, cha: 0,
        prefs: {
            artificerSubclass: ['armorer'],
            armorModel: ['dreadnaughtModel']
        }
    },
    {
        id: 'sample_artificer_reanimator',
        name: 'Frankie Stitch',
        class: 'Artificer', sub: 'Reanimator',
        species: 'Human', background: 'hermit',
        speciesId: 'human', classId: 'artificer', subcId: 'reanimator',
        str: 1, dex: 3, con: 3, int: 8, wis: 3, cha: 0,
        prefs: {
            artificerSubclass: ['reanimator'],
            strangeModifications: ['ferocity'],
            savingThrowProficiency: ['conSave'],
        }
    },
    {
        id: 'sample_artificer_battleSmith',
        name: 'Vorn Ironclad',
        class: 'Artificer', sub: 'Battle Smith',
        species: 'Human', background: 'soldier',
        speciesId: 'human', classId: 'artificer', subcId: 'battleSmith',
        str: 3, dex: 3, con: 5, int: 8, wis: 2, cha: 0,
        prefs: { artificerSubclass: ['battleSmith'] }
    }
];


// ─── Build each character ─────────────────────────────────────────────────────

const SAMPLE_ID_PREFIX = 'sample_';

/**
 * Distribute `totalPoints` across stats, prioritising those with the highest
 * allocated values. Respects a per-stat cap of `perStatMax`.
 * Returns an object { str, dex, con, int, wis, cha } with the distributed values.
 */
function distributePool(allocations, totalPoints, perStatMax = 2) {
    const statNames = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    const result = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    // Sort stats by allocated value descending to prioritise primary stats
    const sorted = [...statNames].sort((a, b) => allocations[b] - allocations[a]);
    let remaining = totalPoints;
    for (const stat of sorted) {
        if (remaining <= 0) break;
        const add = Math.min(remaining, perStatMax);
        result[stat] += add;
        remaining -= add;
    }
    return result;
}

// Dynamically find inputs by their id instead of hardcoding tree indices
/** Set the (first) visible Input with this id, through the recipe. */
const updateInputById = (builder, id, value) => {
    const inputNodes = [];
    const findInputs = (node, path = []) => {
        if (!node || node.visible === false) return;
        if (node.children) {
            node.children.forEach((child) => {
                const step = { id: child.id, slotIndex: child.slotIndex };
                const currentPath = [...path, step];
                if (child.type === 'Input' && child.id === id) {
                    inputNodes.push(currentPath);
                }
                findInputs(child, currentPath);
            });
        }
    };
    findInputs(builder.propertyTree);

    // Use applyRecipe's robust logical path updating by pushing to inputs
    if (inputNodes.length > 0) {
        const recipe = builder.getRecipe();

        // Remove existing input if any
        recipe.inputs = recipe.inputs.filter(i => i.path[i.path.length - 1].id !== id);

        recipe.inputs.push({ path: inputNodes[0], value });
        builder.applyRecipe(recipe);
    }
};


const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

/**
 * Bring the allocated / origin / ASI pools to exactly their limits. Existing values stay; missing points go to the
 * stats the sample prioritises (its allocated spread, then fixed stat order), surplus comes off the lowest first.
 */
function reconcilePools(builder, def) {
    const pools = [
        { prefix: 'allocated', limit: 'pointBuyLimit', max: () => builder.characterData.attributes?.pointBuyScoreLimit ?? 7, fresh: false },
        { prefix: 'origin', limit: 'originPoolLimit', max: () => builder.characterData.attributes?.originScoreLimit ?? 2, fresh: true },
        { prefix: 'asi', limit: 'asiPoolLimit', max: () => 1, fresh: true },
    ];
    const priority = [...STATS].sort((a, b) => (def[b] ?? 0) - (def[a] ?? 0) || STATS.indexOf(a) - STATS.indexOf(b));
    for (const { prefix, limit, max } of pools) {
        const target = builder.characterData.attributes?.[limit] || 0;
        const values = Object.fromEntries(STATS.map(st => [st, builder.characterData.meta?.[`${prefix}_${st}`] || 0]));
        let sum = STATS.reduce((t, st) => t + values[st], 0);
        const eligible = prefix === 'origin' ? (builder.characterData.attributes?.originEligible || []) : [];
        const order = eligible.length ? priority.filter(st => eligible.includes(st)) : priority;
        const changed = new Set();
        while (sum < target) {
            const st = order.find(x => values[x] < max());
            if (!st) break;
            values[st]++; sum++; changed.add(st);
        }
        while (sum > target) {
            const st = [...order].reverse().find(x => values[x] > 0);
            if (!st) break;
            values[st]--; sum--; changed.add(st);
        }
        for (const st of changed) updateInputById(builder, `${prefix}_${st}`, values[st] || undefined);
    }
}

async function buildCharacter(def, seed = null) {
    const builder = driver.createBuilder();

    // Dynamically inject class/subclass specific feats!
    if (!def.prefs) def.prefs = {};

    // Choose appropriate Level 4 Feat mapping to represent all 42 general feats
    const feat4Map = {
        // Barbarian (4)
        'sample_barbarian_berserker': 'crusher',
        'sample_barbarian_wildHeart': 'durable',
        'sample_barbarian_worldTree': 'charger',
        'sample_barbarian_zealot': 'greatWeaponMaster',

        // Bard (5)
        'sample_bard_dance': 'martialWeaponTraining',
        'sample_bard_glamour': 'actor',
        'sample_bard_lore': 'skillExpert',
        'sample_bard_moon': 'feyTouched',
        'sample_bard_valor': 'heavilyArmored',

        // Cleric (5)
        'sample_cleric_knowledge': 'observant',
        'sample_cleric_life': 'heavyArmorMaster',
        'sample_cleric_light': 'spellSniper',
        'sample_cleric_trickery': 'feyTouched',
        'sample_cleric_war': 'alert',

        // Druid (4)
        'sample_druid_land': 'chef',
        'sample_druid_moon': 'resilient',
        'sample_druid_sea': 'telekinetic',
        'sample_druid_stars': 'keenMind',

        // Fighter (5)
        'sample_fighter_banneret': 'shieldMaster',
        'sample_fighter_battleMaster': 'polearmMaster',
        'sample_fighter_champion': 'slasher',
        'sample_fighter_eldritchKnight': 'warCaster',
        'sample_fighter_psiWarrior': 'telepathic',

        // Monk (4)
        'sample_monk_elements': 'speedy',
        'sample_monk_mercy': 'grappler',
        'sample_monk_openHand': 'athlete',
        'sample_monk_shadows': 'weaponMaster',

        // Paladin (5)
        'sample_paladin_devotion': 'sentinel',
        'sample_paladin_glory': 'inspiringLeader',
        'sample_paladin_ancients': 'mountedCombatant',
        'sample_paladin_nobleGenies': 'ritualCaster',
        'sample_paladin_vengeance': 'mageSlayer',

        // Ranger (5)
        'sample_ranger_beastMaster': 'sharpshooter',
        'sample_ranger_feyWanderer': 'feyTouched',
        'sample_ranger_gloomStalker': 'skulker',
        'sample_ranger_hunter': 'crossbowExpert',
        'sample_ranger_winterWalker': 'mediumArmorMaster',

        // Rogue (5)
        'sample_rogue_arcaneTrickster': 'ritualCaster',
        'sample_rogue_assassin': 'dualWielder',
        'sample_rogue_scionOfTheThree': 'keenMind',
        'sample_rogue_soulknife': 'piercer',
        'sample_rogue_thief': 'poisoner',

        // Sorcerer (5)
        'sample_sorcerer_aberrant': 'telepathic',
        'sample_sorcerer_clockwork': 'telekinetic',
        'sample_sorcerer_draconic': 'elementalAdept',
        'sample_sorcerer_spellfire': 'spellSniper',
        'sample_sorcerer_wildMagic': 'lightlyArmored',

        // Warlock (4)
        'sample_warlock_archfey': 'feyTouched',
        'sample_warlock_celestial': 'inspiringLeader',
        'sample_warlock_fiend': 'shadowTouched',
        'sample_warlock_greatOldOne': 'moderatelyArmored',

        // Wizard (5)
        'sample_wizard_abjurer': 'warCaster',
        'sample_wizard_bladesinger': 'defensiveDuelist',
        'sample_wizard_diviner': 'keenMind',
        'sample_wizard_evoker': 'spellSniper',
        'sample_wizard_illusionist': 'actor',

        // Psion (6)
        'sample_psion_metamorph': 'resilient',
        'sample_psion_psiWarper': 'telekinetic',
        'sample_psion_psykinetic': 'warCaster',
        'sample_psion_seer': 'alert',
        'sample_psion_shaper': 'resilient',
        'sample_psion_telepath': 'telepathic',

        // Artificer (4)
        'sample_artificer_alchemist': 'keenMind',
        'sample_artificer_artillerist': 'spellSniper',
        'sample_artificer_cartographer': 'telekinetic',
        'sample_artificer_armorer': 'heavyArmorMaster',
        'sample_artificer_reanimator': 'resilient'
    };

    // Feat 8 Map
    const feat8Map = {
        // Barbarian (4)
        'sample_barbarian_berserker': 'charger',
        'sample_barbarian_wildHeart': 'charger',
        'sample_barbarian_worldTree': 'speedy',
        'sample_barbarian_zealot': 'sentinel',

        // Bard (5)
        'sample_bard_dance': 'speedy',
        'sample_bard_glamour': 'inspiringLeader',
        'sample_bard_lore': 'alert',
        'sample_bard_moon': 'telekinetic',
        'sample_bard_valor': 'warCaster',

        // Cleric (5)
        'sample_cleric_knowledge': 'keenMind',
        'sample_cleric_life': 'warCaster',
        'sample_cleric_light': 'feyTouched',
        'sample_cleric_trickery': 'shadowTouched',
        'sample_cleric_war': 'sentinel',

        // Druid (4)
        'sample_druid_land': 'telekinetic',
        'sample_druid_moon': 'durable',
        'sample_druid_sea': 'observant',
        'sample_druid_stars': 'spellSniper',

        // Fighter (5)
        'sample_fighter_banneret': 'inspiringLeader',
        'sample_fighter_battleMaster': 'sentinel',
        'sample_fighter_champion': 'greatWeaponMaster',
        'sample_fighter_eldritchKnight': 'elementalAdept',
        'sample_fighter_psiWarrior': 'keenMind',

        // Monk (4)
        'sample_monk_elements': 'elementalAdept',
        'sample_monk_mercy': 'athlete',
        'sample_monk_openHand': 'charger',
        'sample_monk_shadows': 'skulker',

        // Paladin (5)
        'sample_paladin_devotion': 'shieldMaster',
        'sample_paladin_glory': 'charger',
        'sample_paladin_ancients': 'polearmMaster',
        'sample_paladin_nobleGenies': 'feyTouched',
        'sample_paladin_vengeance': 'greatWeaponMaster',

        // Ranger (5)
        'sample_ranger_beastMaster': 'alert',
        'sample_ranger_feyWanderer': 'skillExpert',
        'sample_ranger_gloomStalker': 'sharpshooter',
        'sample_ranger_hunter': 'sharpshooter',
        'sample_ranger_winterWalker': 'slasher',

        // Rogue (5)
        'sample_rogue_arcaneTrickster': 'warCaster',
        'sample_rogue_assassin': 'piercer',
        'sample_rogue_scionOfTheThree': 'observant',
        'sample_rogue_soulknife': 'speedy',
        'sample_rogue_thief': 'defensiveDuelist',

        // Sorcerer (5)
        'sample_sorcerer_aberrant': 'feyTouched',
        'sample_sorcerer_clockwork': 'warCaster',
        'sample_sorcerer_draconic': 'spellSniper',
        'sample_sorcerer_spellfire': 'feyTouched',
        'sample_sorcerer_wildMagic': 'alert',

        // Warlock (4)
        'sample_warlock_archfey': 'spellSniper',
        'sample_warlock_celestial': 'resilient',
        'sample_warlock_fiend': 'elementalAdept',
        'sample_warlock_greatOldOne': 'observant',

        // Wizard (5)
        'sample_wizard_abjurer': 'alert',
        'sample_wizard_bladesinger': 'warCaster',
        'sample_wizard_diviner': 'observant',
        'sample_wizard_evoker': 'elementalAdept',
        'sample_wizard_illusionist': 'shadowTouched',

        // Psion (6)
        'sample_psion_metamorph': 'warCaster',
        'sample_psion_psiWarper': 'speedy',
        'sample_psion_psykinetic': 'telekinetic',
        'sample_psion_seer': 'keenMind',
        'sample_psion_shaper': 'telekinetic',
        'sample_psion_telepath': 'keenMind',

        // Artificer (4)
        'sample_artificer_alchemist': 'alert',
        'sample_artificer_artillerist': 'elementalAdept',
        'sample_artificer_cartographer': 'observant',
        'sample_artificer_armorer': 'sentinel',
        'sample_artificer_reanimator': 'warCaster'
    };

    let feat4 = feat4Map[def.id] || 'abilityScoreImprovement';
    let feat8 = feat8Map[def.id] || 'abilityScoreImprovement';

    // Assign preferences dynamically (casing guard for Bard's Feat slots)
    def.prefs.level4feat = [feat4];
    def.prefs.level4Feat = [feat4];
    def.prefs.level8feat = [feat8];
    def.prefs.level8Feat = [feat8];

    // Weapon / Armor / Shield Preferences by Class/Subclass
    let armorPref = ['unarmored'];
    let weaponPref = ['club', 'dagger'];

    const classId = def.classId;
    const subcId = def.subcId;

    if (classId === 'barbarian') {
        armorPref = ['unarmored', 'hideArmor'];
        if (subcId === 'berserker') {
            weaponPref = ['maul', 'greatclub', 'handaxe'];
        } else if (subcId === 'wildHeart') {
            weaponPref = ['greataxe', 'javelin', 'handaxe'];
        } else if (subcId === 'worldTree') {
            weaponPref = ['halberd', 'pike', 'javelin'];
        } else {
            weaponPref = ['greatsword', 'greataxe', 'javelin'];
        }
    } else if (classId === 'bard') {
        if (subcId === 'dance') {
            armorPref = ['studdedLeatherArmor', 'leatherArmor'];
            weaponPref = ['rapier', 'shortsword', 'dagger'];
        } else if (subcId === 'valor') {
            armorPref = ['breastplate', 'scaleMail', 'studdedLeatherArmor'];
            weaponPref = ['longsword', 'shieldEquipment', 'rapier'];
        } else {
            armorPref = ['leatherArmor', 'paddedArmor'];
            weaponPref = ['dagger', 'lightCrossbow', 'quarterstaff'];
        }
    } else if (classId === 'cleric') {
        if (subcId === 'lifeDomain' || subcId === 'warDomain') {
            armorPref = ['plateArmor', 'chainMail', 'splintArmor'];
            weaponPref = [subcId === 'warDomain' ? 'warhammer' : 'mace', 'shieldEquipment'];
        } else {
            armorPref = ['breastplate', 'scaleMail', 'studdedLeatherArmor'];
            weaponPref = ['mace', 'shieldEquipment', 'lightCrossbow'];
        }
    } else if (classId === 'druid') {
        armorPref = ['hideArmor', 'leatherArmor'];
        if (subcId === 'circleOfTheSea') {
            weaponPref = ['trident', 'shieldEquipment', 'quarterstaff'];
        } else if (subcId === 'circleOfTheMoon') {
            weaponPref = ['scimitar', 'shieldEquipment', 'quarterstaff'];
        } else {
            weaponPref = ['quarterstaff', 'dagger', 'sickle'];
        }
    } else if (classId === 'fighter') {
        armorPref = ['plateArmor', 'chainMail', 'splintArmor'];
        if (subcId === 'battleMaster') {
            weaponPref = ['halberd', 'glaive', 'greatsword'];
        } else if (subcId === 'champion') {
            weaponPref = ['greatsword', 'greataxe', 'maul'];
        } else if (subcId === 'banneret' || subcId === 'eldritchKnight') {
            weaponPref = ['longsword', 'shieldEquipment', 'javelin'];
        } else {
            weaponPref = ['greatsword', 'rapier', 'javelin'];
        }
    } else if (classId === 'monk') {
        armorPref = ['unarmored'];
        if (subcId === 'shadows') {
            weaponPref = ['shortsword', 'dagger'];
        } else {
            weaponPref = ['club', 'quarterstaff'];
        }
    } else if (classId === 'paladin') {
        armorPref = ['plateArmor', 'chainMail', 'splintArmor'];
        if (subcId === 'ancients') {
            weaponPref = ['halberd', 'glaive', 'shieldEquipment'];
        } else if (subcId === 'vengeance') {
            weaponPref = ['greatsword', 'greataxe', 'javelin'];
        } else {
            weaponPref = ['longsword', 'shieldEquipment', 'javelin'];
        }
    } else if (classId === 'ranger') {
        armorPref = ['breastplate', 'scaleMail', 'studdedLeatherArmor'];
        if (subcId === 'beastMaster' || subcId === 'gloomStalker') {
            weaponPref = ['longbow', 'shortsword', 'dagger'];
        } else if (subcId === 'hunter') {
            weaponPref = ['handCrossbow', 'shortsword', 'dagger'];
        } else {
            weaponPref = ['rapier', 'shieldEquipment', 'scimitar'];
        }
    } else if (classId === 'rogue') {
        armorPref = ['studdedLeatherArmor', 'leatherArmor'];
        if (subcId === 'assassin') {
            weaponPref = ['rapier', 'shortsword', 'dagger'];
        } else if (subcId === 'soulknife') {
            weaponPref = ['dagger', 'shortsword'];
        } else {
            weaponPref = ['rapier', 'shortbow', 'dagger'];
        }
    } else if (classId === 'sorcerer' || classId === 'wizard' || classId === 'warlock') {
        armorPref = ['unarmored'];
        if (classId === 'wizard' && subcId === 'bladesinger') {
            weaponPref = ['rapier', 'shortsword', 'dagger'];
        } else {
            weaponPref = ['dagger', 'quarterstaff', 'lightCrossbow'];
        }
    } else if (classId === 'psion') {
        armorPref = ['unarmored', 'studdedLeatherArmor', 'leatherArmor'];
        if (subcId === 'metamorph') {
            weaponPref = ['shortsword', 'dagger', 'quarterstaff'];
        } else {
            weaponPref = ['dagger', 'quarterstaff', 'lightCrossbow'];
        }
    } else if (classId === 'artificer') {
        if (subcId === 'armorer') {
            armorPref = ['plateArmor', 'chainMail'];
            weaponPref = ['shieldEquipment', 'quarterstaff', 'dagger'];
        } else if (subcId === 'artillerist') {
            armorPref = ['breastplate', 'scaleMail', 'studdedLeatherArmor'];
            weaponPref = ['pistol', 'musket', 'lightCrossbow', 'dagger'];
        } else {
            armorPref = ['breastplate', 'scaleMail', 'studdedLeatherArmor'];
            weaponPref = ['lightCrossbow', 'quarterstaff', 'dagger'];
        }
    }

    def.prefs.armor = armorPref;
    def.prefs.armamentSlot = weaponPref;

    // Metamagic options for Sorcerers
    if (classId === 'sorcerer') {
        if (subcId === 'aberrant') {
            def.prefs.metamagic = ['heightenedSpell', 'subtleSpell'];
        } else if (subcId === 'clockwork') {
            def.prefs.metamagic = ['carefulSpell', 'extendedSpell'];
        } else if (subcId === 'draconic') {
            def.prefs.metamagic = ['empoweredSpell', 'transmutedSpell'];
        } else if (subcId === 'spellfire') {
            def.prefs.metamagic = ['distantSpell', 'twinnedSpell'];
        } else if (subcId === 'wildMagic') {
            def.prefs.metamagic = ['quickenedSpell', 'seekingSpell'];
        }
    }

    // Eldritch Invocations for Warlocks
    if (classId === 'warlock') {
        if (subcId === 'archfeyPatron') {
            def.prefs.eldritchInvocations = ['pactOfTheChainFolder', 'investmentOfTheChainMaster', 'armorOfShadows', 'agonizingBlast', 'repellingBlast', 'ascendantStep'];
        } else if (subcId === 'celestialPatron') {
            def.prefs.eldritchInvocations = ['pactOfTheTomeFolder', 'fiendishVigor', 'maskOfManyFaces', 'mistyVisions', 'gazeOfTwoMinds', 'giftOfTheDepths'];
        } else if (subcId === 'fiendPatron') {
            def.prefs.eldritchInvocations = ['pactOfTheBladeFolder', 'thirstingBlade', 'eldritchSmite', 'devilSight', 'whispersOfTheGrave', 'eldritchMind'];
        } else if (subcId === 'greatOldOnePatron') {
            def.prefs.eldritchInvocations = ['eldritchSpear', 'lessonsOfTheFirstOnes', 'oneWithShadows', 'otherworldlyLeap', 'masterOfMyriadForms', 'agonizingBlast'];
        }
    }

    // Divine Order for Clerics
    if (classId === 'cleric') {
        if (subcId === 'lifeDomain' || subcId === 'warDomain') {
            def.prefs.divineOrder = ['protector'];
        } else {
            def.prefs.divineOrder = ['thaumaturge'];
        }
    }
    // Ensure total ability score points exactly equal 21 and no stat exceeds 12
    const stats = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    let currentSum = stats.reduce((sum, s) => sum + def[s], 0);

    // 1. Enforce the hard cap of 12 per stat before modifying totals
    for (const s of stats) {
        if (def[s] > 12) {
            currentSum -= (def[s] - 12);
            def[s] = 12;
        }
    }

    // 2. Add points if under 21, prioritizing the highest stat that is under 12
    while (currentSum < 21) {
        let maxKey = null;
        for (const s of stats) {
            if (def[s] < 12) {
                if (!maxKey || def[s] > def[maxKey]) {
                    maxKey = s;
                }
            }
        }
        // If all available stats are capped at 12, break to prevent infinite loop
        if (!maxKey) break;

        def[maxKey]++;
        currentSum++;
    }

    // 3. Remove points if over 21, targeting the lowest non-zero stat
    while (currentSum > 21) {
        let minKey = null;
        for (const s of stats) {
            if (def[s] > 0) {
                if (!minKey || def[s] < def[minKey]) {
                    minKey = s;
                }
            }
        }
        // If all stats are 0, break to prevent infinite loop
        if (!minKey) break;

        def[minKey]--;
        currentSum--;
    }
    if (seed) {
        // Keep the committed picks: replaying prunes the ones whose ids or conditions no longer hold.
        builder.applyRecipe(seed);
    } else {
        updateInputById(builder, 'level', LEVEL);
        updateInputById(builder, 'allocated_str', def.str);
        updateInputById(builder, 'allocated_dex', def.dex);
        updateInputById(builder, 'allocated_con', def.con);
        updateInputById(builder, 'allocated_int', def.int);
        updateInputById(builder, 'allocated_wis', def.wis);
        updateInputById(builder, 'allocated_cha', def.cha);
        updateInputById(builder, 'name', def.name);

        // Distribute origin pool (3 pts from background) to primary stats (max 2/stat)
        const originDist = distributePool(def, 3, 2);
        for (const stat of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
            if (originDist[stat] > 0) updateInputById(builder, `origin_${stat}`, originDist[stat]);
        }

        // Fill species / background / class in top-level slots (use applyRecipe)
        // Fill base slots (species, background, class)
        const baseSlots = [
            { slotId: 'species', propId: def.speciesId },
            { slotId: 'background', propId: def.background },
            { slotId: 'class', propId: def.classId },
        ];

        for (const { slotId, propId } of baseSlots) {
            const slots = findUnfilledSlots(builder);
            const target = slots.find(s => s.node.id === slotId);
            if (target) {
                fillSlotByPath(builder, target.path, propId);
            }
        }
    }
    updateInputById(builder, 'level', LEVEL);

    // Ensure def.prefs includes the target subclass ID under common slot ID variations
    if (!def.prefs) def.prefs = {};
    const subSlotKey = `${def.classId}Subclass`;
    def.prefs[subSlotKey] = [def.subcId];
    def.prefs['subclass'] = [def.subcId]; // Fallback key

    // Auto-fill will now naturally pick it up once the class node exposes the subclass slot!
    autoFill(builder, def.prefs);

    // Pools after autoFill (feats grant the ASI pool): top up or trim every pool to its limit.
    reconcilePools(builder, def);
    // A pool change can reveal or hide slots (rare); fill again if so.
    autoFill(builder, def.prefs);
    unblockSlots(builder, def.prefs);
    reconcilePools(builder, def);
    // Set character image to a matching portrait from public/portraits/
    // Set character image directly from public/subclass_headshot/
    const imgUrl = pickPortrait(def.subcId);
    if (imgUrl) {
        const renderableNodes = collectRenderableNodes(builder.propertyTree, builder.characterData);
        const levelNode = renderableNodes.find(n => n.type === 'Input' && n.node.id === 'level');
        if (levelNode) {
            builder.updateInput(levelNode.logicalPath, LEVEL);
        }
        const imageNode = renderableNodes.find(n => n.type === 'Input' && n.node.id === 'image');
        if (imageNode) {
            builder.updateInput(imageNode.logicalPath, imgUrl);
        }
    }    // Get final recipe
    const recipe = builder.getRecipe();

    // Get subclass display name
    const subName = builder.characterData.meta?.sub || def.sub;
    const backgroundName = builder.characterData.meta?.background || '';

    return {
        id: def.id,
        name: def.name,
        class: def.class,
        sub: subName,
        species: def.species,
        background: backgroundName,
        level: LEVEL,
        image: imgUrl,
        recipe
    };
}

// ─── Generate and write ───────────────────────────────────────────────────────

const outPath = resolve(root, 'src/data/sampleCharacters.json');
const FRESH = args.includes('--fresh');
// Committed samples seed the build (unless --fresh): valid picks are kept, invalid ones dropped, gaps filled.
const committed = new Map();
if (!FRESH && existsSync(outPath)) {
    for (const sample of JSON.parse(readFileSync(outPath, 'utf8'))) committed.set(sample.id, sample);
}

const slotKey = (slot) => JSON.stringify(slot.path);
/** Picks of `before` that are absent or different in `after` (removed), and picks of `after` that are new (added). */
function diffPicks(before, after) {
    const b = new Map(before.map(sl => [slotKey(sl), sl.propertyId]));
    const a = new Map(after.map(sl => [slotKey(sl), sl.propertyId]));
    const removed = [...b].filter(([k, v]) => a.get(k) !== v).map(([k, v]) => `${k.replace(/[{}"\[\]]/g, '').replace(/id:/g, '').replace(/slotIndex:/g, '#')}=${v}`);
    const added = [...a].filter(([k, v]) => b.get(k) !== v).map(([k, v]) => `${k.replace(/[{}"\[\]]/g, '').replace(/id:/g, '').replace(/slotIndex:/g, '#')}=${v}`);
    return { removed, added };
}

console.log(`\nGenerating ${CHARACTERS.length} sample characters at level ${LEVEL}${committed.size ? ' (seeded from committed recipes)' : ''}...\n`);

const results = [];
const churn = [];
let incomplete = 0;
for (const def of CHARACTERS) {
    if (def.subcId && !library.properties.has(def.subcId)) {
        console.log(`  Skipping ${def.id} (subclass '${def.subcId}' not found in DB)`);
        continue;
    }
    process.stdout.write(`  Building ${def.id}...`);
    const old = committed.get(def.id);
    try {
        const char = await buildCharacter(def, old ? old.recipe : null);
        results.push(char);
        const verify = driver.createBuilder();
        verify.applyRecipe(char.recipe);
        const ok = isBuilderComplete(collectRenderableNodes(verify.propertyTree, verify.characterData), verify.characterData);
        if (!ok) incomplete++;
        const { removed, added } = old ? diffPicks(old.recipe.slots, char.recipe.slots) : { removed: [], added: [] };
        churn.push({ id: def.id, kept: char.recipe.slots.length - added.length, removed, added });
        console.log(` ${ok ? '✓' : '✗ INCOMPLETE'}  (${char.recipe.slots.length} slots; -${removed.length} +${added.length})`);
    } catch (err) {
        console.error(` ✗  ERROR:`, err.stack || err);
        incomplete++;
        // Fall back to the committed sample (if any), else a minimal version
        results.push(old ?? {
            id: def.id,
            name: def.name,
            class: def.class,
            sub: def.sub,
            species: def.species,
            background: '',
            level: LEVEL,
            image: '',
            recipe: { inputs: [], slots: [] }
        });
    }
}

// Serialize: one compact JSON document, shipped as a lazily fetched asset (see src/app/samples.ts).
const serialized = results.map(char => ({
    id: char.id,
    name: char.name,
    class: char.class,
    sub: char.sub,
    species: char.species,
    background: char.background,
    level: char.level,
    image: char.image || '',
    recipe: char.recipe,
}));

writeFileSync(outPath, JSON.stringify(serialized) + '\n', 'utf8');
console.log(`\n✅ Written to ${outPath}`);
console.log(`   Total characters: ${results.length}, incomplete: ${incomplete}`);
if (committed.size) {
    console.log('\nPick churn per sample (removed = committed picks dropped or replaced, added = new picks):');
    for (const c of churn) {
        console.log(`  ${c.id}: kept ${c.kept}, removed ${c.removed.length}, added ${c.added.length}`);
        for (const r of c.removed) console.log(`      - ${r}`);
        for (const r of c.added) console.log(`      + ${r}`);
    }
}
if (incomplete > 0) process.exitCode = 1;
