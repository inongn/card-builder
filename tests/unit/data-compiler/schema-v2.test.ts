import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSchemas } from '../../../tools/data-compiler/validate.js';

const REPO = resolve(__dirname, '../../..');
const { mechanic } = loadSchemas(REPO);

const payload = (p: object): boolean => mechanic({ pattern: 'automatic', payloads: [p] }) as boolean;
const trigger = (t: object): boolean => mechanic({ pattern: 'automatic', trigger: t, payloads: [{ type: 'text', text: 'x' }] }) as boolean;

describe('schema v2: common duration', () => {
    it.each([
        'start_of_your_next_turn', 'end_of_its_next_turn', 'end_of_current_turn',
        { for: { amount: 1, unit: 'minute' } }, { for: { amount: '$(meta.level)', unit: 'hour' } }, { while: 'raging' }, { while: 'active' },
    ])('accepts %j on a text payload', d => {
        expect(payload({ type: 'text', text: 'x', duration: d })).toBe(true);
    });
    it.each(['forever', { for: { amount: 1, unit: 'fortnight' } }, { while: 'sleeping' }, { for: { amount: 1 } }])('rejects %j', d => {
        expect(payload({ type: 'text', text: 'x', duration: d })).toBe(false);
    });
});

describe('schema v2: action', () => {
    it('accepts single, options, all, attack count and companion actor', () => {
        expect(payload({ type: 'action', action: 'dash' })).toBe(true);
        expect(payload({ type: 'action', options: ['disengage', 'hide'] })).toBe(true);
        expect(payload({ type: 'action', all: ['disengage', 'dodge'] })).toBe(true);
        expect(payload({ type: 'action', action: 'attack', attackName: 'Rend', count: 2 })).toBe(true);
        expect(payload({ type: 'action', action: 'attack', actor: 'familiar', free: true })).toBe(true);
    });
    it('keeps the legacy shape valid and rejects bad values', () => {
        expect(payload({ type: 'action', actionType: 'attack', text: 'x' })).toBe(true);
        expect(payload({ type: 'action', action: 'fly' })).toBe(false);
        expect(payload({ type: 'action', options: ['dash'] })).toBe(false);
    });
});

describe('schema v2: cast', () => {
    it('accepts spell with flags', () => {
        expect(payload({ type: 'cast', spell: 'command', noSlot: true, noMaterial: true, castingTime: 'bonus_action', duration: { while: 'active' } })).toBe(true);
    });
    it('rejects bad values and unknown fields', () => {
        expect(payload({ type: 'cast', spell: 'command', castingTime: 'minute' })).toBe(false);
        expect(payload({ type: 'cast', spell: 'command', slot: 1 })).toBe(false);
    });
});

describe('schema v2: rollModifier', () => {
    it('accepts the structured form', () => {
        expect(payload({
            type: 'rollModifier', mode: 'bonus', dice: '1d8',
            rolls: [{ kind: 'check', ability: 'dex', skill: 'stealth' }, { kind: 'initiative' }], scope: 'next', duration: 'end_of_your_next_turn',
        })).toBe(true);
        expect(payload({ type: 'rollModifier', mode: 'disadvantage', rolls: [{ kind: 'attack' }], attackTarget: 'othersThanYou' })).toBe(true);
        expect(payload({ type: 'rollModifier', mode: 'advantage', rolls: [{ kind: 'attack' }], who: 'attackersAgainst' })).toBe(true);
        expect(payload({ type: 'rollModifier', mode: 'floor', value: 10, rolls: [{ kind: 'd20Test' }] })).toBe(true);
    });
    it('keeps the legacy shape valid and rejects bad values', () => {
        expect(payload({ type: 'rollModifier', modifierType: 'add', targetRolls: 'attack', dice: '1d4', against: 'target' })).toBe(true);
        expect(payload({ type: 'rollModifier', mode: 'luck' })).toBe(false);
        expect(payload({ type: 'rollModifier', mode: 'bonus', rolls: [{ kind: 'sneeze' }] })).toBe(false);
        expect(payload({ type: 'rollModifier', mode: 'bonus', rolls: [{ ability: 'dex' }] })).toBe(false);
        expect(payload({ type: 'rollModifier', mode: 'bonus', who: 'everyone' })).toBe(false);
    });
});

