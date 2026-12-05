/**
 * Pure EN phrase functions, one per mechanic-schema-v2 shape.
 *
 * Wording follows `src/utils/mechanicFormatter.js` (third person / imperative clauses, Title Case
 * game terms, `$(...)` templates passed through verbatim). The codemod only proposes a structured
 * replacement when one of these functions renders the proposal back to EXACTLY the original text.
 * Every function returns `null` for a shape/field combination it has no wording for.
 */

export type Subject = 'none' | 'target' | 'you';

export type Duration =
    | string
    | { for: { amount: number | string; unit: string } }
    | { while: string };

export type ActionName =
    | 'dash' | 'disengage' | 'dodge' | 'hide' | 'search' | 'help' | 'influence' | 'study'
    | 'utilize' | 'magic' | 'attack' | 'unarmedStrike' | 'opportunityAttack';

// ---- helpers -------------------------------------------------------------------------------

const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function joinOr(xs: readonly string[]): string {
    if (xs.length <= 1) return xs[0] ?? '';
    if (xs.length === 2) return `${xs[0]} or ${xs[1]}`;
    return `${xs.slice(0, -1).join(', ')}, or ${xs[xs.length - 1]}`;
}

export function joinAnd(xs: readonly string[]): string {
    if (xs.length <= 1) return xs[0] ?? '';
    if (xs.length === 2) return `${xs[0]} and ${xs[1]}`;
    return `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`;
}

/** Number 0-10 as a word; anything else (numbers, `$(...)` templates) verbatim. */
export function countWord(c: number | string): string {
    return typeof c === 'number' && Number.isInteger(c) && c >= 0 && c <= 10 ? NUM_WORDS[c] : String(c);
}

const mask = (v: string): string => v.replace(/\$\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, 'X');

/** True when a dice string contains a die (`1d6`, `Xd6`, `1dX`) rather than being a plain number/template. */
export const hasDie = (v: string | number): boolean => /[0-9X]d[0-9X]/.test(mask(String(v)));

const article = (s: string): string => (/^[aeiou]/i.test(s) ? 'an' : 'a');

export const ACTION_NAMES: Record<ActionName, string> = {
    dash: 'Dash', disengage: 'Disengage', dodge: 'Dodge', hide: 'Hide', search: 'Search', help: 'Help',
    influence: 'Influence', study: 'Study', utilize: 'Utilize', magic: 'Magic', attack: 'Attack',
    unarmedStrike: 'Unarmed Strike', opportunityAttack: 'Opportunity Attack',
};

export const ABILITY_NAMES: Record<string, string> = {
    str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma',
};

const DAMAGE_TYPE_RE = /^[a-z]+$/;
const capType = (t: string): string => cap(t);

function typesPhrase(types: string | string[] | undefined): string | null {
    if (types === undefined) return '';
    const list = Array.isArray(types) ? types : [types];
    if (list.length === 0 || !list.every(t => DAMAGE_TYPE_RE.test(t))) return null;
    return joinOr(list.map(capType));
}

// ---- duration ------------------------------------------------------------------------------

const DURATION_PHRASES: Record<string, string> = {
    start_of_your_next_turn: 'until the start of your next turn',
    end_of_your_next_turn: 'until the end of your next turn',
    start_of_its_next_turn: 'until the start of its next turn',
    end_of_its_next_turn: 'until the end of its next turn',
    end_of_next_turn: 'until the end of next turn',
    end_of_current_turn: 'until the end of the current turn',
};

export const DURATION_STRINGS = Object.keys(DURATION_PHRASES);

