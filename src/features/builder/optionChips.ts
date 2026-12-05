/* eslint-disable @typescript-eslint/no-explicit-any -- options are data-driven library nodes with open shapes */
import { describeAc, describeDamage } from '../../engine/sheet';
import { term } from '../../i18n/terms';
import { isSpell } from './optionLists';
import type { GetProperty } from './optionLists';

type Opt = Record<string, any>;
type Translate = (key: string, fallback?: string) => string;

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** `AC: ...` line of an option (armor, shields), or null. */
export function formatAcCalculation(option: Opt | null | undefined, attributes: Opt | null | undefined, t: Translate, lang: string): string | null {
    const ac = describeAc(option, attributes);
    if (!ac) return null;

    const acLabel = t('builder.ac', 'AC');
    const name = (ability: string): string => term(lang, 'abilities', ability) as string;
    const upTo = t('builder.upTo', ', up to ');

    switch (ac.kind) {
        case 'unarmored':
            return `${acLabel}: ${['10', ...ac.abilities.map(name)].join(' + ')}`;
        case 'bonus':
            return `${acLabel}: +${ac.text}`;
        case 'value':
            return `${acLabel}: ${ac.value}`;
        case 'dexCap':
            return `${acLabel}: ${ac.base} + ${name('dex')}${upTo}${ac.cap}`;
        case 'dex':
            return `${acLabel}: ${ac.base} + ${name('dex')}`;
        case 'formula': {
            const formatted = ac.expr
                .replace(/stats\.dex\.mod/g, name('dex'))
                .replace(/stats\.con\.mod/g, name('con'))
                .replace(/stats\.wis\.mod/g, name('wis'))
                .replace(/stats\.cha\.mod/g, name('cha'))
                .replace(/stats\.str\.mod/g, name('str'))
                .replace(/stats\.int\.mod/g, name('int'))
                .replace(/Math\.min\((\d+),\s*[^)]+\)/g, `${name('dex')}${upTo}$1`)
                .replace(/Math\.min\([^,]+,\s*(\d+)\)/g, `${name('dex')}${upTo}$1`);
            return `${acLabel}: ${formatted}`;
        }
        case 'text':
            return `${acLabel}: ${ac.text}`;
    }
}

/** `1d8 Slashing`-style damage chip of an option, or null. */
export function formatDamageMeta(option: Opt, lang: string): string | null {
    const damage = describeDamage(option);
    if (!damage) return null;
    const type = damage.type;
    const formattedType = term(lang, 'damageTypes', type.toLowerCase()) ?? (type ? capitalize(type) : '');
    if (damage.roll && formattedType) return `${damage.roll} ${formattedType}`;
    if (damage.roll) return damage.roll;
    if (formattedType) return formattedType;
    return null;
}

const SCHOOLS = ['abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation'];

/** Weapon property tags/names -> chip key and English label. */
const WEAPON_PROPERTIES: Record<string, [string, string]> = {
    light: ['light', 'Light'],
    heavy: ['heavy', 'Heavy'],
    twohanded: ['twoHanded', 'Two-Handed'],
    'two-handed': ['twoHanded', 'Two-Handed'],
    versatile: ['versatile', 'Versatile'],
    reach: ['reach', 'Reach'],
    thrown: ['thrown', 'Thrown'],
    loading: ['loading', 'Loading'],
    ammunition: ['ammunition', 'Ammunition'],
};

/** The chips of an option card: spell school and kind, weapon classification/properties/damage, or armor kind and AC. */
export function getOptionChips(option: Opt, getProperty: GetProperty, characterData: Opt | null | undefined, t: Translate, lang: string): string[] {
    let fullOpt = option;
    if (!fullOpt.children && getProperty) {
        const fetched = getProperty(fullOpt.id);
        if (fetched) fullOpt = { ...fullOpt, ...fetched };
    }

    const chips: string[] = [];
    const tags: string[] = fullOpt.tags || [];
    const vars: Opt = fullOpt.variables || {};

    if (isSpell(fullOpt)) {
        const school = tags.find(tag => SCHOOLS.includes(tag.toLowerCase()));
        if (school) chips.push(t(`builder.chips.${school.toLowerCase()}`, capitalize(school)));

        if (tags.includes('damageSpell')) chips.push(t('builder.chips.damage', 'Damage'));
        else if (tags.includes('healingSpell')) chips.push(t('builder.chips.healing', 'Healing'));
        else chips.push(t('builder.chips.utility', 'Utility'));
        return chips;
    }

    const isWeapon = tags.includes('weaponAttack') || tags.includes('simple') || tags.includes('martial') || vars.classification || fullOpt.mechanic?.pattern === 'attack' || fullOpt.mechanic?.blocks?.[0]?.pattern === 'attack';

    if (isWeapon) {
        // 1. Classification (melee / ranged / finesse)
        let classification = vars.classification;
        if (!classification) {
            const mechanic = fullOpt.mechanic;
            const block = mechanic?.pattern === 'attack' ? mechanic : mechanic?.blocks?.[0];
            if (block?.attack?.classification) classification = block.attack.classification;
        }
        if (!classification) {
            if (tags.includes('finesse')) classification = 'finesse';
            else if (tags.includes('ranged')) classification = 'ranged';
            else if (tags.includes('melee')) classification = 'melee';
        }
        if (classification) chips.push(t(`builder.chips.${String(classification).toLowerCase()}`, capitalize(String(classification))));

        // 2. Properties (light / heavy / two-handed / versatile / reach / thrown / ...)
        const added = new Set<string>();
        if (vars.property) {
            const propStr = String(vars.property).toLowerCase();
            for (const [k, [key, label]] of Object.entries(WEAPON_PROPERTIES)) {
                if (propStr.includes(k) && !added.has(key)) {
                    added.add(key);
                    chips.push(t(`builder.chips.${key}`, label));
                }
            }
        }
        for (const tag of tags) {
            const lower = String(tag).toLowerCase();
            const prop = WEAPON_PROPERTIES[lower];
            if (prop && !added.has(prop[0])) {
                added.add(prop[0]);
                chips.push(t(`builder.chips.${prop[0]}`, prop[1]));
            }
        }

        // 3. Damage (XdY type)
        const damage = formatDamageMeta(fullOpt, lang);
        if (damage) chips.push(damage);
        return chips;
    }

    // Equipment / armor
    const isEquipment = tags.includes('item') || vars.classification || vars.damageType || tags.some(tag => tag.includes('Armor') || tag.includes('Weapon'));
    if (isEquipment) {
        if (vars.classification) chips.push(t(`builder.chips.${String(vars.classification).toLowerCase()}`, capitalize(String(vars.classification))));
        if (vars.category) chips.push(t(`builder.chips.${String(vars.category).toLowerCase()}`, capitalize(String(vars.category))));
        if (vars.property) {
            chips.push(String(vars.property)
                .replace(/([A-Z])/g, ' $1')
                .trim()
                .split(' ')
                .map(w => capitalize(w))
                .join('-'));
        }

        if (tags.includes('lightArmor')) chips.push(t('builder.chips.lightArmor', 'Light'));
        else if (tags.includes('mediumArmor')) chips.push(t('builder.chips.mediumArmor', 'Medium'));
        else if (tags.includes('heavyArmor')) chips.push(t('builder.chips.heavyArmor', 'Heavy'));
        else if (tags.includes('shieldEquipment') || fullOpt.id === 'shieldEquipment') chips.push(t('builder.chips.shield', 'Shield'));

        const ac = formatAcCalculation(fullOpt, characterData?.attributes, t, lang);
        if (ac) chips.push(ac);
    }
    return chips;
}
