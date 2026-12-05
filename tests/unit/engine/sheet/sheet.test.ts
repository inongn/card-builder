import { describe, expect, it } from 'vitest';
import {
    conditionHolds, evaluateDisplay, evaluateText, isConditionMet, isPrerequisiteMet, resolveActivity, resolveOptionSummary,
    resolveSheet, resolveStatblock, resolveTraits,
} from '../../../../src/engine/sheet';
import { describeMechanic } from '../../../../src/i18n/mechanic';
import { cleanSubclassName } from '../../../../src/i18n/subclass';
import { build } from '../build/helpers';

const char = {
    stats: { wis: { mod: 3 } },
    attributes: { spellcasting: { save: 14 } },
    meta: { level: 8 },
    resources: [{ id: 'rage', name: 'Rage', quantity: 3 }],
};

const dict: Record<string, Record<string, string>> = {
    sprite: { name: 'Duende', description: 'CD $(attributes.spellcasting.save)' },
};
const localize = (id: string | undefined, field: string, fallback?: unknown) => (id && dict[id]?.[field]) || fallback;

describe('evaluateDisplay / evaluateText', () => {
    it('resolves what it can and leaves the rest as text', () => {
        expect(evaluateDisplay('DC $(attributes.spellcasting.save)', char)).toBe('DC 14');
        expect(evaluateDisplay('$(attributes.nothing.deep)', char)).toBe('$(attributes.nothing.deep)');
        expect(evaluateDisplay('2d$(attributes.psiDice)+$(stats.wis.mod)', char)).toBe('2d$(attributes.psiDice)+3');
        expect(evaluateDisplay(7, char)).toBe(7);
    });
    it('evaluateText stringifies and passes plain text and non-strings through', () => {
        expect(evaluateText('plain', char)).toBe('plain');
        expect(evaluateText('$(meta.level + 1)', char)).toBe('9');
        expect(evaluateText(undefined, char)).toBeUndefined();
    });
    it('scope supplies local.*', () => {
        expect(evaluateText('DC $(local.dc)', char, { dc: 12 })).toBe('DC 12');
    });
    it('conditionHolds is strict: unresolved counts as not met', () => {
        expect(conditionHolds('$(meta.level >= 5)', char)).toBe(true);
        expect(conditionHolds('$(meta.level >= 9)', char)).toBe(false);
        expect(isConditionMet(char, '$(unknown.thing.deep)')).toBe(false);
        expect(isPrerequisiteMet(null, '$(false)')).toBe(true);
        expect(isPrerequisiteMet(char, '$(false)')).toBe(false);
    });
    it('resolveOptionSummary collapses newlines after evaluating', () => {
        expect(resolveOptionSummary(char, 'a\nDC $(attributes.spellcasting.save) ')).toBe('a DC 14');
    });
});

describe('resolveTraits / resolveStatblock', () => {
    it('localizes then evaluates', () => {
        const out = resolveTraits([{ id: 'sprite', name: 'Sprite', description: 'x' }, { id: 'other', name: 'N', description: 'Level $(meta.level)' }], { character: char, localize });
        expect(out).toEqual([
            { id: 'sprite', name: 'Duende', description: 'CD 14', extra: [] },
            { id: 'other', name: 'N', description: 'Level 8', extra: [] },
        ]);
    });
    it('statblock: evaluated name and traits; term lookup for known trait names, character falls back to the statblock', () => {
        const sb = { id: 'sprite', name: 'Sprite', stats: {}, attributes: { x: 2 }, traits: [{ name: 'Custom', description: 'AC $(attributes.x)' }] };
        const v = resolveStatblock(sb, { localize });
        expect(v.displayName).toBe('Duende');
        expect(v.traits[0]).toMatchObject({ name: 'Custom', description: 'AC 2' });
    });
});

