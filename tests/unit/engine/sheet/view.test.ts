import { describe, expect, it } from 'vitest';
import {
    activityCost, availableResourceIds, categoryOf, groupActivities, groupStatblocks,
    passivePerception, proficiencyIcon, resolveIdentity, resolveInfoRows, resolveResources, resolveSaves, resolveSkills,
    resourceDotsPerRow, resourceRecovery, sortActivitiesByCategory, sortByResource, sortResources,
    statblockLanguages, statblockSenses, statblockSpeeds, statblockStatRows, statblockVulnerabilities,
} from '../../../../src/engine/sheet';
import { getStatblockSubject } from '../../../../src/i18n/statblockFormatter';
import { evaluateHpFormula } from '../../../../src/features/sheet/playState';
import { getIconInfo, splitTerms } from '../../../../src/features/sheet/termIcons';

const localize = (_id: string | undefined, _field: string, fallback?: unknown) => fallback;
const locale = { localize, lang: 'en' };

describe('activity grouping', () => {
    const acts = [
        { id: 'a', time: 'Action', resource: 'rage' },
        { id: 'dodge', time: 'Action', coreAction: true },
        { id: 'b', time: 'bonus action' },
        { id: 'c' },
        { id: 'd', time: 'Action', resources: ['secondWind'] },
        { id: 'e', time: 'Reaction' },
        { id: 'f', time: '1 minute' },
    ];

    it('files by time, resource-less first, and unknown times under other', () => {
        const g = groupActivities(acts);
        expect(g.action.map(a => a.id)).toEqual(['dodge', 'a', 'd']);
        expect(g['bonus action'].map(a => a.id)).toEqual(['b']);
        expect(g.other.map(a => a.id)).toEqual(['c', 'f']);
        expect(g.core).toEqual([]);
    });

    it('play files its core actions separately', () => {
        const g = groupActivities(acts, true);
        expect(g.core.map(a => a.id)).toEqual(['dodge']);
        expect(g.action.map(a => a.id)).toEqual(['a', 'd']);
    });

    it('flows categories in order for print', () => {
        expect(sortActivitiesByCategory(acts).map(a => a.id)).toEqual(['dodge', 'a', 'd', 'b', 'e', 'c', 'f']);
        expect(categoryOf({ id: 'x', time: 'Reaction' })).toBe('reaction');
        expect(categoryOf({ id: 'x' })).toBe('other');
    });

    it('sorts by lowercased first resource', () => {
        expect(sortByResource([{ resource: 'b' }, {}, { resource: 'A' }]).map(a => a.resource)).toEqual([undefined, 'A', 'b']);
    });

    it('buckets statblocks by their group field', () => {
        const g = groupStatblocks([{ id: 1, group: 'companions' }, { id: 2, group: 'wildshapes' }, { id: 3 }, { id: 4, group: 'companions' }]);
        expect(g.companions.map(s => s.id)).toEqual([1, 4]);
        expect(g.wildshapes.map(s => s.id)).toEqual([2]);
        expect(g.summons.map(s => s.id)).toEqual([3]);
    });
});

describe('available resources', () => {
    const char = { resources: [{ id: 'level1SpellSlot' }, { id: 'rage' }] };
    it('keeps spell slots the character has and any other resource', () => {
        expect(availableResourceIds({ resource: ['level2SpellSlot', 'level1SpellSlot', 'rage'] }, char)).toEqual(['level1SpellSlot', 'rage']);
    });
    it('Pact Magic spends any slot level', () => {
        expect(availableResourceIds({ resource: 'level3SpellSlot' }, { attributes: { pactSlotLevel: 2 }, resources: [{ id: 'pactMagicSpellSlot' }] })).toEqual(['level3SpellSlot']);
    });
});

