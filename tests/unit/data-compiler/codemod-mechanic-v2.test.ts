import { describe, expect, it } from 'vitest';
import { run } from '../../../tools/codemods/mechanic-v2/index.js';
import { analyze } from '../../../tools/codemods/mechanic-v2/parse.js';
import {
    phraseAction, phraseCast, phraseChoicePrompt, phraseDamage, phraseDamageReduction, phraseDefense, phraseDuration,
    phraseLight, phraseRollModifier, phraseSense, phraseStatModifier, phraseRestriction, phraseTrigger, withDuration,
} from '../../../tools/codemods/mechanic-v2/phrases.js';
import type { Site } from '../../../tools/codemods/mechanic-v2/sites.js';

const site = (original: string, kind: Site['kind'] = 'payload-text', owner: Record<string, unknown> = { type: 'text', text: original }): Site => ({
    file: 'x.yml', line: 1, activityId: 'a', topId: 'a', path: ['mechanic', 'payloads', 'text'], docPath: [], kind, original, owner, block: {}, isSpellFile: false,
});
const spells = new Map([['Misty Step', 'mistyStep'], ['Command', 'command']]);
const proposalOf = (text: string, kind?: Site['kind'], owner?: Record<string, unknown>) => analyze(site(text, kind, owner), spells, 'mechanic.payloads.text').proposal;