describe('schema v2: damageReduction', () => {
    it('accepts amount keywords, source, setHp', () => {
        expect(payload({ type: 'damageReduction', amount: '1d10+$(stats.dex.mod)', source: 'triggering' })).toBe(true);
        expect(payload({ type: 'damageReduction', amount: 'half', cancelsCriticalHit: true })).toBe(true);
        expect(payload({ type: 'damageReduction', then: { setHp: 1 } })).toBe(true);
        expect(payload({ type: 'damageReduction', halve: true })).toBe(true);
    });
    it('rejects bad values', () => {
        expect(payload({ type: 'damageReduction', source: 'moon' })).toBe(false);
        expect(payload({ type: 'damageReduction', then: { setHp: 1, kill: true } })).toBe(false);
    });
});

describe('schema v2: damage timing / extra', () => {
    it('accepts timing and extra', () => {
        expect(payload({ type: 'damage', dice: '2d4', damageType: 'acid', timing: { at: 'endOfTurn', of: 'target', next: true } })).toBe(true);
        expect(payload({ type: 'damage', dice: '1d6', damageType: 'force', extra: true, timing: { at: 'onHit', of: 'you', oncePerTurn: true } })).toBe(true);
    });
    it('rejects bad timing', () => {
        expect(payload({ type: 'damage', dice: '1d6', timing: { at: 'noon' } })).toBe(false);
        expect(payload({ type: 'damage', dice: '1d6', timing: { of: 'you' } })).toBe(false);
        expect(payload({ type: 'damage', dice: '1d6', extra: 'yes' })).toBe(false);
    });
});

describe('schema v2: statModifier', () => {
    it('accepts multiply and the new stats', () => {
        expect(payload({ type: 'statModifier', stat: 'speed', operation: 'multiply', value: 0.5, duration: 'start_of_your_next_turn' })).toBe(true);
        expect(payload({ type: 'statModifier', stat: 'jump', operation: 'multiply', value: 2, duration: { for: { amount: 1, unit: 'turn' } } })).toBe(true);
        expect(payload({ type: 'statModifier', stat: 'reach', operation: 'add', value: 5 })).toBe(true);
    });
    it('rejects an unknown operation', () => {
        expect(payload({ type: 'statModifier', stat: 'speed', operation: 'halve', value: 1 })).toBe(false);
    });
});

describe('schema v2: restriction', () => {
    it('accepts blocks', () => {
        expect(payload({ type: 'restriction', blocks: ['reactions', 'opportunityAttacks'], duration: 'start_of_its_next_turn' })).toBe(true);
    });
    it('rejects empty or unknown blocks', () => {
        expect(payload({ type: 'restriction', blocks: [] })).toBe(false);
        expect(payload({ type: 'restriction', blocks: ['sleeping'] })).toBe(false);
    });
});

describe('schema v2: light and sense', () => {
    it('accepts light', () => {
        expect(payload({ type: 'light', bright: 10, dim: 10 })).toBe(true);
        expect(payload({ type: 'light', dim: '$(range)' })).toBe(true);
        expect(payload({ type: 'light', bright: 'wide' })).toBe(true);
        expect(payload({ type: 'light', bright: true })).toBe(false);
    });
    it('accepts sense', () => {
        expect(payload({ type: 'sense', kind: 'telepathy', count: 3, range: 1000 })).toBe(true);
        expect(payload({ type: 'sense', kind: 'knowLocation' })).toBe(true);
        expect(payload({ type: 'sense', kind: 'perceiveThrough', duration: 'end_of_your_next_turn' })).toBe(true);
    });
    it('rejects bad senses', () => {
        expect(payload({ type: 'sense', kind: 'smell' })).toBe(false);
    });
});

describe('schema v2: defense', () => {
    it('accepts duration and except', () => {
        expect(payload({ type: 'defense', defense: 'resistance', damageTypes: 'all', except: ['force', 'necrotic'], duration: { while: 'raging' } })).toBe(true);
        expect(payload({ type: 'defense', defense: 'resistance', damageTypes: ['fire'], end: 'end_of_your_next_turn' })).toBe(true);
    });
    it('rejects a non-array except', () => {
        expect(payload({ type: 'defense', defense: 'resistance', except: 'force' })).toBe(false);
    });
});

