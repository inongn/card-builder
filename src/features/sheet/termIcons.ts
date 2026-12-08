import type { CSSProperties } from 'react';

/**
 * Icon and colour of the closed vocabularies a sheet draws as icons: action types, damage types, spell slots,
 * class resources. Keys are matched case- and whitespace-insensitively inside activity time/range/duration text.
 */
export interface IconInfo { icon: string; color: string; shortName: string }

const TERM_ICONS: Record<string, IconInfo> = {
    'bonus action': { icon: 'warning', color: 'bonus', shortName: 'Bonus' }, // Triangle
    'atWill': { icon: '', color: 'accent', shortName: 'Special' }, // Dashed circle/loader
    'free action': { icon: 'auto_awesome', color: 'accent', shortName: 'Special' }, // Dashed circle/loader
    'action': { icon: 'circle', color: 'action', shortName: 'Action' },
    'reaction': { icon: 'emergency', color: 'reaction', shortName: 'Reaction' }, // Sparkle
    'ritual': { icon: 'self_improvement', color: 'accent', shortName: 'Ritual' },
    'bludgeoning': { icon: 'explosion', color: 'physical', shortName: 'Bludgeoning' },
    'piercing': { icon: 'ads_click', color: 'physical', shortName: 'Piercing' }, // Target/arrow feel
    'slashing': { icon: 'content_cut', color: 'physical', shortName: 'Slashing' }, // Nearest to sword/cut
    'fire': { icon: 'local_fire_department', color: 'fire', shortName: 'Fire' },
    'cold': { icon: 'ac_unit', color: 'cold', shortName: 'Cold' },
    'acid': { icon: 'water_drop', color: 'acid', shortName: 'Acid' },
    'lightning': { icon: 'bolt', color: 'lightning', shortName: 'Lightning' },
    'poison': { icon: 'test_tube', color: 'poison', shortName: 'Poison' },
    'necrotic': { icon: 'skull', color: 'necrotic', shortName: 'Necrotic' },
    'radiant': { icon: 'light_mode', color: 'radiant', shortName: 'Radiant' },
    'force': { icon: 'flare', color: 'force', shortName: 'Force' },
    'thunder': { icon: 'graphic_eq', color: 'thunder', shortName: 'Thunder' }, // Waveform
    'psychic': { icon: 'psychology', color: 'psychic', shortName: 'Psychic' },
    'instantaneous': { icon: 'bolt', color: 'accent', shortName: 'Instant' },
    'healing': { icon: 'favorite', color: 'healing', shortName: 'Healing' },

    'concentration, up to ': { icon: 'psychology', color: 'accent', shortName: 'Concentration' },
    'spellSlot': { icon: 'filter_none', color: 'spell', shortName: 'Spell Slot' },
    'level1SpellSlot': { icon: 'filter_1', color: 'spell', shortName: 'Spell Slot' },
    'level2SpellSlot': { icon: 'filter_2', color: 'spell', shortName: 'Spell Slot' },
    'level3SpellSlot': { icon: 'filter_3', color: 'spell', shortName: 'Spell Slot' },
    'level4SpellSlot': { icon: 'filter_4', color: 'spell', shortName: 'Spell Slot' },
    'level5SpellSlot': { icon: 'filter_5', color: 'spell', shortName: 'Spell Slot' },
    'level6SpellSlot': { icon: 'filter_6', color: 'spell', shortName: 'Spell Slot' },
    'level7SpellSlot': { icon: 'filter_7', color: 'spell', shortName: 'Spell Slot' },
    'level8SpellSlot': { icon: 'filter_8', color: 'spell', shortName: 'Spell Slot' },
    'level9SpellSlot': { icon: 'filter_9', color: 'spell', shortName: 'Spell Slot' },
    'adrenalineRush': { icon: 'air', color: 'action', shortName: 'Adrenaline Rush' },
    'secondWind': { icon: 'air', color: 'healing', shortName: 'Second Wind' },
    'layOnHands': { icon: 'front_hand', color: 'healing', shortName: 'Hands' }, // Or 'pan_tool_alt'
    'channelDivinity': { icon: 'auto_awesome', color: 'radiant', shortName: 'Channel Divinity' },
    'clericChannelDivinity': { icon: 'blur_circular', color: 'radiant', shortName: 'Channel Divinity' },
    'giantAncestry': { icon: 'terrain', color: 'accent', shortName: 'Giant Ancestry' },
    'stonecunning': { icon: 'diamond', color: 'accent', shortName: 'Stonecunning' },
    'tireless': { icon: 'air', color: 'healing', shortName: 'Tireless' },
    'dreadfulStrike': { icon: 'remove_red_eye', color: 'necrotic', shortName: 'Tireless' },
    'chillingRetribution': { icon: 'ac_unit', color: 'cold', shortName: 'Chilling Retribution' },
    'favoredEnemy': { icon: 'my_location', color: 'fire', shortName: 'Favored Enemy' },
    'naturesVeil': { icon: 'forest', color: 'action', shortName: 'Nature\'s Veil' },
    'wholenessOfBody': { icon: 'self_improvement', color: 'healing', shortName: 'Wholeness' },
    'focusPoints': { icon: 'filter_none', color: 'action', shortName: 'Focus' },
    '1 focusPoints': { icon: 'filter_1', color: 'action', shortName: 'Focus' },
    '2 focusPoints': { icon: 'filter_2', color: 'action', shortName: 'Focus' },
    '3 focusPoints': { icon: 'filter_3', color: 'action', shortName: 'Focus' },
    '4 focusPoints': { icon: 'filter_4', color: 'action', shortName: 'Focus' },
    '5 focusPoints': { icon: 'filter_5', color: 'action', shortName: 'Focus' },
    '6 focusPoints': { icon: 'filter_6', color: 'action', shortName: 'Focus' },
    '7 focusPoints': { icon: 'filter_7', color: 'action', shortName: 'Focus' },
    'flurryOfHealingAndHarm': { icon: 'back_hand', color: 'fire', shortName: 'Flurry of Healing and Harm' }, // Concentric circles
    'sneak': { icon: 'colorize', color: 'fire', shortName: 'Sneak' }, // Closest to dagger/pointy
    'rage': { icon: 'show_chart', color: 'fire', shortName: 'Rage' }, // Pulse alternative
    'bardicInspiration': { icon: 'music_note', color: 'healing', shortName: 'Bardic Inspiration' },
    'wildShape': { icon: 'cyclone', color: 'action', shortName: 'Channel Nature' },
    'naturalRecoveryRestore': { icon: 'hive', color: 'healing', shortName: 'Natural Recovery: Restore' },
    'naturalRecoveryCast': { icon: 'spa', color: 'healing', shortName: 'Natural Recovery: Cast' },
    'wildResurgence': { icon: 'nature', color: 'fire', shortName: 'Wild Resurgence' },
    'natureMagician': { icon: 'auto_awesome', color: 'fire', shortName: 'Nature Magician' },
    'sorceryPoints': { icon: 'filter_none', color: 'psychic', shortName: 'Sorcery Points' },
    '1 sorceryPoints': { icon: 'filter_1', color: 'psychic', shortName: '1 Sorcery Point' },
    '2 sorceryPoints': { icon: 'filter_2', color: 'psychic', shortName: '2 Sorcery Points' },
    '3 sorceryPoints': { icon: 'filter_3', color: 'psychic', shortName: '3 Sorcery Points' },
    '4 sorceryPoints': { icon: 'filter_4', color: 'psychic', shortName: '4 Sorcery Points' },
    '5 sorceryPoints': { icon: 'filter_5', color: 'psychic', shortName: '5 Sorcery Points' },
    '6 sorceryPoints': { icon: 'filter_6', color: 'psychic', shortName: '6 Sorcery Points' },
    '7 sorceryPoints': { icon: 'filter_7', color: 'psychic', shortName: '7 Sorcery Points' },
    'pactMagicSpellSlot': { icon: 'filter_none', color: 'spell', shortName: 'Spell Slots' },
    'psionicEnergyDice': { icon: 'stream', color: 'psychic', shortName: 'Psionic Die' }, // Geometric shape for dice
    'telekineticMovement': { icon: 'control_camera', color: 'psychic', shortName: 'Telekinetic Movement' }, // Geometric shape for dice
    'psiPoweredLeap': { icon: 'redo', color: 'psychic', shortName: 'Psi Powered Leap' },
    'guardedMind': { icon: 'shield', color: 'psychic', shortName: 'Guarded Mind' },
    'bulwarkOfForce': { icon: 'cyclone', color: 'psychic', shortName: 'Bulwark of Force' },
    'telekineticMaster': { icon: 'front_hand', color: 'psychic', shortName: 'Telekinesis' },
    'superiorityDice': { icon: 'military_tech', color: 'fire', shortName: 'Superiority Die' },
    'breathWeapon': { icon: 'airwave', color: 'action', shortName: 'Breath Weapon' },
    'indomitable': { icon: 'emoji_events', color: 'radiant', shortName: 'Indomitable' },
    'arcaneRecovery': { icon: 'auto_stories', color: 'spell', shortName: 'Arcane Recovery' },
    'magicalCunning': { icon: 'lightbulb', color: 'spell', shortName: 'Magical Cunning' },
    'sorcerousRestoration': { icon: 'replay', color: 'psychic', shortName: 'Sorcerous Restoration' },
    'uncannyMetabolism': { icon: 'speed', color: 'healing', shortName: 'Uncanny Metabolism' },
    'paladinsSmite': { icon: 'flash_on', color: 'radiant', shortName: 'Paladin\'s Smite' },
    'faithfulSteed': { icon: 'pets', color: 'radiant', shortName: 'Faithful Steed' },
    'actionSurge': { icon: 'show_chart', color: 'fire', shortName: 'Action Surge' },
    'hitDice': { icon: 'casino', color: 'healing', shortName: 'Hit Die' },
    'draconicFlight': { icon: 'flutter_dash', color: 'action', shortName: 'Draconic Flight' },
    'largeForm': { icon: 'open_in_full', color: 'accent', shortName: 'Large Form' },
    'self': { icon: 'person_pin_circle', color: 'accent', shortName: 'Self' },
    'touch': { icon: 'back_hand', color: 'accent', shortName: 'Touch' },
    'limited': { icon: 'replay', color: 'accent', shortName: 'Limited' },
    'bloodthirstResource': { icon: 'water_drop', color: 'fire', shortName: 'Bloodthirst' },
    'warriorOfTheGods': { icon: 'storm', color: 'radiant', shortName: 'Warrior of the Gods' },
    'gloriousDefense': { icon: 'shield', color: 'fire', shortName: 'Glorious Defense' },
    'elementalRebuke': { icon: 'mode_standby', color: 'action', shortName: 'Elemental Rebuke' },
    'mistyWanderer': { icon: 'dehaze', color: 'psychic', shortName: 'Misty Wanderer' },
    'wardingFlare': { icon: 'flare', color: 'fire', shortName: 'Warding Flare' },
    'coronaOfLight': { icon: 'wb_sunny', color: 'fire', shortName: 'Corona of Light' },
    'warPriest': { icon: 'shield', color: 'radiant', shortName: 'War Priest' },
    'bladesong': { icon: 'music_note', color: 'psychic', shortName: 'Bladesong' },
    'innateSorcery': { icon: 'auto_mode', color: 'psychic', shortName: 'Innate Sorcery' },
    'restoreBalance': { icon: 'settings', color: 'accent', shortName: 'Restore Balance' },
    'moonlightStep': { icon: 'dark_mode', color: 'thunder', shortName: 'Moonlight Step' },
    'cosmicOmen': { icon: 'auto_awesome', color: 'radiant', shortName: 'Cosmic Omen' },
    'starMap': { icon: 'map', color: 'radiant', shortName: 'Star Map' },
    'stepsOfTheFey': { icon: 'radio_button_checked', color: 'psychic', shortName: 'Steps of the Fey' },
    'healingLight': { icon: 'flare', color: 'radiant', shortName: 'Healing Light' },
    'darkOnesOwnLuck': { icon: 'water_drop', color: 'fire', shortName: 'Dark One\'s Luck' },
    'luckPoints': { icon: 'control_point', color: 'action', shortName: 'Luck Points' },
    'recoverVitality': { icon: 'health_and_safety', color: 'healing', shortName: 'Recover Vitality' },
    'dauntingRoar': { icon: 'graphic_eq', color: 'fire', shortName: 'DauntingRoar' },
    'forestGnomeSpeakWithAnimalsUses': { icon: 'graphic_eq', color: 'action', shortName: 'Speak With Animals' },
    'flashOfGeniusResource': { icon: 'lightbulb', color: 'radiant', shortName: 'Flash of Genius' },
    'experimentalElixirResource': { icon: 'local_pharmacy', color: 'healing', shortName: 'Experimental Elixir' },
    'illuminatedCartography': { icon: 'map', color: 'fire', shortName: 'Illuminated Cartography' },
    'giantStatureResource': { icon: 'expand', color: 'bonus', shortName: 'Giant Stature Uses' },
    'joltToLifeResource': { icon: 'flash_on', color: 'necrotic', shortName: 'Jolt to Life' },
    'sentinelAtDeathsDoor': {
        icon: 'timer_off', color: 'necrotic', shortName: 'Sentinel'
    },
    'arcaneShot': {
        icon: 'gps_fixed', color: 'radiant', shortName: 'Arcane Shot'
    },
    'formOfDread': {
        icon: 'dark_mode', color: 'necrotic', shortName: 'Form of Dread'
    },
    'wailsFromTheGraveResource': {
        icon: 'graphic_eq', color: 'necrotic', shortName: 'Wails From The Grave'
    }
};

