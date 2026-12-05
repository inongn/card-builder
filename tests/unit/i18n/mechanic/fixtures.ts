/** Hand-built activities covering the interesting shapes of the mechanic schema. */
export const character = {
    meta: { level: 5 },
    attributes: { spellcasting: { attack: 7, save: 15 }, prof: 3 },
    resources: [{ id: 'level1SpellSlot' }, { id: 'level2SpellSlot' }, { id: 'level3SpellSlot' }],
    activities: [],
};

export const attack = {
    id: 'bite', name: 'Bite', time: 'action', range: '5 feet',
    mechanic: {
        pattern: 'attack', attack: { classification: 'melee', bonus: 5 },
        hit: { type: 'damage', dice: { count: 1, sides: 8, bonus: 3 }, damageType: 'piercing' },
    },
};

export const saveHalf = {
    id: 'burst', name: 'Burst', time: 'action', range: '60 feet',
    mechanic: {
        pattern: 'save', save: { ability: 'dex', dc: 15 },
        target: { aoe: { shape: 'sphere', size: 20 }, range: '60 feet' },
        failure: [{ type: 'damage', dice: { count: 8, sides: 6 }, damageType: 'fire' }, { type: 'condition', condition: 'prone' }],
        success: { halfDamage: true },
    },
};

export const auraSuccession = {
    id: 'aura', name: 'Aura', time: 'action', range: 'self', duration: 'Concentration, up to 1 minute',
    mechanic: {
        blocks: [
            { $k: 'aura/aura:mechanic.blocks[0]', pattern: 'aura', target: { aoe: { shape: 'emanation', size: 10 }, range: 'self' }, text: 'a bright light', difficultTerrain: true },
            { name: 'Burn', pattern: 'save', save: { ability: 'con', dc: 14 }, target: { type: 'multiple' }, failure: { type: 'damage', dice: { count: 2, sides: 6 }, damageType: 'radiant' } },
        ],
    },
};

export const healingUpcast = {
    id: 'cureWounds', name: 'Cure Wounds', time: 'action', range: 'touch', resource: 'level1SpellSlot',
    mechanic: {
        pattern: 'healing', target: { type: 'touch' }, healing: { dice: { count: 1, sides: 8, bonus: 3 } },
        upcast: { modifications: [{ path: 'healing.dice.count', add: 1 }] },
    },
};

export const warlockUpcast = {
    id: 'hex', name: 'Hex Bolt', time: 'action', range: '120 feet', resource: 'level1SpellSlot',
    mechanic: {
        pattern: 'attack', attack: { classification: 'ranged' },
        hit: { type: 'damage', dice: { count: 2, sides: 8 }, damageType: 'force' },
        upcast: { modifications: [{ path: 'hit.dice.count', add: 1 }] },
    },
};
export const warlock = {
    meta: { level: 5 }, attributes: { spellcasting: { attack: 7, save: 15 }, pactSlotLevel: 3 },
    resources: [{ id: 'pactMagicSpellSlot' }], activities: [],
};

export const choice = {
    id: 'choose', name: 'Choose', time: 'action', range: 'self',
    mechanic: {
        mode: 'choice',
        blocks: [
            { name: 'Fire', pattern: 'automatic', payloads: { type: 'damage', dice: { count: 1, sides: 6 }, damageType: 'fire' } },
            { name: 'Cold', pattern: 'automatic', payloads: { type: 'damage', dice: { count: 1, sides: 6 }, damageType: 'cold' } },
        ],
    },
};

export const statblockAction = {
    id: 'claw', name: '@@entry@@', time: 'action', range: '5 feet', subject: 'The beast', subjectEs: 'La bestia',
    mechanic: {
        pattern: 'attack', attack: { classification: 'melee', bonus: 4 },
        hit: { type: 'damage', dice: { count: 1, sides: 6, bonus: 2 }, damageType: 'slashing' },
    },
};

export const es = {
    bite: { name: 'Mordisco' },
    burst: { name: 'Estallido' },
    $mechanic: { texts: { 'aura/aura:mechanic.blocks[0].text': { text: 'una luz brillante', source: '' } }, labels: {} },
};