describe('phrase functions', () => {
    it('duration', () => {
        expect(phraseDuration('start_of_your_next_turn')).toBe('until the start of your next turn');
        expect(phraseDuration({ for: { amount: 1, unit: 'turn' } })).toBe('for the turn');
        expect(phraseDuration({ for: { amount: 10, unit: 'minute' } })).toBe('for 10 minutes');
        expect(phraseDuration({ while: 'raging' })).toBe('while Raging');
        expect(withDuration('cast X', { while: 'active' })).toBe('while active, cast X');
        expect(phraseDuration('take_damage')).toBeNull();
    });
    it('action and cast', () => {
        expect(phraseAction({ action: 'dash' })).toBe('take the Dash action');
        expect(phraseAction({ options: ['dash', 'disengage', 'hide'] })).toBe('take the Dash, Disengage, or Hide action');
        expect(phraseAction({ all: ['disengage', 'dodge'] })).toBe('take both the Disengage and Dodge actions');
        expect(phraseAction({ action: 'attack', attackName: 'Rend', count: 2 })).toBe('make two Rend attacks');
        expect(phraseAction({ action: 'attack', attackName: 'Slam', count: 1 })).toBe('make one Slam attack');
        expect(phraseAction({ action: 'unarmedStrike', count: '$(n)' })).toBe('make $(n) Unarmed Strikes');
        expect(phraseAction({ action: 'attack', actor: 'familiar' })).toBe('command your familiar to take the Attack action');
        expect(phraseAction({ attackName: 'Rend' })).toBeNull();
        const names = (id: string): string | undefined => ({ command: 'Command' } as Record<string, string>)[id];
        expect(phraseCast({ spell: 'command', castingTime: 'bonus_action', noSlot: true, noMaterial: true }, names))
            .toBe('cast Command as a Bonus Action without expending a spell slot or requiring Material components');
        expect(phraseCast({ spell: 'nope' }, names)).toBeNull();
    });
    it('rollModifier', () => {
        expect(phraseRollModifier({ mode: 'bonus', dice: '1d8', rolls: [{ kind: 'check', ability: 'dex', skill: 'stealth' }, { kind: 'initiative' }] }, 'none'))
            .toBe('add 1d8 to a Dexterity (Stealth) check or Initiative roll');
        expect(phraseRollModifier({ mode: 'bonus', dice: '1d4', rolls: [{ kind: 'initiative' }] }, 'none')).toBe('add 1d4 to Initiative');
        expect(phraseRollModifier({ mode: 'penalty', dice: '1d4' }, 'none')).toBe('subtract 1d4 from the roll');
        expect(phraseRollModifier({ mode: 'disadvantage', rolls: [{ kind: 'attack' }], attackTarget: 'othersThanYou', duration: 'end_of_your_next_turn' }, 'none'))
            .toBe('has Disadvantage on attack rolls against targets other than you until the end of your next turn');
        expect(phraseRollModifier({ mode: 'advantage', rolls: [{ kind: 'attack' }], scope: 'next' }, 'you')).toBe('you have Advantage on your next attack roll');
        expect(phraseRollModifier({ mode: 'advantage', rolls: [{ kind: 'attack' }], who: 'attackersAgainst' }, 'you')).toBe('attack rolls against you have Advantage');
        expect(phraseRollModifier({ mode: 'bonus', dice: '1d4', rolls: [{ kind: 'check', skill: ['history', 'insight', 'investigation'] }] }, 'none'))
            .toBe('add 1d4 to a History, Insight, or Investigation check');
    });
    it('damageReduction', () => {
        expect(phraseDamageReduction({ amount: '1d10', source: 'taken' })).toBe('reduce the damage taken by 1d10');
        expect(phraseDamageReduction({ amount: '1d10', source: 'fall' })).toBe('reduce any fall damage you take by 1d10');
        expect(phraseDamageReduction({ amount: 'half', cancelsCriticalHit: true })).toBe("halve the attack's damage, and if the attack was a Critical Hit, its Critical Hit effects are canceled");
        expect(phraseDamageReduction({ then: { setHp: 1 } })).toBe('drop to 1 Hit Point instead');
        expect(phraseDamageReduction({})).toBeNull();
    });
    it('damage timing / extra', () => {
        expect(phraseDamage({ dice: '2d4', damageType: 'acid', timing: { at: 'endOfTurn', of: 'target', next: true } })).toBe('the target takes 2d4 Acid damage at the end of its next turn');
        expect(phraseDamage({ dice: '1d6', damageType: 'fire', timing: { at: 'startOfTurn', of: 'target', recurring: true } })).toBe('the target takes 1d6 Fire damage at the start of each of its turns');
        expect(phraseDamage({ dice: '1d6', damageType: ['acid', 'fire'], extra: true, timing: { at: 'onHit', of: 'you' } })).toBe('your attacks deal an extra 1d6 Acid or Fire damage to the target');
        expect(phraseDamage({ dice: '$(attributes.prof)', damageType: 'radiant', extra: true, timing: { at: 'onHit', of: 'you', oncePerTurn: true } })).toBe('once per turn, deal $(attributes.prof) extra Radiant damage');
        expect(phraseDamage({ dice: '1d6' })).toBeNull();
    });
    it('statModifier', () => {
        expect(phraseStatModifier({ stat: 'speed', operation: 'multiply', value: 0.5 }, 'target')).toBe("the target's Speed is halved");
        expect(phraseStatModifier({ stat: 'jump', operation: 'multiply', value: 2, duration: { for: { amount: 1, unit: 'turn' } } }, 'you')).toBe('your jump distance is doubled for the turn');
        expect(phraseStatModifier({ stat: 'speed', operation: 'add', value: 10 }, 'you')).toBe('increase your Speed by 10 feet');
        expect(phraseStatModifier({ stat: 'speed', operation: 'subtract', value: 10 }, 'none')).toBe('has its Speed reduced by 10 feet');
        expect(phraseStatModifier({ stat: 'flySpeed', operation: 'set', value: '$(x)' }, 'you')).toBe('gain a Fly Speed of $(x) feet');
        expect(phraseStatModifier({ stat: 'speed', operation: 'multiply', value: 3 }, 'you')).toBeNull();
    });
    it('restriction, light, sense, defense', () => {
        expect(phraseRestriction({ blocks: ['reactions'] }, 'target')).toBe("the target can't take Reactions");
        expect(phraseRestriction({ blocks: ['opportunityAttacks'], duration: 'start_of_its_next_turn' }, 'none')).toBe("can't make Opportunity Attacks until the start of its next turn");
        expect(phraseLight({ bright: 10, dim: 10 }, 'you')).toBe('shed Bright Light in a 10-foot radius and Dim Light for an additional 10 feet');
        expect(phraseLight({ dim: 5 }, 'target')).toBe('the target sheds Dim Light in a 5-foot radius');
        expect(phraseSense({ kind: 'telepathy', count: 2 })).toBe('gain telepathy to simultaneously contact up to 2 creatures');
        expect(phraseSense({ kind: 'knowLocation' })).toBe("you know the target's location");
        expect(phraseDefense({ defense: 'resistance', damageTypes: 'all', except: ['force', 'necrotic', 'psychic', 'radiant'], duration: { while: 'raging' } }))
            .toBe('gain Resistance to every damage type except Force, Necrotic, Psychic, and Radiant while Raging');
        expect(phraseDefense({ defense: 'resistance', damageTypes: ['fire', 'cold'] })).toBe('gain Resistance to Fire and Cold damage');
    });
    it('trigger and choice prompt', () => {
        expect(phraseTrigger({ event: 'take_action', actionFilter: { action: 'influence' } })).toBe('when you take the Influence action');
        expect(phraseTrigger({ event: 'take_damage', subject: 'creature', while: 'raging' })).toBe('while Raging, when a creature takes damage');
        expect(phraseTrigger({ event: 'hit_with_attack', attackFilter: { type: 'weaponOrUnarmed' }, frequency: 'oncePerTurn' })).toBe('once per turn when you hit a creature with a weapon or Unarmed Strike');
        expect(phraseChoicePrompt('chooseOne')).toBe('choose one of the following:');
        expect(phraseChoicePrompt({ rollTable: { dice: '1d6' } })).toBe('roll 1d6 to determine the effect:');
    });
});