describe('identity, info, resources, proficiencies', () => {
    const char = {
        meta: { name: 'Ana', level: 5, class: 'Fighter', sub: 'Banneret', species: 'Elf', background: 'Sage' },
        attributes: {
            senses: { darkvision: 60, blind: 0 },
            movement: { walk: 30, fly: 30 },
            resistances: ['Fire damage'],
            tools: [],
            hitDie: 10,
        },
        stats: { con: { mod: 2 } },
        resources: [
            { id: 'level2SpellSlot', name: 'x', quantity: 2 },
            { id: 'hitDice', name: 'Hit Dice', quantity: 5, hitDie: true },
            { id: 'rage', name: 'Rage', quantity: 3, sr: 1 },
            { id: 'bigPool', name: 'Pool', quantity: 12, sr: 'all' },
            { id: 'level1SpellSlot', name: 'y', quantity: 4 },
        ],
        skills: { acrobatics: { name: 'Acrobatics', stat: 'dex', proficiency: 2, bonus: 5 } },
        saves: { str: { proficiency: 1, bonus: 4, adv: true } },
    };

    it('resolves identity', () => {
        const id = resolveIdentity(char, locale);
        expect(id).toMatchObject({ name: 'Ana', level: 5, className: 'Fighter', species: 'Elf', background: 'Sage' });
        expect(id.classWithSubclass).toBe('Banneret Fighter');
        expect(resolveIdentity({ meta: {} }, locale, 'Unknown').className).toBe('Unknown');
    });

    it('lists the non-empty info rows, leaving out walking speed and zero values', () => {
        const rows = resolveInfoRows(char, locale);
        expect(rows.map(r => r.key)).toEqual(['senses', 'movement', 'resistances']);
        expect(rows[0].items).toEqual(['Darkvision (60 ft)']);
        expect(rows[1].items).toEqual(['Fly (30 ft)']);
    });

    it('orders resources by row size, then Spell Slots by level', () => {
        expect(sortResources(char.resources).map(r => r.id)).toEqual(['bigPool', 'hitDice', 'rage', 'level1SpellSlot', 'level2SpellSlot']);
        const view = resolveResources(char, locale);
        expect(view.find(r => r.key === 'hitDice')).toMatchObject({ hitDieSuffix: ' (d10+2)', recovery: 'LR' });
        expect(view.find(r => r.key === 'rage')?.recovery).toBe('SR: 1');
        expect(view.find(r => r.key === 'bigPool')?.recovery).toBe('SR');
        expect(resourceRecovery({ sr: false }, 'en')).toBe('LR');
        expect(resourceDotsPerRow(12)).toBe(6);
        expect(resourceDotsPerRow(3)).toBe(3);
    });

    it('marks proficiency levels', () => {
        expect(proficiencyIcon(0, 'skill')).toBe('radio_button_unchecked');
        expect(proficiencyIcon(1, 'skill')).toBe('circle');
        expect(proficiencyIcon(2, 'skill')).toBe('add_circle');
        expect(proficiencyIcon(0.5, 'skill')).toBe('contrast');
        expect(proficiencyIcon(2, 'save')).toBe('adjust');
        expect(proficiencyIcon(0.5, 'save')).toBe('circle_circle');
        expect(resolveSkills(char, locale)[0]).toMatchObject({ key: 'acrobatics', name: 'Acrobatics', statAbbr: 'DEX', icon: 'add_circle' });
        expect(resolveSaves(char, locale)[0]).toMatchObject({ key: 'str', name: 'Str', icon: 'circle', adv: true });
    });
});