// Normalized lookup: lowercase, no whitespace.
const NORMALIZED = new Map(Object.entries(TERM_ICONS).map(([k, v]) => [k.toLowerCase().replace(/\s+/g, ''), v]));

const KEYS = Object.keys(TERM_ICONS).sort((a, b) => b.length - a.length);

/** Matches any term key (longest first) as a whole word. */
export const TERM_PATTERN = new RegExp(`\\b(${KEYS.join('|')})\\b`, 'gi');

export function getIconInfo(text: string | null | undefined): IconInfo | null {
    if (!text) return null;
    return NORMALIZED.get(text.toLowerCase().replace(/\s+/g, '')) ?? null;
}

export type TermPart = { type: 'text'; content: string } | { type: 'icon'; info: IconInfo; text: string };

/** Splits `text` into plain runs and recognized icon terms. */
export function splitTerms(text: string): TermPart[] {
    const parts: TermPart[] = [];
    const regex = new RegExp(TERM_PATTERN);
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
        if (m.index > last) parts.push({ type: 'text', content: text.slice(last, m.index) });
        const info = getIconInfo(m[0]);
        parts.push(info ? { type: 'icon', info, text: m[0] } : { type: 'text', content: m[0] });
        last = regex.lastIndex;
    }
    if (last < text.length) parts.push({ type: 'text', content: text.slice(last) });
    return parts;
}

/**
 * Class and colour of a term's icon. The colour is one of the `--color-*` tokens named by the term table, so it is an
 * inline style, except the accent: that is the `icon-accent` class, which the print stylesheet can recolour.
 */
export const termIconProps = (info: IconInfo | null | undefined, sizeClass: string): { className: string; style?: CSSProperties } => {
    if (!info) return { className: sizeClass };
    if (info.color === 'accent') return { className: `${sizeClass} icon-accent` };
    return { className: sizeClass, style: { color: `var(--color-${info.color})` } };
};