describe('codemod round-trips (exact English or no proposal)', () => {
    it.each([
        ['take the Dash action', 'action'],
        ['take the Disengage or Hide action', 'action'],
        ['make $(Math.floor((local.maxLevel || 4) / 2)) Slam attacks', 'action'],
        ['cast Misty Step', 'cast'],
        ['while active, cast Command as a Bonus Action without expending a spell slot', 'cast'],
        ['add 1d$(attributes.superiorityDie) to a Dexterity (Stealth) check or Initiative roll', 'rollModifier'],
        ['has Advantage on D20 Tests until the start of your next turn', 'rollModifier'],
        ['reduce the damage by 1d10+$(stats.dex.mod + meta.level)', 'damageReduction'],
        ['the target takes 2d4 Acid damage at the end of its next turn', 'damageTiming'],
        ["the target's Speed is halved until the start of your next turn", 'speed'],
        ["can't make Opportunity Attacks until the start of its next turn", 'restriction'],
        ["you know the target's location", 'sense'],
        ['gain Resistance to every damage type except Force and Psychic while Raging', 'defense'],
        ['the target is blinded until the start of your next turn', 'duration'],
    ])('%s -> %s', (text, cluster) => {
        const p = proposalOf(text);
        expect(p?.op).toBe('replacePayload');
        expect(analyze(site(text), spells, 'p').cluster).toBe(cluster);
    });
    it('rejects near misses (no fuzzy matching)', () => {
        expect(proposalOf('the target cannot make Opportunity Attacks until the start of its next turn')).toMatchObject({ with: { type: 'text' } }); // only the duration is structured
        expect(proposalOf('take the Dash, Disengage, and Hide action')).toBeNull();
        expect(proposalOf('cast Unknown Spell')).toBeNull();
        expect(proposalOf('Take the Dash action')).toBeNull();
        expect(analyze(site('Take the Dash action'), spells, 'p').nearMiss?.reason).toBe('first-letter-case');
    });
    it('proposes narrative for $(summary) and prompts for choice intros', () => {
        const block = (text: string, extra = {}): Site => ({ ...site(text, 'mechanic-text', { pattern: 'automatic', text, ...extra }) });
        expect(analyze(block('$(summary)'), spells, 'mechanic.text').proposal).toMatchObject({ op: 'patchBlock', add: { payloads: [{ type: 'narrative', source: 'summary' }] } });
        expect(analyze(block('$(summary)', { payloads: [] }), spells, 'mechanic.text').proposal).toBeNull();
        expect(analyze(block('choose one of the following:'), spells, 'mechanic.text').proposal).toMatchObject({ add: { prompt: 'chooseOne' } });
        expect(analyze(block('roll 1d6 to determine the effect:'), spells, 'mechanic.text').proposal).toMatchObject({ add: { prompt: { rollTable: { dice: '1d6' } } } });
        expect(analyze(block('choose one:'), spells, 'mechanic.text').proposal).toBeNull();
    });
    it('proposes structured triggers only when the trigger has nothing but text', () => {
        const trig = (owner: Record<string, unknown>): Site => site(owner.text as string, 'trigger-text', owner);
        expect(analyze(trig({ text: 'when you take the Search action' }), spells, 'mechanic.trigger.text').proposal)
            .toMatchObject({ op: 'replaceTrigger', with: { event: 'take_action', actionFilter: { action: 'search' } } });
        expect(analyze(trig({ text: 'when you take the Search action', event: 'custom' }), spells, 'mechanic.trigger.text').proposal).toBeNull();
    });
});

describe('codemod over the real data', () => {
    const r = run();
    it('has unique keys and only schema-valid proposals', () => {
        expect(r.duplicateKeys).toEqual([]);
        expect(r.invalid).toEqual([]);
    });
    it('turns every `$(summary)`/`$(description)` into a narrative proposal', () => {
        const n = r.entries.filter(e => e.kind === 'mechanic-text' && /^\$\((summary|description)\)$/.test(e.original));
        expect(n.length).toBe(80);
        expect(n.every(e => e.proposal?.op === 'patchBlock')).toBe(true);
    });
});