describe('resolveActivity', () => {
    const act = { id: 'sprite', name: 'Sprite', summary: 's', variables: { dc: 9 } };

    it('localizes name and summary', () => {
        const d: Record<string, Record<string, string>> = { ...dict, sprite: { name: 'Duende', description: 'CD $(local.dc) / $(meta.level)' } };
        const v = resolveActivity(act, { character: char, localize: (id, f, fb) => (id && d[id]?.[f]) || fb });
        expect(v.name).toBe('Duende');
        expect(v.summary).toBe('s');
        const plain = resolveActivity({ id: 'z', name: 'Z' }, { character: char });
        expect(plain.name).toBe('Z');
    });

    it('never reads `description`: the fallback line is the first line of the summary', () => {
        const noMech = { id: 'dash', name: 'Dash', summary: 'You gain extra movement.\nSecond line.', description: 'Old text that must not show.' };
        const v = resolveActivity(noMech, { character: char });
        expect(v.evaluated.line).toBe('You gain extra movement.');
        expect(v.evaluated).not.toHaveProperty('description');
        const withDesc = resolveActivity({ id: 'x', name: 'X', description: 'Only a description' }, { character: char, localize: (id, f, fb) => (f === 'description' ? 'localized description' : fb) });
        expect(withDesc.evaluated.line).toBe('');
        // `$(description)` is no longer an alias: it stays as unresolved source text.
        const t = resolveActivity({ id: 'y', name: 'Y', summary: 's', description: 'd', mechanic: { pattern: 'text', text: 'see $(description)' } }, { character: char });
        expect(JSON.stringify(t.mechanic)).not.toContain('"see d"');
    });

    it('renders the structured restore-charges line per quantity', () => {
        const rest = { id: 'shortRest', name: 'Short Rest', extra: [{ resourceId: 'rage', quantity: 1 }, { resourceId: 'rage', quantity: 2 }, { name: 'N', description: 'D' }] };
        const v = resolveActivity(rest, { character: char });
        expect(v.extra).toEqual([
            { name: 'Rage', description: 'Restore a Rage charge.' },
            { name: 'Rage', description: 'Restore 2 Rage charges.' },
            { name: 'N', description: 'D' },
        ]);
    });

    it('renders the short-rest line in Spanish, with the localized resource name', () => {
        const rest = { id: 'shortRest', name: 'Short Rest', extra: [{ resourceId: 'rage', quantity: 1 }, { resourceId: 'rage', quantity: 2 }, { resourceId: 'rage', quantity: 'all' }] };
        const es = (id: string | undefined, f: string, fb?: unknown) => (id === 'rage' && f === 'name' ? 'Furia' : fb);
        const v = resolveActivity(rest, { character: char, localize: es, lang: 'es' });
        expect(v.extra).toEqual([
            { name: 'Furia', description: 'Restaura una carga de Furia.' },
            { name: 'Furia', description: 'Restaura 2 cargas de Furia.' },
            { name: 'Furia', description: 'Restaura todas las cargas de Furia.' },
        ]);
    });

    it('applies upcast for slotLevel and drops the spec so it is not applied twice', () => {
        const spell = {
            id: 'heal', name: 'Heal', resource: 'level1SpellSlot',
            mechanic: { healing: { dice: { count: 1, sides: 8 } }, upcast: { modifications: [{ path: 'healing.dice.count', add: 1 }] } },
        };
        const v = resolveActivity(spell, { character: char, slotLevel: 3 });
        expect((v.mechanic as any).healing.dice.count).toBe(3);
        expect((v.mechanic as any).upcast).toBeUndefined();
        expect((spell.mechanic as any).healing.dice.count).toBe(1); // input is not mutated
        expect((resolveActivity(spell, { character: char }).mechanic as any).healing.dice.count).toBe(1);
    });
});