/** The duration as a trailing clause ("until the start of your next turn"); null if unsupported. */
export function phraseDuration(d: Duration): string | null {
    if (typeof d === 'string') return DURATION_PHRASES[d] ?? null;
    if ('while' in d) {
        if (d.while === 'raging') return 'while Raging';
        if (d.while === 'concentrating') return 'while concentrating';
        if (d.while === 'active') return 'while active';
        return null;
    }
    const { amount, unit } = d.for;
    if (unit === 'turn') return amount === 1 ? 'for the turn' : null;
    if (!['round', 'minute', 'hour', 'day'].includes(unit)) return null;
    return `for ${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

/** Attach a duration to a clause. `while active` leads ("while active, cast ..."); the others trail. */
export function withDuration(clause: string | null, d: Duration | undefined): string | null {
    if (clause === null) return null;
    if (d === undefined) return clause;
    const ph = phraseDuration(d);
    if (ph === null) return null;
    return typeof d === 'object' && 'while' in d && d.while === 'active' ? `${ph}, ${clause}` : `${clause} ${ph}`;
}

// ---- narrative ------------------------------------------------------------------------------

export interface NarrativeShape { source: 'summary' | 'description' }
/** The template the legacy data uses for "use the activity's own summary/description". */
export const phraseNarrative = (p: NarrativeShape): string => `$(${p.source})`;

// ---- action / cast --------------------------------------------------------------------------

export interface ActionShape {
    action?: ActionName;
    options?: ActionName[];
    all?: ActionName[];
    count?: number | string;
    actor?: string;
    attackName?: string;
    duration?: Duration;
}

export function phraseAction(p: ActionShape): string | null {
    let clause: string;
    if (p.attackName !== undefined) {
        if (p.count === undefined) return null;
        clause = `make ${countWord(p.count)} ${p.attackName} attack${p.count === 1 ? '' : 's'}`;
    } else if (p.action === 'unarmedStrike') {
        if (p.count === undefined) return null;
        clause = `make ${countWord(p.count)} Unarmed Strike${p.count === 1 ? '' : 's'}`;
    } else if (p.options) {
        clause = `take the ${joinOr(p.options.map(a => ACTION_NAMES[a]))} action`;
    } else if (p.all) {
        clause = `take both the ${joinAnd(p.all.map(a => ACTION_NAMES[a]))} actions`;
    } else if (p.action && p.action !== 'opportunityAttack') {
        clause = `take the ${ACTION_NAMES[p.action]} action`;
    } else {
        return null;
    }
    if (p.actor !== undefined) {
        if (!clause.startsWith('take ') || !/^[a-z]+$/.test(p.actor)) return null;
        clause = `command your ${p.actor} to ${clause}`;
    }
    return withDuration(clause, p.duration);
}

export interface CastShape {
    spell: string;
    noSlot?: boolean;
    noMaterial?: boolean;
    castingTime?: 'action' | 'bonus_action' | 'free_action' | 'reaction';
    duration?: Duration;
}

const CASTING_TIMES = { action: 'an Action', bonus_action: 'a Bonus Action', free_action: 'a free action', reaction: 'a Reaction' } as const;

/** `spellName` resolves a spell id to its display name (the renderer localizes by id). */
export function phraseCast(p: CastShape, spellName: (id: string) => string | undefined): string | null {
    const name = spellName(p.spell);
    if (name === undefined) return null;
    let s = `cast ${name}`;
    if (p.castingTime) s += ` as ${CASTING_TIMES[p.castingTime]}`;
    if (p.noSlot && p.noMaterial) s += ' without expending a spell slot or requiring Material components';
    else if (p.noSlot) s += ' without expending a spell slot';
    else if (p.noMaterial) s += ' without Material components';
    return withDuration(s, p.duration);
}

// ---- roll modifier --------------------------------------------------------------------------

export interface RollSelectorShape { kind: 'attack' | 'save' | 'check' | 'initiative' | 'd20Test' | 'damage'; ability?: string | string[]; skill?: string | string[] }
export interface RollModifierShape {
    mode: 'advantage' | 'disadvantage' | 'bonus' | 'penalty';
    dice?: string;
    rolls?: RollSelectorShape[];
    who?: 'bearer' | 'attackersAgainst';
    scope?: 'next' | 'all';
    attackTarget?: 'you' | 'othersThanYou';
    duration?: Duration;
}

const asList = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

export function skillName(s: string): string {
    const words = s.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
    return words.map((w, i) => (i > 0 && w.toLowerCase() === 'of' ? 'of' : cap(w))).join(' ');
}

function rollItem(r: RollSelectorShape, plural: boolean): string | null {
    const s = plural ? 's' : '';
    const abilities = asList(r.ability);
    if (abilities.some(a => !ABILITY_NAMES[a])) return null;
    const ability = abilities.length === 1 ? ABILITY_NAMES[abilities[0]] : '';
    if (abilities.length > 1) return null;
    const skills = asList(r.skill).map(skillName);
    switch (r.kind) {
        case 'attack': return `attack roll${s}`;
        case 'damage': return `damage roll${s}`;
        case 'd20Test': return `D20 Test${s}`;
        case 'initiative': return `Initiative roll${s}`;
        case 'save': return ability ? `${ability} saving throw${s}` : `saving throw${s}`;
        case 'check':
            if (skills.length > 0) return ability ? `${ability} (${joinOr(skills)}) check${s}` : `${joinOr(skills)} check${s}`;
            return ability ? `${ability} check${s}` : `ability check${s}`;
    }
}

/** "a Dexterity (Stealth) check or Initiative roll" / plural: "attack rolls or saving throws". */
export function phraseRolls(rolls: RollSelectorShape[] | undefined, plural: boolean, withArticle: boolean): string | null {
    if (!rolls || rolls.length === 0) return 'the roll';
    if (rolls.length === 1 && rolls[0].kind === 'initiative' && !plural) return 'Initiative';
    const items = rolls.map(r => rollItem(r, plural));
    if (items.some(i => i === null)) return null;
    const list = items as string[];
    if (withArticle && !plural) list[0] = `${article(list[0])} ${list[0]}`;
    return joinOr(list);
}

const subjectLead = (s: Subject): string => (s === 'target' ? 'the target ' : s === 'you' ? 'you ' : '');

export function phraseRollModifier(p: RollModifierShape, subject: Subject): string | null {
    let clause: string | null;
    if (p.mode === 'bonus' || p.mode === 'penalty') {
        if (p.dice === undefined) return null;
        const rolls = phraseRolls(p.rolls, false, true);
        if (rolls === null) return null;
        clause = p.mode === 'bonus' ? `add ${p.dice} to ${rolls}` : `subtract ${p.dice} from ${rolls}`;
        return withDuration(clause, p.duration);
    }
    const adv = p.mode === 'advantage' ? 'Advantage' : 'Disadvantage';
    if (p.who === 'attackersAgainst') {
        const who = subject === 'you' ? 'you' : subject === 'target' ? 'the target' : 'it';
        return withDuration(`attack rolls against ${who} have ${adv}`, p.duration);
    }
    const have = subject === 'you' ? 'have' : 'has';
    let rolls: string | null;
    if (p.scope === 'next') {
        const inner = phraseRolls(p.rolls, false, false);
        rolls = inner === null || inner === 'the roll' ? null : `${subject === 'you' ? 'your' : 'its'} next ${inner}`;
    } else {
        rolls = phraseRolls(p.rolls, true, false);
    }
    if (rolls === null) return null;
    const against = p.attackTarget === 'you' ? ' against you' : p.attackTarget === 'othersThanYou' ? ' against targets other than you' : '';
    clause = `${subjectLead(subject)}${have} ${adv} on ${rolls}${against}`;
    return withDuration(clause, p.duration);
}

// ---- damage reduction -----------------------------------------------------------------------

export interface DamageReductionShape {
    amount?: string | number;
    source?: 'taken' | 'triggering' | 'incomingAttack' | 'fall';
    cancelsCriticalHit?: boolean;
    then?: { setHp: number };
    duration?: Duration;
}

export function phraseDamageReduction(p: DamageReductionShape): string | null {
    let s: string;
    if (p.amount === undefined) {
        if (p.then?.setHp === undefined) return null;
        const n = p.then.setHp;
        s = `drop to ${n} Hit Point${n === 1 ? '' : 's'} instead`;
    } else if (p.amount === 'half') {
        s = "halve the attack's damage";
        if (p.cancelsCriticalHit) s += ', and if the attack was a Critical Hit, its Critical Hit effects are canceled';
    } else if (p.amount === 'all') {
        return null;
    } else {
        const v = String(p.amount);
        switch (p.source ?? 'taken') {
            case 'taken': s = `reduce the damage taken by ${v}`; break;
            case 'triggering': s = `reduce the damage by ${v}`; break;
            case 'incomingAttack': s = `reduce incoming attack damage by ${v}`; break;
            case 'fall': s = `reduce any fall damage you take by ${v}`; break;
        }
    }
    return withDuration(s, p.duration);
}

// ---- damage (timing / extra) ----------------------------------------------------------------

export interface DamageShape {
    dice: string | number;
    damageType?: string | string[];
    extra?: boolean;
    timing?: { at: 'startOfTurn' | 'endOfTurn' | 'onHit'; of?: 'target' | 'you'; recurring?: boolean; next?: boolean; oncePerTurn?: boolean };
    duration?: Duration;
}

export function phraseDamage(p: DamageShape): string | null {
    const types = typesPhrase(p.damageType);
    if (types === null) return null;
    const t = types ? ` ${types}` : '';
    const dice = String(p.dice);
    const plain = `${dice}${t} damage`;
    const extra = hasDie(dice) ? `an extra ${dice}${t} damage` : `${dice} extra${t} damage`;
    const tm = p.timing;
    if (!tm) return null;
    let s: string | null = null;
    if (tm.at === 'onHit' && tm.of === 'you' && p.extra) {
        s = tm.oncePerTurn ? `once per turn, deal ${extra}` : `your attacks deal ${extra} to the target`;
    } else if ((tm.at === 'startOfTurn' || tm.at === 'endOfTurn') && tm.of === 'target' && !p.extra) {
        const when = tm.at === 'startOfTurn' ? 'start' : 'end';
        if (tm.recurring) s = `the target takes ${plain} at the ${when} of each of its turns`;
        else if (tm.next) s = `the target takes ${plain} at the ${when} of its next turn`;
    }
    return withDuration(s, p.duration);
}

// ---- stat modifier (speed and friends) ------------------------------------------------------

export interface StatModifierShape {
    stat: 'speed' | 'flySpeed' | 'jump' | 'reach' | 'ac';
    operation: 'add' | 'subtract' | 'set' | 'multiply';
    value: number | string;
    duration?: Duration;
}

const STAT_NAMES = { speed: 'Speed', flySpeed: 'Fly Speed', jump: 'jump distance', reach: 'reach', ac: 'AC' } as const;

export function phraseStatModifier(p: StatModifierShape, subject: Subject): string | null {
    const name = STAT_NAMES[p.stat];
    const unit = p.stat === 'ac' ? '' : ' feet';
    const v = String(p.value);
    let s: string | null = null;
    if (p.operation === 'multiply') {
        const word = p.value === 0.5 ? 'halved' : p.value === 2 ? 'doubled' : null;
        if (word === null || p.stat === 'flySpeed') return null;
        const poss = subject === 'target' ? "the target's " : subject === 'you' ? 'your ' : '';
        s = `${poss}${poss ? name : cap(name)} is ${word}`;
    } else if (p.operation === 'add' && p.stat !== 'flySpeed') {
        s = subject === 'you' ? `increase your ${name} by ${v}${unit}`
            : subject === 'target' ? `increase the target's ${name} by ${v}${unit}`
                : `${cap(name)} increases by ${v}${unit}`;
    } else if (p.operation === 'subtract' && p.stat !== 'flySpeed') {
        s = subject === 'you' ? `reduce your ${name} by ${v}${unit}` : `${subjectLead(subject)}has its ${name} reduced by ${v}${unit}`;
    } else if (p.operation === 'set' && p.stat === 'flySpeed') {
        s = `${subject === 'target' ? 'the target gains' : 'gain'} a Fly Speed of ${v} feet`;
    }
    return withDuration(s, p.duration);
}