describe('statblock view', () => {
    it('derives saves, wild shape saves and text stats', () => {
        const rows = statblockStatRows({ stats: { str: 14, con: 12, wis: 'varies' }, saves: { str: 5 }, saveBonus: { con: 1 } });
        expect(rows[0]).toMatchObject({ kind: 'score', mod: 2, save: 5, modText: '+2', saveText: '+5' });
        expect(rows[1]).toMatchObject({ kind: 'score', mod: 1, save: 2 });
        expect(rows[2]).toEqual({ kind: 'text', stat: 'wis', value: 'varies' });

        const druid = { saves: { constitution: { stat: 'con', proficiency: 1 } }, attributes: { prof: 3 } };
        const wild = statblockStatRows({ group: 'wildshapes', stats: { con: 14 }, saveBonus: { con: 4 } }, druid);
        expect(wild[0]).toMatchObject({ mod: 2, save: 2 + 3 + 4 });
    });

    it('refers to a creature by its `subject` field', () => {
        expect(getStatblockSubject({ subject: 'familiar' }, 'en')).toBe('The familiar');
        expect(getStatblockSubject({ subject: 'you' }, 'en')).toBe('You');
        expect(getStatblockSubject({ variables: {} }, 'en')).toBe('The creature');
        expect(getStatblockSubject(undefined, 'en')).toBe('You');
    });

    it('lists speeds and senses', () => {
        expect(statblockSpeeds({ walk: 30, fly: 0, swim: 20 }, 'en')).toHaveLength(2);
        expect(statblockSpeeds({ walk: 30, fly: 0, swim: 20 }, 'en')[0]).toBe('walk 30 feet');
        expect(statblockSenses({ darkvision: 60, passivePerception: 12, blindsight: 0 }, 'en')).toHaveLength(1);
    });

    it('lists vulnerabilities and languages, localized', () => {
        expect(statblockVulnerabilities(['Bludgeoning', 'Fire'], 'en')).toEqual(['Bludgeoning', 'Fire']);
        expect(statblockVulnerabilities(['Bludgeoning'], 'es')).toEqual(['Contundente']);
        expect(statblockVulnerabilities(undefined, 'en')).toEqual([]);
        expect(statblockLanguages('Telepathy 1 mile (works only with you)', 'es')).toBe('Telepatía 1 milla (solo funciona contigo)');
        expect(statblockLanguages('Common', 'es')).toBe('Common');
        expect(statblockLanguages(undefined, 'en')).toBe('');
    });
});

describe('term icons', () => {
    it('matches terms case- and space-insensitively', () => {
        expect(getIconInfo('Bonus Action')?.icon).toBe('warning');
        expect(getIconInfo('level3SpellSlot')?.icon).toBe('filter_3');
        expect(getIconInfo('nothing')).toBeNull();
    });
    it('splits text around known terms', () => {
        const parts = splitTerms('1 Bonus Action, Reaction');
        expect(parts.map(p => p.type)).toEqual(['text', 'icon', 'text', 'icon']);
    });
});

describe('hit point fields', () => {
    it('resolves numbers and simple arithmetic, clamped at zero', () => {
        expect(evaluateHpFormula('45')).toBe('45');
        expect(evaluateHpFormula('45-12')).toBe('33');
        expect(evaluateHpFormula('(30+8)/2')).toBe('19');
        expect(evaluateHpFormula('5-9')).toBe('0');
        expect(evaluateHpFormula('-4')).toBe('0');
        expect(evaluateHpFormula('abc12x')).toBe('12');
        expect(evaluateHpFormula('')).toBe('');
        expect(evaluateHpFormula(null)).toBe('');
    });
});

describe('play sheet helpers', () => {
    it('passive Perception adds 10 and 5 for Advantage', () => {
        expect(passivePerception({ skills: { perception: { bonus: 3 } } })).toBe(13);
        expect(passivePerception({ skills: { perception: { bonus: 3, adv: true } } })).toBe(18);
        expect(passivePerception({ skills: { perception: { bonus: 3, adv: true, dis: true } } })).toBe(13);
        expect(passivePerception({ skills: {} })).toBeNull();
    });

    it('an activity costs its first resource the character can spend', () => {
        const char = { resources: [{ id: 'rage', quantity: 4 }, { id: 'sorceryPoints', quantity: 6 }] };
        expect(activityCost({ resource: 'rage' }, char)).toEqual({ term: 'rage', cost: 1, resource: char.resources[0] });
        expect(activityCost({ resource: '2 sorceryPoints' }, char)).toEqual({ term: '2 sorceryPoints', cost: 2, resource: char.resources[1] });
        expect(activityCost({ resource: 'limited' }, char)).toEqual({ term: 'limited', cost: 1, resource: null });
        expect(activityCost({}, char)).toBeNull();
    });
});