describe('schema v2: triggers', () => {
    it('accepts the new events and modifiers', () => {
        expect(trigger({ event: 'take_action', actionFilter: { action: 'influence' } })).toBe(true);
        expect(trigger({ event: 'hit_with_attack', attackFilter: { type: 'weaponOrUnarmed' }, while: 'raging', frequency: 'oncePerTurn' })).toBe(true);
        expect(trigger({ event: ['restore_hit_points', 'finish_long_rest'], subject: 'creature' })).toBe(true);
    });
    it('rejects bad values', () => {
        expect(trigger({ event: 'take_action', actionFilter: { action: 'fly' } })).toBe(false);
        expect(trigger({ event: 'take_action', actionFilter: {} })).toBe(false);
        expect(trigger({ event: 'take_damage', while: 'sleeping' })).toBe(false);
        expect(trigger({ event: 'take_damage', frequency: 'twicePerTurn' })).toBe(false);
        expect(trigger({ event: 'sneeze' })).toBe(false);
    });
});

describe('schema v2: choice prompt and narrative', () => {
    it('accepts prompts on blocks and choice payloads', () => {
        expect(mechanic({ mode: 'choice', prompt: 'chooseOne', blocks: [] })).toBe(true);
        expect(mechanic({ mode: 'choice', prompt: { rollTable: { dice: '1d6' } }, blocks: [] })).toBe(true);
        expect(payload({ type: 'choice', prompt: 'transformation', options: [{ name: 'a' }] })).toBe(true);
    });
    it('rejects bad prompts', () => {
        expect(mechanic({ prompt: 'pickAny', blocks: [] })).toBe(false);
        expect(mechanic({ prompt: { rollTable: {} }, blocks: [] })).toBe(false);
    });
    it('accepts narrative payloads', () => {
        expect(payload({ type: 'narrative', source: 'summary' })).toBe(true);
        expect(payload({ type: 'narrative', source: 'description' })).toBe(false); // description is not used on activities
        expect(payload({ type: 'narrative', source: 'flavor' })).toBe(false);
    });
});

describe('payload strictness (no legacy untyped branch)', () => {
    it('rejects an unknown payload type and a typed payload without its required fields', () => {
        expect(payload({ type: 'sense' })).toBe(false);
        expect(payload({ type: 'senze', kind: 'telepathy' })).toBe(false);
        expect(payload({ type: 'damage' })).toBe(false);
        expect(payload({ type: 'damage', dice: '1d6' })).toBe(true);
        expect(payload({ type: 'condition' })).toBe(false);
        expect(payload({ type: 'summon' })).toBe(false);
        expect(payload({ type: 'summon', statblock: 'steelDefender' })).toBe(true);
        expect(payload({ type: 'transform' })).toBe(false);
        expect(payload({ type: 'statModifier', value: 2 })).toBe(false);
        expect(payload({ type: 'rollModifier' })).toBe(false);
        expect(payload({ type: 'rollModifier', mode: 'floor', value: 10 })).toBe(true);
        expect(payload({ type: 'light' })).toBe(false);
        expect(payload({ type: 'light', bright: 10 })).toBe(true);
        expect(payload({ type: 'conditionCleanse' })).toBe(false);
        expect(payload({ type: 'action' })).toBe(false);
    });
    it('rejects a typo in a payload field', () => {
        expect(payload({ type: 'damage', dice: '1d6', damagType: 'fire' })).toBe(false);
        expect(payload({ type: 'damage', dice: '1d6', damageType: 'fire' })).toBe(true);
    });
});

describe('trigger subject', () => {
    it.each(['you', 'creature', 'ally', 'enemy'])('accepts subject %s', subject => {
        expect(trigger({ event: 'miss_with_attack', subject })).toBe(true);
    });
    it('rejects an unknown subject', () => {
        expect(trigger({ event: 'miss_with_attack', subject: 'monster' })).toBe(false);
    });
});