// ---- restriction ----------------------------------------------------------------------------

export type RestrictionKind = 'reactions' | 'opportunityAttacks' | 'regainHitPoints' | 'benefitFromInvisible' | 'lie';
export const RESTRICTION_VERBS: Record<RestrictionKind, string> = {
    reactions: 'take Reactions',
    opportunityAttacks: 'make Opportunity Attacks',
    regainHitPoints: 'regain Hit Points',
    benefitFromInvisible: 'benefit from the Invisible condition',
    lie: 'knowingly tell a lie',
};

export interface RestrictionShape { blocks: RestrictionKind[]; duration?: Duration }

export function phraseRestriction(p: RestrictionShape, subject: Subject): string | null {
    if (p.blocks.length === 0) return null;
    const verbs = p.blocks.map(b => RESTRICTION_VERBS[b]);
    return withDuration(`${subjectLead(subject)}can't ${joinOr(verbs)}`, p.duration);
}

// ---- light ----------------------------------------------------------------------------------

export interface LightShape { bright?: number | string; dim?: number | string; duration?: Duration }

export function phraseLight(p: LightShape, subject: Subject): string | null {
    const verb = subject === 'target' ? 'the target sheds' : 'shed';
    let s: string;
    if (p.bright !== undefined && p.dim !== undefined) s = `${verb} Bright Light in a ${p.bright}-foot radius and Dim Light for an additional ${p.dim} feet`;
    else if (p.bright !== undefined) s = `${verb} Bright Light in a ${p.bright}-foot radius`;
    else if (p.dim !== undefined) s = `${verb} Dim Light in a ${p.dim}-foot radius`;
    else return null;
    return withDuration(s, p.duration);
}