describe('resolveActivity: evaluated mechanic', () => {
    const spell = {
        id: 'bolt', name: 'Bolt', range: '60 feet', resource: 'level1SpellSlot', variables: { dice: 3 },
        mechanic: {
            pattern: 'attack', attack: { classification: 'ranged', bonus: '$(stats.wis.mod + 2)' },
            target: { range: '$(range)' },
            hit: { type: 'damage', dice: { count: '$(local.dice)', sides: 8 }, damageType: 'force', $k: 'bolt/bolt:mechanic.hit' },
            upcast: { modifications: [{ path: 'hit.dice.count', add: 1 }] },
        },
    };
    const mech = (v: Record<string, unknown>) => v.mechanic as any;

    it('evaluates every template of the mechanic with the activity scope and keeps text keys', () => {
        const v = resolveActivity(spell, { character: char });
        expect(mech(v).attack.bonus).toBe('5');
        expect(mech(v).target.range).toBe('60 feet');
        expect(mech(v).hit.dice.count).toBe('3');
        expect(mech(v).hit.$k).toBe('bolt/bolt:mechanic.hit');
        expect((spell.mechanic.hit.dice as any).count).toBe('$(local.dice)'); // input is not mutated
    });

    it('applies the Warlock Pact Magic upcast and keeps the spec for the label', () => {
        const warlock = { ...char, meta: { level: 9 }, attributes: { pactSlotLevel: 5 }, resources: [{ id: 'pactMagicSpellSlot' }] };
        const literal = { ...spell, mechanic: { ...spell.mechanic, hit: { ...spell.mechanic.hit, dice: { count: 2, sides: 8 } } } };
        const v = resolveActivity(literal, { character: warlock });
        expect(mech(v).hit.dice.count).toBe(2 + 4); // pact slot level 5, base level 1
        expect(mech(v).upcast).toBeDefined();
    });

    it('evaluates the translated mechanic texts by stable key', () => {
        const translations = { $mechanic: { texts: { 'bolt/bolt:mechanic.hit.text': { text: 'Daño $(local.dice)' }, 'other/x:a.text': { text: 'no' } } } };
        const v = resolveActivity(spell, { character: char, translations });
        expect(v.mechanicTexts).toEqual({ 'bolt/bolt:mechanic.hit.text': 'Daño 3' });
    });

    it('the describer evaluates nothing: it prints what the view holds', () => {
        const raw = describeMechanic(spell, char);
        const resolved = describeMechanic(resolveActivity(spell, { character: char }), char);
        expect(JSON.stringify(raw)).toContain('$(local.dice)');
        expect(JSON.stringify(resolved)).not.toContain('$(');
    });
});

describe('resolveSheet', () => {
    it('resolves traits, activities and statblocks of a character', () => {
        const c = { ...char, traits: [{ id: 'a', name: 'A', description: 'L$(meta.level)' }], activities: [{ id: 'x', name: 'X' }], statblocks: [{ id: 's', name: 'S', traits: [] }] };
        const v = resolveSheet(c, {});
        expect(v.traits[0].description).toBe('L8');
        expect(v.activities).toHaveLength(1);
        expect(v.statblocks[0].displayName).toBe('S');
    });

    it('the build emits the structured short-rest line; the view renders it', () => {
        const r = build([
            { id: 'shortRest', type: 'Activity', name: 'Short Rest', collects: 'sr' },
            { id: 'rage', type: 'Resource', name: 'Rage', quantity: 2, sr: 'all' },
        ]);
        const rest = resolveSheet(r.character).activities.find(a => a.id === 'shortRest')!;
        expect(rest.extra).toEqual([{ name: 'Rage', description: 'Restore all Rage charges.' }]);
    });
});

describe('cleanSubclassName (locale data)', () => {
    it('strips English and Spanish affixes', () => {
        expect(cleanSubclassName('Path of the Berserker')).toBe('Berserker');
        expect(cleanSubclassName('Circle of the Moon')).toBe('Moon');
        expect(cleanSubclassName('Life Domain')).toBe('Life');
        expect(cleanSubclassName('Wild Magic Sorcery')).toBe('Wild Magic');
        expect(cleanSubclassName('Senda del Berserker')).toBe('Berserker');
        expect(cleanSubclassName('Círculo de la Luna')).toBe('Luna');
        expect(cleanSubclassName('Hechicería Salvaje')).toBe('Salvaje');
        expect(cleanSubclassName(null)).toBeNull();
    });
});