// ---- sense ----------------------------------------------------------------------------------

export interface SenseShape { kind: 'telepathy' | 'knowLocation' | 'perceiveThrough'; count?: number | string; range?: number | string; duration?: Duration }

export function phraseSense(p: SenseShape): string | null {
    let s: string;
    switch (p.kind) {
        case 'telepathy':
            if (p.count === undefined || p.range !== undefined) return null;
            s = `gain telepathy to simultaneously contact up to ${p.count} creatures`;
            break;
        case 'knowLocation': s = "you know the target's location"; break;
        case 'perceiveThrough': s = "perceive through the target's senses"; break;
    }
    return withDuration(s, p.duration);
}

// ---- defense --------------------------------------------------------------------------------

export interface DefenseShape {
    defense: 'resistance' | 'immunity' | 'vulnerability';
    damageTypes: string[] | 'all';
    except?: string[];
    duration?: Duration;
}

export function phraseDefense(p: DefenseShape): string | null {
    const label = cap(p.defense);
    let what: string;
    if (p.damageTypes === 'all') {
        if (!p.except || p.except.length === 0 || !p.except.every(t => DAMAGE_TYPE_RE.test(t))) return null;
        what = `every damage type except ${joinAnd(p.except.map(capType))}`;
    } else {
        if (p.except || p.damageTypes.length === 0 || !p.damageTypes.every(t => DAMAGE_TYPE_RE.test(t))) return null;
        what = `${joinAnd(p.damageTypes.map(capType))} damage`;
    }
    return withDuration(`gain ${label} to ${what}`, p.duration);
}

// ---- trigger --------------------------------------------------------------------------------

export interface TriggerShape {
    event: 'take_action' | 'hit_with_attack' | 'take_damage' | 'finish_long_rest';
    actionFilter?: { action: ActionName };
    attackFilter?: { type: string };
    subject?: 'you' | 'creature';
    while?: 'raging';
    frequency?: 'oncePerTurn';
}

export function phraseTrigger(t: TriggerShape): string | null {
    let body: string;
    switch (t.event) {
        case 'take_action':
            if (!t.actionFilter) return null;
            body = `you take the ${ACTION_NAMES[t.actionFilter.action]} action`;
            break;
        case 'hit_with_attack':
            if (t.attackFilter?.type !== 'weaponOrUnarmed') return null;
            body = 'you hit a creature with a weapon or Unarmed Strike';
            break;
        case 'take_damage': body = t.subject === 'creature' ? 'a creature takes damage' : 'you take damage'; break;
        case 'finish_long_rest': body = 'you finish a Long Rest'; break;
    }
    const lead = `${t.while === 'raging' ? 'while Raging, ' : ''}${t.frequency === 'oncePerTurn' ? 'once per turn ' : ''}`;
    return `${lead}when ${body}`;
}

// ---- choice prompt --------------------------------------------------------------------------

export type ChoicePromptShape = 'chooseOne' | 'transformation' | { rollTable: { dice: string } };

export function phraseChoicePrompt(p: ChoicePromptShape): string {
    if (p === 'chooseOne') return 'choose one of the following:';
    if (p === 'transformation') return 'choose one of the following transformations:';
    return `roll ${p.rollTable.dice} to determine the effect:`;
}
