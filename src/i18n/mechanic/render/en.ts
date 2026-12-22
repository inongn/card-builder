/** English renderer: grammar and word order only. Everything it needs is in the IR. */
import type {
    ActionSpec, Block, ChoicePromptIR, ClauseCtx, Duration, DurationIR, EndRule, MechanicIR, Outcome, Payload, PayloadList, ReductionSpec, RollModSpec, RollSel,
    Subject, Target, Trigger, UpcastLabel,
} from '../ir';
import { termMap } from '../../terms';
import { capitalize, diceText, lowerFirst, trailingSentence } from './util';

const ABILITY_NAMES = termMap('en', 'abilities');
const ACTION_NAMES = termMap('en', 'standardActions');
const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** Trigger events: `subject: null` is an impersonal "When <phrase>". */
const TRIGGER_EVENT_PHRASES: Record<string, { subject: string | null; phrase: string }> = {
    make_attack: { subject: 'you', phrase: 'make an attack' },
    hit_with_attack: { subject: 'you', phrase: 'hit a creature with an attack' },
    miss_with_attack: { subject: 'you', phrase: 'miss with an attack' },
    be_hit: { subject: 'you', phrase: 'are hit by an attack' },
    take_damage: { subject: 'you', phrase: 'take damage' },
    make_save: { subject: 'you', phrase: 'make a saving throw' },
    fail_save: { subject: 'you or a creature you can see', phrase: 'fail a saving throw' },
    make_check: { subject: 'you', phrase: 'make an ability check' },
    fail_check: { subject: 'you or a creature you can see', phrase: 'fail an ability check' },
    roll_initiative: { subject: 'you', phrase: 'roll Initiative' },
    roll_damage: { subject: 'you', phrase: 'roll damage' },
    land_crit: { subject: 'you', phrase: 'score a critical hit' },
    drop_enemy_zero: { subject: 'you', phrase: 'reduce an enemy to 0 Hit Points' },
    cast_spell: { subject: 'you', phrase: 'cast a spell' },
    take_action: { subject: 'you', phrase: 'take an action' },
    restore_hit_points: { subject: 'you', phrase: 'restore Hit Points to a creature with a spell' },
    finish_long_rest: { subject: 'you', phrase: 'finish a Long Rest' },
    long_rest: { subject: 'you', phrase: 'finish a Long Rest' },
    short_rest: { subject: 'you', phrase: 'finish a Short Rest' },
    activate_rage: { subject: 'you', phrase: 'activate your Rage' },
    drop_to_zero: { subject: 'you', phrase: 'drop to 0 Hit Points' },
    fall: { subject: 'you', phrase: 'fall' },
    start_your_turn: { subject: 'you', phrase: 'start your turn' },
    on_cast: { subject: null, phrase: 'the area is created' },
    enter_area: { subject: null, phrase: 'a creature enters the area' },
    start_turn: { subject: null, phrase: 'a creature starts its turn there' },
    end_turn: { subject: null, phrase: 'a creature ends its turn there' },
    leave_area: { subject: null, phrase: 'a creature leaves the area' },
    leave_reach: { subject: null, phrase: 'a creature you can see leaves your reach' },
    enter_reach: { subject: null, phrase: 'a creature you can see enters your reach' },
    move_within_range: { subject: null, phrase: 'a creature moves within range' },
    area_moves_into_space: { subject: null, phrase: "the area moves into a creature's space" },
    move_into_space: { subject: null, phrase: "the area moves into a creature's space" },
};

const ROLL_NAMES: Record<string, string> = {
    attack: 'attack roll', check: 'ability check', abilityCheck: 'ability check', save: 'saving throw',
    savingThrow: 'saving throw', dmg: 'damage roll', trigger: 'triggering roll', roll: 'roll',
};
const ROLL_NAMES_PLURAL: Record<string, string> = {
    attack: 'attack rolls', check: 'ability checks', abilityCheck: 'ability checks', save: 'saving throws',
    savingThrow: 'saving throws', dmg: 'damage rolls', trigger: 'triggering rolls', roll: 'rolls',
};

const dice = (d: Parameters<typeof diceText>[0]) => diceText(d, 'min');

/** "a, b, or c" / "a or b" with the given conjunction (Oxford comma from three items). */
function listJoin(list: string[], conj: string): string {
    if (list.length <= 1) return list[0] ?? '';
    if (list.length === 2) return `${list[0]} ${conj} ${list[1]}`;
    return `${list.slice(0, -1).join(', ')}, ${conj} ${list[list.length - 1]}`;
}

// --- Small phrase helpers ------------------------------------------------------------

export function formatDistance(distStr: string): string {
    if (!distStr) return '';
    let str = String(distStr).trim().replace(/\.+$/, '');
    str = str.replace(/\bft\.?/gi, 'feet');
    if (/^5\s*feet$/i.test(str)) return 'reach 5 feet';
    if (/^10\s*feet$/i.test(str)) return 'reach 10 feet';
    if (/^touch$/i.test(str)) return 'reach Touch';
    if (/^self$/i.test(str)) return 'range Self';
    return str.replace(/\bfoot\b/gi, 'feet');
}

const isSameType = (s: string) => /^same( type)?$/i.test(s);
function damageType(types: string[]): string {
    return listJoin(types.map(s => (s === 'damage' || isSameType(s) ? '' : capitalize(s))).filter(Boolean), 'or');
}
/** " of the same type" when the damage repeats the type of the triggering damage (Redirect Attacks). */
const sameTypeSuffix = (types: string[]): string => (types.some(isSameType) ? ' of the same type' : '');

/** Game terms keep their capital inside a filter ("one Undead creature", "one creature with 0 Hit Points"). */
const FILTER_TERMS = /\b(undead|beasts?|humanoids?|large|bloodied|prone|hit points)\b/g;
const IRREGULAR_FILTERS: Record<string, [string, string]> = { ally: ['ally', 'allies'], allies: ['ally', 'allies'], enemy: ['enemy', 'enemies'] };

function filterText(filter: string[] | null, plural: boolean): string {
    if (!filter || filter.length === 0) return plural ? 'creatures' : 'creature';
    return filter.map(s => {
        const lower = String(s).trim().toLowerCase().replace(FILTER_TERMS, m => m.replace(/\b[a-z]/g, c => c.toUpperCase()));
        if (IRREGULAR_FILTERS[lower]) return IRREGULAR_FILTERS[lower][plural ? 1 : 0];
        if (lower === 'creatures of your choice' || lower === 'creature of your choice') {
            return plural ? 'creatures of your choice' : 'creature of your choice';
        }
        if (lower === 'self or creature' || lower === 'creature or self') return 'creature (or yourself)';
        if (plural) {
            if (lower === 'creature') return 'creatures';
            if (lower === 'Undead') return lower;
            if (lower.endsWith('s')) return lower;
            return `${lower}s`;
        }
        return lower;
    }).join(' or ');
}

function joinOr(arr: string[]): string {
    if (arr.length === 2) {
        // "a creature you can see leaves your reach" + "a creature you can see enters your reach": share the long subject.
        const w1 = arr[0].split(' '), w2 = arr[1].split(' ');
        let k = 0;
        while (k < w1.length && k < w2.length && w1[k] === w2[k]) k++;
        if (k >= 2 && k < w2.length) return `${arr[0]} or ${w2.slice(k).join(' ')}`;
        const m1 = arr[0].match(/^([a-z]+)\s+(.+)$/i);
        const m2 = arr[1].match(/^([a-z]+)\s+(.+)$/i);
        if (m1 && m2 && m1[1].toLowerCase() === m2[1].toLowerCase()) return `${arr[0]} or ${m2[2]}`;
    }
    return listJoin(arr, 'or');
}

/** "a melee weapon attack" / "an attack": the attack an event is about, from its `attackFilter`. */
function attackPhrase(f: { classification?: string; type?: string } | null, wf: { weaponType?: string; classification?: string } | null = null): string {
    const c = f?.classification ?? wf?.classification;
    const cls = c === 'finesse' ? 'melee' : c;
    const type = f?.type === 'weapon' || f?.type === 'spell' ? f.type : (wf ? 'weapon' : null);
    const words = [cls, wf?.weaponType?.toLowerCase(), type].filter(Boolean) as string[];
    const noun = words.length > 0 ? `${words.join(' ')} attack` : 'attack';
    return `${article(noun)} ${noun}`;
}

const OTHER_SUBJECTS: Record<string, string> = { creature: 'a creature', ally: 'an ally', enemy: 'an enemy' };

const SKILL_NAMES = termMap('en', 'skills');
const asArr = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** "an ability check" / "a Dexterity (Stealth) check" / "a Strength or Dexterity check": the check a trigger is about, from its `checkFilter`. */
function checkPhrase(f: { ability?: string | string[]; skill?: string | string[] } | null): string {
    const abilities = asArr(f?.ability).map(a => ABILITY_NAMES[String(a).toLowerCase()] ?? capitalize(String(a)));
    const skills = asArr(f?.skill).map(s => SKILL_NAMES[String(s)] ?? capitalize(String(s)));
    const named = abilities.length === 1 && skills.length > 0 ? [`${abilities[0]} (${listJoin(skills, 'or')})`] : [...abilities, ...skills];
    if (named.length === 0) return 'an ability check';
    const list = listJoin(named, 'or');
    return `${article(list)} ${list} check`;
}

/** "damage" / "Fire damage" / "damage from a melee attack": the damage a trigger is about, from its `damageFilter`. */
function damagePhrase(f: { damageType?: string | string[]; classification?: string } | null): string {
    const types = listJoin(asArr(f?.damageType).map(capitalize), 'or');
    const cls = f?.classification;
    const from = !cls ? '' : cls === 'spell' ? ' from a spell' : ` from ${article(`${cls} attack`)} ${cls === 'finesse' ? 'melee' : cls} attack`;
    return `${types ? `${types} ` : ''}damage${from}`;
}

/** Phrase of one trigger event, with `subject: creature|ally|enemy` (somebody else performs it; attacks are aimed at you) and the filters. */
function eventPhrase(e: string, t: Extract<Trigger, { kind: 'events' }>): { subject: string | null; phrase: string } | null {
    const base = TRIGGER_EVENT_PHRASES[e];
    if (!base) return null;
    const af = t.attackFilter;
    const wf = t.weaponFilter;
    const atk = attackPhrase(af, wf);
    const weaponOrUnarmed = af?.type === 'weaponOrUnarmed';
    const clsRaw = af?.classification ?? wf?.classification;
    const cls = clsRaw === 'finesse' ? 'melee' : clsRaw;
    const who = t.subject && OTHER_SUBJECTS[t.subject] ? OTHER_SUBJECTS[t.subject] : null;
    const weapon = `${wf?.weaponType ? `${wf.weaponType.toLowerCase()} ` : ''}weapon`;
    const hitWith = af?.type === 'unarmed' ? 'an Unarmed Strike' : weaponOrUnarmed ? `a ${cls ? `${cls} ` : ''}${weapon} or Unarmed Strike` : atk;
    const check = checkPhrase(t.checkFilter);
    const dmg = damagePhrase(t.damageFilter);
    const saveText = t.saveFilter?.text ? ` ${t.saveFilter.text.text.trim()}` : '';
    const sfn = t.saveFilter?.ability ? (() => {
        const names = asArr(t.saveFilter!.ability).map(a => ABILITY_NAMES[String(a).toLowerCase()] ?? capitalize(String(a)));
        return `${article(names[0])} ${listJoin(names, 'or')} saving throw`;
    })() : 'a saving throw';
    if (who) {
        const within = t.range ? ` within ${t.range} feet` : '';
        const others: Record<string, string> = {
            make_attack: `${who}${within} makes ${atk}`,
            hit_with_attack: `${who} hits you with ${hitWith}`,
            miss_with_attack: `${who} misses you with ${atk}`,
            be_hit: `${who}${within} is hit by ${atk}`,
            take_damage: `${who}${within} takes ${dmg}`,
            make_save: `${who} makes ${sfn}${saveText}`,
            fail_save: `${who} fails ${sfn}${saveText}`,
            make_check: `${who} makes ${check}`,
            fail_check: `${who} fails ${check}`,
            roll_initiative: `${who} rolls Initiative`,
            roll_damage: `${who} rolls ${dmg}`,
            land_crit: `${who} scores a critical hit`,
            cast_spell: `${who}${within} casts a spell`,
            take_action: `${who} takes ${t.actionFilter ? `the ${ACTION_NAMES[t.actionFilter] ?? t.actionFilter} action` : 'an action'}`,
        };
        if (others[e]) return { subject: null, phrase: others[e] };
    }
    let phrase = base.phrase;
    switch (e) {
        case 'take_action': if (t.actionFilter) phrase = `take the ${ACTION_NAMES[t.actionFilter] ?? t.actionFilter} action`; break;
        case 'make_attack': phrase = `make ${atk}`; break;
        case 'hit_with_attack': phrase = `hit a creature with ${hitWith}`; break;
        case 'miss_with_attack': phrase = `miss with ${atk}`; break;
        case 'be_hit': phrase = `are hit by ${atk}`; break;
        case 'cast_spell': {
            const sf = t.spellFilter;
            if (sf?.name) phrase = `cast ${sf.nameRef?.en ?? sf.name}`;
            else if (sf?.school) {
                const schools = (Array.isArray(sf.school) ? sf.school : [sf.school]).map(capitalize);
                phrase = `cast ${article(schools[0])} ${listJoin(schools, 'or')} spell${sf.level ? ` of level ${sf.level}` : ''}`;
            } else if (sf?.level) phrase = `cast a level ${sf.level} spell`;
            break;
        }
        case 'make_save': case 'fail_save':
            phrase = phrase.replace('a saving throw', sfn) + saveText;
            break;
        case 'make_check': case 'fail_check':
            phrase = phrase.replace('an ability check', check);
            break;
        case 'take_damage': case 'roll_damage':
            phrase = phrase.replace(/damage$/, dmg);
            break;
    }
    let subject = base.subject;
    if (t.range && subject?.startsWith('you or a creature')) subject = `you or a creature within ${t.range} feet`;
    return { subject, phrase };
}

export function formatTrigger(trigger: Trigger | null): string {
    if (!trigger) return '';
    if (trigger.kind === 'text') return trigger.text.text;
    const personal: ({ subject: string; phrase: string } | string)[] = [];
    const impersonal: string[] = [];
    for (const e of trigger.events) {
        const entry = eventPhrase(e, trigger);
        if (!entry) personal.push(String(e).replace(/_/g, ' '));
        else if (entry.subject === null) impersonal.push(entry.phrase);
        else personal.push({ subject: entry.subject, phrase: entry.phrase });
    }
    const parts: string[] = [];
    if (impersonal.length > 0) parts.push(`When ${joinOr(impersonal)}`);
    const bySubject = new Map<string, string[]>();
    for (const p of personal) {
        if (typeof p === 'string') continue;
        if (!bySubject.has(p.subject)) bySubject.set(p.subject, []);
        bySubject.get(p.subject)!.push(p.phrase);
    }
    for (const [subject, phrases] of bySubject) parts.push(`When ${subject} ${joinOr(phrases)}`);
    const raw = personal.filter((p): p is string => typeof p === 'string');
    if (raw.length > 0) parts.push(`When you ${joinOr(raw)}`);
    const body = parts.map((p, i) => (i === 0 ? p : lowerFirst(p))).join(', or ');
    const raging = trigger.whileState === 'raging';
    const lead = `${raging ? 'While Raging, ' : ''}${trigger.frequency === 'oncePerTurn' ? (raging ? 'once per turn ' : 'Once per turn ') : ''}`;
    return lead ? `${lead}${lowerFirst(body)}` : body;
}

/** The prompt of a choice mechanic ("Choose one of the following:"). */
function choicePrompt(p: ChoicePromptIR): string {
    if (p.kind === 'chooseOne') return 'Choose one of the following:';
    if (p.kind === 'transformation') return 'Choose one of the following transformations:';
    return `Roll ${p.dice} to determine the effect:`;
}

function actionNoun(action: string): string {
    if (action === 'bonus_action') return 'Bonus Action';
    if (action === 'free_action') return 'free action';
    if (action === 'reaction') return 'reaction';
    return 'action';
}
const article = (noun: string) => (/^[aeiou]/i.test(noun) ? 'an' : 'a');

/** Free text of a block: its narrative clause (the activity summary) or its own text. */
const blockText = (b: Block): string => (b.narrative ? b.narrative.text.trim() : (b.text ? b.text.text.trim() : ''));

function formatRepeat(action: string | null, pattern: string | undefined): string {
    if (!action) return '';
    const noun = actionNoun(action);
    const what = pattern === 'attack' ? 'repeat the attack'
        : pattern === 'save' ? 'move the effect and repeat the save' : 'repeat the effect';
    return ` _Repeat:_ On subsequent turns, you can take ${article(noun)} ${noun} to ${what}.`;
}

/** "15-foot Cone", "20-foot Cube", "10-foot Emanation" (a side or length) versus "20-foot-radius Sphere" (a radius). */
const sizePhraseOf = (shape: string, size: string) => {
    const s = shape.toLowerCase();
    const flat = ['line', 'wall', 'cone', 'cube', 'square', 'emanation'].includes(s);
    return flat ? `${size}-foot ${shape}` : `${size}-foot-radius ${shape}`;
};

/** A Cone, a Cube or a Line starts at its origin; the other areas are centered on theirs. */
const isDirected = (shape: string): boolean => /^(line|cone|cube)$/i.test(shape);

function formatTargetText(t: Target | null, formattedRange: string, isAttack: boolean, subject: Subject): string {
    if (!t) return '';
    if (t.text) return `, ${t.text.text}`;
    const cleanRange = formattedRange.replace(/^(range|reach)\s*/i, '').trim();
    const single = filterText(t.filter, false);
    const plural = filterText(t.filter, true);

    if (t.aoe) {
        const shape = capitalize(t.aoe.shape);
        const sizePhrase = sizePhraseOf(shape, t.aoe.size);
        const directed = isDirected(shape);
        let rangePart = '';
        const lowerRange = cleanRange.toLowerCase();
        if (t.inherit === 'trigger' || t.inherit === 'prev_step') {
            rangePart = ' centered on the target';
        } else if (lowerRange === 'self' || shape.toLowerCase() === 'emanation') {
            const noun = subject.en === 'You' ? 'you' : subject.en.toLowerCase();
            rangePart = directed ? ` originating from ${noun}` : ` centered on ${noun}`;
        } else if (cleanRange) {
            rangePart = ` centered on a point within ${cleanRange}`;
        }
        return `, each ${single} in a ${sizePhrase}${rangePart}`;
    }
    if (t.inherit === 'trigger') return t.attackerTrigger ? ', the attacker' : ', the target';
    if (t.inherit === 'prev_step') return '';

    const countRaw = t.count ?? '';
    const countNum = parseInt(countRaw, 10);
    if (t.type === 'multiple' || t.type === 'multi' || (!isNaN(countNum) && countNum > 1)) {
        // An attack roll already states its range, and a single target goes without saying.
        if (isAttack && countNum === 1 && !t.filter) return '';
        const rangePart = !isAttack && cleanRange && !/^self$/i.test(cleanRange) ? ` within ${cleanRange}` : '';
        if (!countRaw || isNaN(countNum)) return `, ${plural} of your choice${rangePart}`;
        if (countNum === 1) return `, one ${t.filter ? single : 'target'}${rangePart}`;
        const noun = t.filter ? plural : 'targets';
        return `, up to ${countRaw} ${noun}${rangePart}`;
    }
    if (isAttack) return '';
    if (!cleanRange) return '';
    const lowerRange = cleanRange.toLowerCase();
    if (lowerRange === 'self') return '';
    if (lowerRange === 'touch') return `, one ${single} you touch`;
    return `, one ${single} within ${cleanRange}`;
}

// --- Payloads --------------------------------------------------------------------------

const END_TURN_PHRASES: Record<string, string> = {
    end_of_your_next_turn: ' until the end of your next turn',
    end_of_its_next_turn: ' until the end of its next turn',
    end_of_next_turn: ' until the end of next turn',
    start_of_your_next_turn: ' until the start of your next turn',
    start_of_its_next_turn: ' until the start of its next turn',
};

function endPhrase(end: EndRule | null, map: Record<string, string>): string {
    if (!end) return '';
    if (end.kind === 'text') return ` (${end.text.text})`;
    return map[end.code] ?? ` (${end.evaluated})`;
}

function conditionEnd(end: EndRule | null): string {
    if (!end) return '';
    if (end.kind === 'text') return ` (${end.text.text})`;
    let actionCheck = ' (escape DC)';
    if (end.code === 'action_check') {
        const dc = end.dc.replace(/^DC\s*/i, '').trim();
        actionCheck = dc && !dc.includes('$') ? ` (escape DC ${dc})` : ' (escape DC)';
    }
    return ({
        take_damage: ' (ends if the target takes damage)',
        repeat_save_on_damage: ' (repeats save whenever it takes damage)',
        action_check: actionCheck,
        turn_repeat_save: ' (repeats save at end of each turn)',
        end_of_its_next_turn: ' until the end of its next turn',
        end_of_your_next_turn: ' until the end of your next turn',
        start_of_your_next_turn: ' until the start of your next turn',
        end_of_next_turn: ' until the end of next turn',
        break_line_of_sight: ' (repeats save if the target breaks line of sight)',
        '1_minute': ' for 1 minute',
    } as Record<string, string>)[end.code] ?? ` (${end.evaluated})`;
}

function rollModifier(p: Extract<Payload, { kind: 'rollModifier' }>, ctx: ClauseCtx): string {
    if (p.text) return p.text.text;
    if (p.spec) return rollModifierSpec(p.spec, ctx);
    const mod = p.modifier;
    const endStr = endPhrase(p.end, END_TURN_PHRASES);
    const you = ctx.subject.you;
    const self = ctx.targetSelf;
    const pronoun = self ? (you ? 'you' : 'it') : 'the target';
    const possessive = self ? (you ? 'your' : 'its') : 'its';
    const rolls = p.rolls;
    const generic = rolls.length === 0 || (rolls.length === 1 && rolls[0].raw === 'roll' && !p.hasTargetRolls);
    const list = () => listJoin(rolls.map(r => ROLL_NAMES_PLURAL[r.ev] || r.ev), ctx.hasTrigger ? 'or' : 'and');
    const single = () => {
        if (rolls[0].ev === 'initiative') return 'Initiative';
        const label = ROLL_NAMES[rolls[0].ev] || rolls[0].ev;
        return ctx.hasTrigger ? `the ${label}` : `${possessive} next ${label}`;
    };

    if (p.yoursAgainstTarget && p.nextOnly) return `you have Advantage on your next attack roll against the target${endStr.replace(/^ until/, ' before')}`;
    if (mod === 'advantage') {
        if (p.saveAbilities) {
            const abils = p.saveAbilities.map(a => ABILITY_NAMES[a.toLowerCase()] || capitalize(a));
            return `has Advantage on ${listJoin(abils, 'and')} saving throws${endStr}`;
        }
        if (p.saveText) return `has Advantage on saving throws ${p.saveText.text}${endStr}`;
    }
    if (mod === 'advantage' || mod === 'disadvantage') {
        const word = mod === 'advantage' ? 'Advantage' : 'Disadvantage';
        if (generic) return `has ${word} on the roll${endStr}`;
        if (rolls.length > 1) return `has ${word} on ${list()}${endStr}`;
        return `has ${word} on ${single()}${endStr}`;
    }
    if (mod === 'reroll') {
        if (generic) return `rerolls the roll${endStr}`;
        return `rerolls the ${rolls.map(r => ROLL_NAMES[r.ev] || r.ev).join(' or ')}${endStr}`;
    }
    if (mod === 'attacksAgainstAdvantage' && p.nextOnly) return `the next attack roll against ${pronoun}${endStr.replace(/^ until/, ' before')} has Advantage`;
    if (mod === 'attacksAgainstAdvantage') return `attack rolls against ${pronoun} have Advantage${endStr}`;
    if (mod === 'attacksAgainstDisadvantage') return `attack rolls against ${pronoun} have Disadvantage${endStr}`;
    const formula = dice(p.dice);
    if (mod === 'add' || mod === 'subtract') {
        const verb = mod === 'add' ? `adds ${formula} to` : `subtracts ${formula} from`;
        if (generic) return `${verb} the roll${endStr}`;
        if (rolls.length > 1) return `${verb} ${list()}${endStr}`;
        return `${verb} ${single()}${endStr}`;
    }
    return p.text ? (p.text as { text: string }).text : '';
}

function statModifier(p: Extract<Payload, { kind: 'statModifier' }>): string {
    const stat = p.stat;
    const statName = stat === 'ac' ? 'AC' : stat === 'saves' ? 'saving throws' : capitalize(stat);
    const num = Number(p.value);
    const isNeg = !isNaN(num) && num < 0;
    const abs = !isNaN(num) ? Math.abs(num) : p.value;
    const speedSuffix = stat === 'speed' ? ' feet' : '';
    const endStr = endPhrase(p.end, END_TURN_PHRASES);
    const suffix = `${p.text ? ` ${p.text.text}` : ''}${endStr}`;
    if (stat === 'flyspeed') return `gain a Fly Speed of ${p.value} feet${p.hover ? ' (hover)' : ''}${suffix}`;
    const named = { swimspeed: 'Swim Speed', climbspeed: 'Climb Speed', burrowspeed: 'Burrow Speed' } as Record<string, string>;
    if (named[stat]) return `gain a ${named[stat]} of ${p.value} feet${suffix}`;
    if (['darkvision', 'blindsight', 'truesight', 'tremorsense'].includes(stat)) {
        return `gain ${capitalize(stat)} with a range of ${p.value} feet${suffix}`;
    }
    if (p.operation === 'set') {
        const val = p.abilityMod ? `${p.value} plus its ${ABILITY_NAMES[p.abilityMod] || capitalize(p.abilityMod)} modifier` : p.value;
        return `base ${statName} becomes ${val}${endStr}`;
    }
    if (p.factor !== null && V2_STATS[stat]) {
        const word = p.factor === 0.5 ? 'halved' : p.factor === 2 ? 'doubled' : `multiplied by ${p.factor}`;
        return `has its ${V2_STATS[stat]} ${word}${endStr}`;
    }
    const feet = V2_STATS[stat] ? ' feet' : speedSuffix;
    const label = V2_STATS[stat] ?? statName;
    if (p.operation === 'subtract' || isNeg) return `has its ${label} reduced by ${abs}${feet}${endStr}`;
    if (V2_STATS[stat]) return `has its ${label} increased by ${abs}${feet}${endStr}`;
    return `gains a +${abs} bonus to ${statName}${speedSuffix}${endStr}`;
}

/** Stats measured in feet that the structured statModifier words as "has its Speed halved / increased by 10 feet". */
const V2_STATS: Record<string, string> = { speed: 'Speed', jump: 'jump distance', reach: 'reach' };

const TIMING_TURNS = (t: NonNullable<Extract<Payload, { kind: 'damage' }>['timing']>): string =>
    t.recurring ? 'each of its turns' : t.next ? 'its next turn' : 'its turn';

/** Damage with a timing ("takes 2d4 Acid damage at the end of its next turn") or marked extra ("once per turn, deal an extra 1d6 ..."). */
function timedDamage(p: Extract<Payload, { kind: 'damage' }>): string {
    const d = dice(p.dice);
    const type = damageType(p.types);
    const t = type ? ` ${type}` : '';
    const hasDie = /[0-9X]d[0-9X]/.test(d.replace(/\$\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, 'X'));
    const same = sameTypeSuffix(p.types);
    const extra = p.extra ? (hasDie ? `an extra ${d}${t} damage${same}` : `${d} extra${t} damage${same}`) : `${d}${t} damage${same}`;
    const tm = p.timing;
    if (!tm) return extra;
    if (tm.at === 'onHit') return tm.oncePerTurn ? `once per turn, deal ${extra}` : `your attacks deal ${extra} to the target`;
    return `the target takes ${extra} at the ${tm.at === 'startOfTurn' ? 'start' : 'end'} of ${TIMING_TURNS(tm)}`;
}

function lightClause(p: Extract<Payload, { kind: 'light' }>): string {
    if (p.bright !== null && p.dim !== null) return `sheds Bright Light in a ${p.bright}-foot radius and Dim Light for an additional ${p.dim} feet`;
    if (p.bright !== null) return `sheds Bright Light in a ${p.bright}-foot radius`;
    return `sheds Dim Light in a ${p.dim ?? '0'}-foot radius`;
}

function senseClause(p: Extract<Payload, { kind: 'sense' }>): string {
    switch (p.sense) {
        case 'telepathy': return `gain telepathy to simultaneously contact up to ${p.count ?? 'one'} creature${p.count === '1' ? '' : 's'}${p.range ? ` within ${p.range} feet` : ''}`;
        case 'knowLocation': return "you know the target's location";
        default: return "perceive through the target's senses";
    }
}

// --- Structured roll modifiers, damage reduction, restrictions (schema v2) ------------------------

const abilityName = (a: string): string => ABILITY_NAMES[a.toLowerCase()] ?? capitalize(a);
const skillName = (s: string): string => SKILL_NAMES[s] ?? capitalize(s.replace(/([a-z])([A-Z])/g, '$1 $2'));

/** "Strength", "Dexterity (Stealth)" ... the part of a check before the noun. */
function checkHead(r: RollSel, conj: string): string {
    const ability = listJoin(r.ability.map(abilityName), conj);
    const skills = listJoin(r.skill.map(skillName), conj);
    if (skills) return ability ? `${ability} (${skills})` : skills;
    return ability || 'ability';
}

function rollItem(r: RollSel, plural: boolean): string {
    const s = plural ? 's' : '';
    const conj = plural ? 'and' : 'or';
    const ability = listJoin(r.ability.map(abilityName), conj);
    switch (r.kind) {
        case 'attack': return `${ability ? `${ability}-based ` : ''}attack roll${s}`;
        case 'damage': return `${ability ? `${ability}-based ` : ''}damage roll${s}`;
        case 'd20Test': return `D20 Test${s}`;
        case 'initiative': return `Initiative roll${s}`;
        case 'save': return `${ability ? `${ability} ` : ''}saving throw${s}`;
        default: return `${checkHead(r, conj)} check${s}`;
    }
}

/** "a Dexterity (Stealth) check or Initiative roll" (singular) / "attack rolls and saving throws" (plural). */
function rollsPhrase(rolls: RollSel[], plural: boolean, withArticle: boolean): string {
    if (rolls.length === 0) return 'the roll';
    if (rolls.length === 1 && rolls[0].kind === 'initiative' && !plural) return 'Initiative';
    const conj = plural ? 'and' : 'or';
    if (plural && rolls.length > 1 && rolls.every(r => r.kind === 'check')) {
        return `${listJoin(rolls.map(r => checkHead(r, 'and')), 'and')} checks`;
    }
    const items = rolls.map(r => rollItem(r, plural));
    if (withArticle && !plural) items[0] = `${article(items[0])} ${items[0]}`;
    return listJoin(items, conj);
}

/** Roll modifier in the shared clause form (`has Advantage on ...`, `adds ... to ...`) the list formatter conjugates. */
function rollModifierSpec(s: RollModSpec, ctx: ClauseCtx): string {
    const you = ctx.subject.you;
    const self = ctx.targetSelf;
    const pronoun = self ? (you ? 'you' : 'it') : 'the target';
    const possessive = self && you ? 'your' : 'its';
    if (s.who === 'attackersAgainst' && (s.mode === 'bonus' || s.mode === 'penalty')) {
        return `attack rolls against ${pronoun} are ${s.mode === 'bonus' ? 'increased' : 'reduced'} by ${dice(s.dice)}`;
    }
    if (s.mode === 'bonus' || s.mode === 'penalty') {
        const formula = dice(s.dice).replace(/^\+/, '');
        const target = s.scope === 'next' ? `${possessive} next ${rollsPhrase(s.rolls, false, false)}` : rollsPhrase(s.rolls, s.scope === 'all', true);
        return s.mode === 'bonus' ? `adds ${formula} to ${target}` : `subtracts ${formula} from ${target}`;
    }
    if (s.mode === 'floor' || s.mode === 'reroll') {
        const on = s.rolls.length > 0 ? ` on ${rollsPhrase(s.rolls, true, false)}` : '';
        const v = s.dice?.text ?? null;
        if (s.mode === 'floor') {
            if (v === null) return `treats a low d20 roll as a higher number${on}`;
            const n = Number(v);
            const art = /^(8|11|18)/.test(v) ? 'an' : 'a';
            return isNaN(n) ? `treats a d20 roll lower than ${v} as ${v}${on}` : `treats a d20 roll of ${n - 1} or lower as ${art} ${v}${on}`;
        }
        return `rerolls the d20${on}${v !== null ? ` when it shows ${v} or lower` : ''}, using the new roll`;
    }
    const word = s.mode === 'advantage' ? 'Advantage' : 'Disadvantage';
    if (s.who === 'attackersAgainst') return `attack rolls against ${pronoun} have ${word}`;
    const rolls = s.scope === 'next' ? `${possessive} next ${rollsPhrase(s.rolls, false, false)}` : rollsPhrase(s.rolls, true, false);
    const against = s.attackTarget === 'you' ? ' against you' : s.attackTarget === 'othersThanYou' ? ' against targets other than you' : '';
    return `has ${word} on ${rolls}${against}`;
}

/** You shield somebody else: the reduction is yours, not the target's. */
const protects = (ctx: ClauseCtx): boolean => ctx.subject.you && !ctx.targetSelf;

function damageReductionSpec(s: ReductionSpec, protecting: boolean): string {
    if (protecting && s.amount !== null && s.amount !== 'half') return `you reduce the damage the target takes by ${dice(s.amount)}`;
    if (s.amount === null) {
        const n = s.setHp ?? '1';
        return `drop to ${n} Hit Point${n === '1' ? '' : 's'} instead`;
    }
    if (s.amount === 'half') {
        return `${protecting ? 'you ' : ''}halve the attack's damage${s.roundDown ? ' (round down)' : ''}${s.cancelsCriticalHit ? ', and if the attack was a Critical Hit, its Critical Hit effects are canceled' : ''}`;
    }
    const v = dice(s.amount);
    switch (s.source) {
        case 'triggering': return `reduce the damage by ${v}`;
        case 'incomingAttack': return `reduce incoming attack damage by ${v}`;
        case 'fall': return `reduce any fall damage you take by ${v}`;
        default: return `reduce the damage taken by ${v}`;
    }
}

function restrictionClause(blocks: string[], ctx: ClauseCtx): string {
    const poss = ctx.targetSelf && ctx.subject.you ? 'your' : 'its';
    const verbs: Record<string, string> = {
        reactions: 'take Reactions',
        opportunityAttacks: 'make Opportunity Attacks',
        bonusAction: 'take Bonus Actions',
        actionOrBonusAction: `take an action or a Bonus Action on ${poss} turn`,
        bothActionAndBonusAction: `take both an action and a Bonus Action on ${poss} turn`,
        regainHitPoints: 'regain Hit Points',
        benefitFromInvisible: 'benefit from the Invisible condition',
        benefitFromCover: 'benefit from Cover',
        lie: 'knowingly tell a lie',
        verbalSpells: 'cast spells with Verbal components',
    };
    return `can't ${listJoin(blocks.map(b => verbs[b] ?? b), 'or')}`;
}

// --- Duration, action and cast clauses (schema v2) ---------------------------------------------

const DURATION_CODES: Record<string, string> = {
    end_of_your_next_turn: 'until the end of your next turn',
    end_of_its_next_turn: 'until the end of its next turn',
    end_of_next_turn: 'until the end of next turn',
    start_of_your_next_turn: 'until the start of your next turn',
    start_of_its_next_turn: 'until the start of its next turn',
    end_of_current_turn: 'until the end of the current turn',
    '1_minute': 'for 1 minute',
    take_damage: 'until it takes damage',
    break_line_of_sight: 'until it breaks line of sight',
};
const WHILE_STATES: Record<string, string> = { raging: 'while Raging', concentrating: 'while concentrating', active: 'while active', spellDuration: 'for the duration' };

/** "until the start of your next turn" / "for 1 minute" / "while Raging". */
function durationPhrase(d: DurationIR): string {
    if (d.kind === 'code') return DURATION_CODES[d.code] ?? d.code.replace(/_/g, ' ');
    if (d.kind === 'while') return WHILE_STATES[d.state] ?? `while ${d.state}`;
    if (d.unit === 'turn' && d.amount === '1') return 'for the turn';
    return `for ${d.amount} ${d.unit}${d.amount === '1' ? '' : 's'}`;
}

/** Attaches a duration to a clause: `while active` leads ("while active, cast ..."), the others trail. */
function withDuration(clause: string, d: DurationIR | null | undefined): string {
    if (!d || !clause) return clause;
    const ph = durationPhrase(d);
    return d.kind === 'while' && d.state === 'active' ? `${ph}, ${clause}` : `${clause} ${ph}`;
}

/** 0-10 as a word; anything else (numbers, evaluated expressions) verbatim. */
const countWord = (c: string): string => (/^\d+$/.test(c.trim()) && Number(c) <= 10 ? NUM_WORDS[Number(c)] : c);
const isOne = (c: string): boolean => c.trim() === '1';

function actionNames(list: string[]): string[] { return list.map(a => ACTION_NAMES[a] ?? a); }

function actionSpec(s: ActionSpec): string {
    let clause: string;
    const count = s.count ?? '1';
    if (s.attackName) clause = `make ${countWord(count)} ${s.attackName} attack${isOne(count) ? '' : 's'}`;
    else if (s.action === 'unarmedStrike') clause = `make ${countWord(count)} Unarmed Strike${isOne(count) ? '' : 's'}`;
    else if (s.action === 'opportunityAttack') clause = 'make an Opportunity Attack';
    else if (s.options) clause = `take the ${listJoin(actionNames(s.options), 'or')} action`;
    else if (s.all) clause = `take both the ${listJoin(actionNames(s.all), 'and')} actions`;
    else clause = `take the ${ACTION_NAMES[s.action ?? ''] ?? s.action} action`;
    if (s.free) clause += ' at no action cost';
    if (s.actor) {
        if (s.actor.id === 'target') return `have the target ${clause}`;
        if (s.actor.id === 'ally') return `have an ally ${clause}`;
        return `command your ${s.actor.en} to ${clause}`;
    }
    return clause;
}

const CASTING_TIMES: Record<string, string> = { action: 'an Action', bonus_action: 'a Bonus Action', free_action: 'a free action', reaction: 'a Reaction' };

function castClause(p: Extract<Payload, { kind: 'cast' }>): string {
    let s = `cast ${p.spell.en}`;
    if (p.castingTime) s += ` as ${CASTING_TIMES[p.castingTime] ?? p.castingTime}`;
    if (p.noSlot && p.noMaterial) s += ' without expending a spell slot or requiring Material components';
    else if (p.noSlot) s += ' without expending a spell slot';
    else if (p.noMaterial) s += ' without Material components';
    return s;
}

function formatPayload(p: Payload, ctx: ClauseCtx): string {
    const f = formatPayloadCore(p, ctx);
    return p.duration ? withDuration(f, p.duration) : f;
}

function formatPayloadCore(p: Payload, ctx: ClauseCtx): string {
    switch (p.kind) {
        case 'literal': return p.text;
        case 'narrative':
        case 'text': {
            const lowered = lowerFirst(p.kind === 'narrative' ? p.text : p.text.text);
            return lowered
                .replace(/\b(?<!\b(the|a|an|each|every|another|that|this|same|one|any|new|no|different|other|original|next|chosen|second|its|your|their|can)\s+)target\b/gi, 'the target')
                .replace(/\.$/, '');
        }
        case 'damage': {
            if (p.timing || p.extra) return timedDamage(p);
            const d = dice(p.dice);
            const type = damageType(p.types);
            if (p.text) {
                const t = p.text.text.trim();
                if (d && !t.includes(d) && !/^(gain|add|deal|take|plus)\b/i.test(t)) return `${d} ${t}`.trim();
                return t;
            }
            return d ? `${d}${type ? ` ${type}` : ''} damage${sameTypeSuffix(p.types)}` : 'damage';
        }
        case 'healing': {
            const label = p.temp ? 'Temporary Hit Points' : 'Hit Points';
            const d = dice(p.dice);
            return `${p.temp ? 'gain' : 'regain'} ${d ? `${d} ${label}` : label}`;
        }
        case 'condition': {
            const cond = listJoin(p.conditions.map(capitalize), p.chooseOne ? 'or' : 'and');
            const base = cond.toLowerCase() === 'prone' ? 'Prone' : `the ${cond} condition${p.conditions.length > 1 && !p.chooseOne ? 's' : ''}`;
            const loc = p.location ? `, banished to ${p.location.text}` : '';
            const extra = p.text ? ` ${p.text.text}` : '';
            return `${base}${loc}${extra}${conditionEnd(p.end)}`;
        }
        case 'rollModifier': return rollModifier(p, ctx);
        case 'movement': {
            if (p.text) return p.text.text;
            const dist = `${p.distance ?? '5'} feet`;
            if (p.forced) {
                if (p.direction === 'push') return `pushed up to ${dist} away`;
                if (p.direction === 'pull') return `pulled up to ${dist} closer`;
                return `moved up to ${dist}`;
            }
            return `move up to ${dist}${p.provokes ? '' : ' without provoking Opportunity Attacks'}`;
        }
        case 'statModifier': return statModifier(p);
        case 'defense': {
            const label = p.defense === 'immunity' ? 'Immunity' : (p.defense === 'vulnerability' ? 'Vulnerability' : 'Resistance');
            const parts: string[] = [];
            if (p.all) {
                parts.push(p.except.length > 0 ? `every damage type except ${listJoin(p.except.map(capitalize), 'and')}` : 'all damage');
            }
            if (p.damageTypes) {
                const dmg = listJoin(p.damageTypes.map(capitalize).filter(Boolean), 'and');
                if (dmg) parts.push(`${dmg} damage`);
            }
            if (p.conditions) {
                const c = p.conditions.map(capitalize);
                parts.push(`the ${c.length === 1 ? `${c[0]} condition` : `${listJoin(c, 'and')} conditions`}`);
            }
            const endStr = endPhrase(p.end, END_TURN_PHRASES);
            if (parts.length === 0) return p.text ? p.text.text : '';
            return `gain ${label} to ${parts.join(' and ')}${endStr}`;
        }
        case 'light': return lightClause(p);
        case 'sense': return senseClause(p);
        case 'restriction': return p.text ? p.text.text : restrictionClause(p.blocks, ctx);
        case 'damageReduction': {
            if (p.text) return p.text.text;
            if (p.spec) return damageReductionSpec(p.spec, protects(ctx));
            const val = p.dice ? dice(p.dice) : (p.flat ?? '');
            if (val && protects(ctx)) return `you reduce the damage the target takes by ${val}`;
            const dt = listJoin((p.damageTypes ?? []).map(capitalize).filter(Boolean), 'or');
            const typeStr = dt ? `${dt} ` : '';
            if (p.halve) return `${typeStr}damage taken is halved`;
            return val ? `reduce the ${typeStr}damage taken by ${val}` : '';
        }
        case 'teleport': {
            if (p.text && /^(you|the target|the spirit|the steed|the defender|the familiar|the vestige|the beast|the companion)\b/i.test(p.text.raw.trim())) {
                return p.text.text.trim();
            }
            const dist = /feet$/i.test(p.distance) ? p.distance : `${p.distance} feet`;
            const custom = p.text ? ` ${p.text.text.trim()}` : (ctx.subject.you ? ' to an unoccupied space you can see' : ' to an unoccupied space it can see');
            return p.target === 'target' ? `the target is teleported up to ${dist}${custom}` : `teleport up to ${dist}${custom}`;
        }
        case 'conditionCleanse': {
            if (p.all) return 'end all conditions on the target';
            const c = p.conditions.map(capitalize);
            if (c.length === 1) return `end the ${c[0]} condition on the target`;
            const count = p.count === null || p.count === '1' ? 'one' : p.count;
            return `end ${count} condition on the target: ${listJoin(c, 'or')}`;
        }
        case 'cast': return p.text ? p.text.text : castClause(p);
        case 'action': {
            if (p.text) return p.text.text;
            if (p.spec) return actionSpec(p.spec);
            if (p.actionType === 'offHandAttack') return 'take an Off-Hand Attack';
            const noMod = p.noAbilityMod ? '. You do not add your ability modifier to the damage' : '';
            if (p.actionType === 'attack') {
                if (p.light) {
                    const names = [...new Set(p.weapons.map(w => `_${w.name}_`))];
                    const list = names.length === 0 ? 'a Light weapon' : `a ${listJoin(names, 'or')}`;
                    return `make one attack with ${list}${noMod}`;
                }
                return `take an additional weapon attack${noMod}`;
            }
            if (p.actionType === 'general') return 'take one additional action, except the Magic action';
            return `take ${p.actionType ? `a ${p.actionType}` : 'an action'}`;
        }
        case 'transform': {
            const names = p.statblocks.map(n => n.en);
            return `transform into ${names.length > 0 ? `${article(names[0])} ${listJoin(names, 'or')}` : 'another form'}`;
        }
        case 'summon': return `summon ${listJoin(p.statblocks.map(n => n.en), 'or') || 'a creature'}`;
        case 'choice': {
            const lines = p.options.map(o => {
                const name = o.name ? `**${o.name.raw}**: ` : '';
                const body = o.text ? o.text.text : (o.payloads ? formatPayloadList(o.payloads, ctx) : '');
                return `> ${name}${trailingSentence(body)}`;
            }).join('\n\n');
            return `${p.text ? p.text.text : 'Choose one of the following:'}\n\n${lines}`;
        }
        default: return '';
    }
}

const THIRD_PERSON = /^(gain|add|take|roll|reroll|lose|move|make|use|deal|halve|push|pull|reduce|increase|swap|spend|regain|get|learn|cast|teleport|create|detect|end|double|change|give|grant|cause|drop|ignore|suppress|activate|have|become)\b/i;
function conjugateToThirdPerson(body: string): string {
    return body.replace(THIRD_PERSON, match => {
        const m = match.toLowerCase();
        if (m === 'have') return 'has';
        if (/(ch|sh|ss|x|zz)$/.test(m)) return `${m}es`;
        return `${m}s`;
    });
}

/** A clause that continues the subject's predicate (starts with a verb), as opposed to one with its own subject. */
const PREDICATE_CONTINUATION = /^(?:gains?|has|have|gets?|takes?|knows?|treats?|pursues?|regards?|ends?|must|can|can't|cannot|is|are|becomes?|deals?|drops?|glows?|casts?|teleports?|moves?|makes?|uses?|adds?|subtracts?|rerolls?|reduces?|increases?|halves?|doubles?|regains?|loses?|ignores?|suppresses?|creates?|summons?|transforms?|sheds?|learns?|speaks?|perceives?|swaps?|spends?|rolls?|replaces?|imposes?|grants?|gives?|chooses?|expends?|releases?|flees?)\b/i;

const PREDICATE_KINDS = new Set(['condition', 'statModifier', 'defense', 'light', 'restriction']);

/** A condition whose end rule the next condition repeats: the rule is written once, after the last of them. */
const sharedEnd = (p: Payload, next: Payload | undefined): boolean =>
    p.kind === 'condition' && next?.kind === 'condition' && !!p.end && JSON.stringify(p.end) === JSON.stringify(next.end);

/** A verb in the third person: what the target does ("has", "takes", "can't"), not what you do ("take", "deal"). */
const THIRD_PERSON_START = /^(?:has|is|can|can't|cannot|must|gets|gains|takes|makes|knows|treats|becomes|drops|moves|uses|adds|subtracts|loses|regains|sheds|learns|glows)\b/i;

/**
 * Clauses into sentences. The predicates of one subject form a list ("You gain X, have Y, and can Z"); one clause with
 * its own subject may close the sentence (", and your Speed is halved"); anything after that starts a new sentence.
 */
function joinClauses(clauses: string[], subject: string | null): string {
    const sentences: { list: string[]; tail: string | null }[] = [];
    let result = '';
    const flush = () => {
        for (const { list, tail } of sentences.splice(0)) {
            // Two predicates of one subject ("You cast Moonbeam and glow faintly") take no comma.
            const body = `${listJoin(list, 'and')}${tail === null ? '' : `, and ${tail}`}`;
            result = result ? `${result}. ${capitalize(body)}` : body;
        }
    };
    for (const raw of clauses) {
        const block = raw.includes('\n\n');
        const part = block ? raw : raw.replace(/\.$/, '');
        const last = sentences[sentences.length - 1];
        if (block) {
            flush();
            const lead = part.replace(/^and\s+/i, '');
            result = result ? `${result}. ${capitalize(lead)}` : part;
        } else if (!last) sentences.push({ list: [part], tail: null });
        else if (PREDICATE_CONTINUATION.test(part) && last.tail === null) last.list.push(part);
        else if (PREDICATE_CONTINUATION.test(part) && subject) sentences.push({ list: [`${subject} ${part}`], tail: null });
        else if (last.tail === null && !/\. /.test(last.list[last.list.length - 1])) last.tail = part;
        else sentences.push({ list: [part], tail: null });
    }
    flush();
    return result;
}

export function formatPayloadList(list: PayloadList | null, ctx: ClauseCtx): string {
    if (!list) return '';
    const you = ctx.subject.you;
    const selfYou = ctx.targetSelf && you;
    const subjectLower = you ? 'you' : ctx.subject.en.toLowerCase();
    const targetSubject = ctx.targetSelf ? subjectLower : (ctx.multiSave ? 'each target' : 'the target');
    const targetSubjectCap = ctx.targetSelf ? ctx.subject.en : (ctx.multiSave ? 'Each target' : 'The target');

    let damageStr = '';
    const predicates: string[] = [];
    const others: string[] = [];
    const actionStrs: string[] = [];
    const lateStrs: string[] = [];
    const verbs = (s: string, from: string[], to: string[]) => from.reduce((acc, f, i) => acc.replace(new RegExp(`^${f}\\b`, 'i'), to[i]), s);

    // The predicates of one clause that all carry the same duration share it ("... and can't benefit from the Invisible condition until ...").
    const predicateKinds = list.filter(q => PREDICATE_KINDS.has(q.kind));
    const sharedDuration = predicateKinds.length >= 2 && predicateKinds[0].duration
        && !(predicateKinds[0].duration.kind === 'while' && predicateKinds[0].duration.state === 'active')
        && predicateKinds.every(q => JSON.stringify(q.duration) === JSON.stringify(predicateKinds[0].duration))
        && list.every(q => PREDICATE_KINDS.has(q.kind) || !q.duration)
        ? predicateKinds[0].duration : null;

    for (const [i, item] of list.entries()) {
        const p = {
            ...item,
            ...(sharedDuration && PREDICATE_KINDS.has(item.kind) ? { duration: null } : {}),
            ...(sharedEnd(item, list[i + 1]) ? { end: null } : {}),
        } as Payload;
        const f = formatPayload(p, ctx);
        if (p.kind === 'literal') { others.push(f); continue; }
        if (p.kind === 'damage' && p.extra && !p.timing && !ctx.targetSelf && list.some(q => PREDICATE_KINDS.has(q.kind))) {
            predicates.push(`takes ${f}`);
        } else if (p.kind === 'damage' && (p.timing || p.extra)) {
            if (f) others.push(f);
        } else if (p.kind === 'sense') {
            if (f) others.push(f);
        } else if (p.kind === 'light') {
            if (f) predicates.push(selfYou ? f.replace(/^sheds\b/, 'shed') : f);
        } else if (p.kind === 'damage') {
            if (f) damageStr = damageStr ? `${damageStr} plus ${f}` : f;
        } else if (p.kind === 'movement' && p.forced) {
            const dist = `${p.distance ?? '5'} feet`;
            const [a, b, c] = p.direction === 'push' ? ['pushed', 'up to', `${dist} away`]
                : p.direction === 'pull' ? ['pulled', 'up to', `${dist} closer`] : ['moved', 'up to', dist];
            predicates.push(`${selfYou ? 'are' : 'is'} ${a} ${b} ${c}`);
        } else if (p.kind === 'condition') {
            if (f) predicates.push(/^the /.test(f) ? `${selfYou ? 'have' : 'has'} ${f}` : `${selfYou ? 'are' : 'is'} ${f}`);
        } else if (p.kind === 'statModifier' && selfYou && /^has its (Speed|jump distance|reach) (halved|doubled|increased by|reduced by)\b/.test(f)) {
            // "your jump distance is doubled for the turn", "your Speed increases by 10 feet": an independent clause.
            lateStrs.push(f.replace(/^has its (.+?) (halved|doubled)\b/, 'your $1 is $2')
                .replace(/^has its (.+?) increased by\b/, 'your $1 increases by')
                .replace(/^has its (.+?) reduced by\b/, 'your $1 is reduced by'));
        } else if (p.kind === 'statModifier') {
            if (f) {
                if (/^(has|gains|base|have|gain)\b/i.test(f)) {
                    predicates.push(selfYou
                        ? verbs(f, ['has', 'gains'], ['have', 'gain']).replace(/^have its\b/, 'have your')
                        : verbs(f, ['have', 'gain'], ['has', 'gains']));
                } else predicates.push(`${selfYou ? 'have' : 'has'} ${f}`);
            }
        } else if (p.kind === 'rollModifier') {
            if (f) {
                if (/^(has|adds|subtracts|rerolls|treats|have|add|subtract|reroll|treat)\b/i.test(f)) {
                    predicates.push(selfYou
                        ? verbs(f, ['has', 'adds', 'subtracts', 'rerolls', 'treats'], ['have', 'add', 'subtract', 'reroll', 'treat'])
                        : verbs(f, ['have', 'add', 'subtract', 'reroll', 'treat', 'apply'], ['has', 'adds', 'subtracts', 'rerolls', 'treats', 'applies']));
                } else others.push(f);
            }
        } else if (p.kind === 'action' && p.spec) {
            if (f) others.push(f);
        } else if (p.kind === 'action') {
            if (f) actionStrs.push(f);
        } else if (p.kind === 'defense') {
            if (f) predicates.push(f.replace(/^gain\b/i, selfYou ? 'gain' : 'has'));
        } else if (p.kind === 'healing') {
            if (f) predicates.push(selfYou ? f : f.replace(/^(re)?gain\b/, '$&s'));
        } else if (p.kind === 'restriction') {
            if (f) predicates.push(f);
        } else if (p.kind === 'damageReduction') {
            if (f) {
                if (/^(damage taken|you )/i.test(f) || p.text || p.spec) others.push(f);
                else predicates.push(selfYou ? f : f.replace(/^reduce\b/i, 'reduces'));
            }
        } else if (p.kind === 'teleport') {
            if (f) {
                if (/^the target is\b/i.test(f)) predicates.push(f.replace(/^the target is\b/i, selfYou ? 'are' : 'is'));
                else if (selfYou && /^teleport\b/i.test(f) && list.some(q => PREDICATE_KINDS.has(q.kind))) predicates.push(f);
                else others.push(f);
            }
        } else if (f) others.push(f);
    }

    // "gains a +2 bonus to AC" and "gets an additional action" share their subject: one list of predicates.
    if (predicates.length > 0 && !sharedDuration) {
        while (others.length > 0) {
            const bare = others[0].replace(/^(the\s+)?target\s+/i, '');
            const ownSubject = bare === others[0] && !selfYou && !THIRD_PERSON_START.test(bare);
            if (ownSubject || !PREDICATE_CONTINUATION.test(bare) || bare.includes('\n')) break;
            predicates.push(bare);
            others.shift();
        }
    }

    const clauses: string[] = [];
    if (damageStr) clauses.push(damageStr);
    if (predicates.length > 0) {
        const joined = withDuration(listJoin(predicates, 'and'), sharedDuration);
        const baseSet = /^\s*base\s+/i.test(joined);
        if (baseSet) {
            const own = ctx.targetSelf ? (you ? 'your' : `${subjectLower}'s`) : (ctx.multiSave ? "each target's" : "the target's");
            const ownCap = ctx.targetSelf ? (you ? 'Your' : `${targetSubjectCap}'s`) : (ctx.multiSave ? "Each target's" : "The target's");
            clauses.push(`${damageStr ? own : ownCap} ${joined}`);
        } else {
            clauses.push(`${damageStr ? targetSubject : targetSubjectCap} ${joined}`);
        }
    }
    for (const part of others) {
        if (!part) continue;
        let cleaned = part;
        if (predicates.length > 0) {
            cleaned = cleaned.replace(/^(the\s+)?target\s+/i, '');
            if (!you) cleaned = conjugateToThirdPerson(cleaned);
        } else if (damageStr || clauses.length > 0) {
            if (/^(the\s+)?target\s+/i.test(cleaned)) cleaned = cleaned.replace(/^(the\s+)?target\s+/i, `${targetSubject} `);
            else if (!you && /^(teleport|move|gain|regain|take|make)\b/i.test(cleaned)) cleaned = conjugateToThirdPerson(cleaned);
        } else if (/^the\s+target\s+/i.test(cleaned)) {
            cleaned = cleaned.replace(/^the\s+target\s+/i, `${targetSubjectCap} `);
        }
        clauses.push(cleaned);
    }
    const youAct = (s: string) => (you && !ctx.targetSelf && clauses.length > 0 ? `you can ${s.replace(/^take an additional weapon attack/, 'make an additional weapon attack')}` : s);
    clauses.push(...actionStrs.map(youAct), ...lateStrs);

    return joinClauses(clauses, selfYou ? 'You' : null)
        .replace(/\bthe\s+target\s+(the\s+target|the\s+targets)\b/gi, 'the target')
        .replace(/\beach\s+target\s+(the\s+target|each\s+target)\b/gi, 'each target')
        .replace(/\bthe\s+the\s+target\b/gi, 'the target')
        .replace(/\ba\s+new\s+the\s+target\b/gi, 'a new target')
        .replace(/\breroll(s?) the saving throw,? and (?:has|have) Advantage on the saving throw\b/g, 'reroll$1 the saving throw with Advantage');
}

// --- Subject phrase and body classification (automatic / healing blocks) ------------------

function subjectNounPhrase(t: Target | null, range: string, defaultSubject: string): string {
    if (!t) return defaultSubject;
    if (t.text) return capitalize(t.text.text);
    const cleanRange = range.replace(/^(range|reach)\s*/i, '');
    const filter = t.filter ? filterText(t.filter, false) : 'creature';
    const plural = t.filter ? filterText(t.filter, true) : 'creatures';
    if (t.inherit === 'trigger') return 'The target';
    if (t.inherit === 'prev_step') return '';
    const lowerRange = cleanRange.toLowerCase();
    const several = (t.type === 'multiple' || t.type === 'multi') && !!t.count;
    if (t.type === 'self' || (lowerRange === 'self' && !several)) return defaultSubject;
    if (t.type === 'touch' || lowerRange === 'touch') {
        return defaultSubject === 'You' ? `One ${filter} you touch` : `One ${filter} ${defaultSubject.toLowerCase()} touches`;
    }
    const countRaw = t.count ?? '';
    const countNum = parseInt(countRaw, 10);
    if (t.type === 'multiple' || t.type === 'multi' || (!isNaN(countNum) && countNum > 1)) {
        const rangePart = cleanRange && !/^self$/i.test(cleanRange) ? ` within ${cleanRange}` : '';
        if (!countRaw || isNaN(countNum)) return `${capitalize(plural)} of your choice${rangePart}`;
        return countNum === 1 ? `One ${filter}${rangePart}` : `Up to ${countRaw} ${plural}${rangePart}`;
    }
    if (cleanRange && !/^self$/i.test(cleanRange)) return `One ${filter} within ${cleanRange}`;
    return `One ${filter}`;
}

function isPluralSubject(subject: string): boolean {
    const s = (subject || '').trim();
    if (/^(up to \d+|you and )/i.test(s)) return true;
    if (/^(creatures|targets|allies|enemies|undead|beasts|humanoids)\b/i.test(s)) return true;
    return /\bof your choice\b/i.test(s) && !/^one\b/i.test(s);
}

const PLURAL_VERBS: Record<string, string> = { has: 'have', is: 'are', its: 'their', can: 'can' };
/** "adds 1d8 to its next roll and has ..." for a plural subject: "add 1d8 to their next roll and have ...". */
const pluralizePredicates = (body: string): string => body
    .replace(/^([a-z]+)\b/i, (_, v: string) => PLURAL_VERBS[v] ?? v.replace(/s$/, ''))
    .replace(/((?:,| and|, and) )(has|is|gains|adds|subtracts|takes|rerolls|treats|knows)\b/g, (_, sep: string, v: string) => `${sep}${PLURAL_VERBS[v] ?? v.replace(/s$/, '')}`)
    .replace(/\bits\b/g, 'their');

function isDamageBody(str: string): boolean {
    if (!str) return false;
    const s = str.trim().toLowerCase();
    return /^(an extra\s+)?(\$\([^)]+\)\s*d[\w$()\[\].+_-]+|\d+d[\w$()\[\]._+\-\s]+?|\$\([^)]+\)|\d+)\s+([a-z/,\s]+)?damage\b/i.test(s) || /^[a-z/]+\s+damage\b/i.test(s);
}

const SUBJECT_STARTS = [
    'you ', "you'", 'your ', 'the target', 'target ', "target's ", 'the attacker', 'the spirit', 'the steed',
    'the defender', 'the beast', 'the vestige', 'the familiar', 'the companion', 'the skeleton', 'the zombie',
    'the creature', 'allies ', 'targets ', 'drinker ', 'gains ', 'its ', 'attack rolls ',
];
const NARRATIVE_STARTS = [
    'when ', 'while ', 'if ', 'once ', 'at the', 'on each', 'on a ', 'a flickering', 'a creature', 'any creature',
    'any attack', 'creates an area', 'fire jumps', 'for the duration', 'against an effect', 'also command',
    'command your', '60-foot sphere', 'until ', 'whenever ', 'attack rolls ',
];
const INFINITIVE_STARTS = [
    'gain ', 'add ', 'take ', 'reduce ', 'increase ', 'move ', 'roll ', 'reroll ', 'get ', 'learn ', 'cast ',
    'teleport ', 'create ', 'detect ', 'end ', 'ends ', 'double ', 'halve ', 'change ', 'choose ', 'give ',
    'grant ', 'make ', 'cause ', 'drop ', 'either ', 'deal ', 'regain ', 'swap ', 'spend ', 'use ', 'ignore ',
    'suppress ', 'activate ', 'prevent ',
];

function classifyBody(body: string, fromPayloads: boolean): 'STRUCTURED' | 'INFINITIVE' | 'HAS_SUBJECT' | 'NARRATIVE' {
    if (!body) return 'STRUCTURED';
    const lower = body.trim().toLowerCase();
    if (SUBJECT_STARTS.some(s => lower.startsWith(s))) return 'HAS_SUBJECT';
    if (NARRATIVE_STARTS.some(s => lower.startsWith(s))) return 'NARRATIVE';
    if (INFINITIVE_STARTS.some(s => lower.startsWith(s))) return 'INFINITIVE';
    return fromPayloads ? 'STRUCTURED' : 'NARRATIVE';
}

// --- Blocks -------------------------------------------------------------------------------

function outcomeText(o: Outcome | null, ctx: ClauseCtx, label: string): string {
    if (!o) return '';
    if (o.kind === 'list') {
        const f = formatPayloadList(o.list, ctx);
        return f ? ` _${label}:_ ${capitalize(f)}.` : '';
    }
    const parts: string[] = [];
    if (o.halfDamage) parts.push('half damage');
    if (o.payloads) {
        const s = formatPayloadList(o.payloads, ctx);
        if (s) parts.push(s);
    }
    if (o.text) parts.push(o.text.text);
    return parts.length > 0 ? ` _${label}:_ ${capitalize(parts.join(', '))}.` : '';
}

/** The reach or range of an attack roll: "reach 5 feet", "range 120 feet (thrown, range 20/60 feet)", "Touch". */
export function attackReach(b: Block): string {
    const a = b.attack!;
    const formattedRange = formatDistance(b.range);
    let rangeOutput = /^reach touch$/i.test(formattedRange) ? 'Touch'
        : formattedRange.startsWith('reach') || formattedRange.startsWith('range') ? formattedRange : `range ${formattedRange}`;
    if (a.longRange) rangeOutput = rangeOutput.replace(/(\d+) feet/, `$1/${a.longRange} feet`);
    if (a.thrown) rangeOutput = `${rangeOutput} (thrown, range ${a.thrown.normal}/${a.thrown.long} feet)`;
    return rangeOutput;
}

/** A dice expression as the text shows it (`1d12+5`, with its minimum suffix). */
export const diceLabel = (d: Parameters<typeof diceText>[0]): string => dice(d);

/** How long an activity lasts, without its label: "1 hour" (concentration, "up to" dropped), "10 minutes". */
export const durationSpan = (d: Duration): string => (d.kind === 'concentration' ? d.text : capitalize(d.text));

function renderAttack(b: Block): string {
    const a = b.attack!;
    const rawClassif = a.classification;
    const classif = (rawClassif === 'melee_or_ranged' || rawClassif === 'melee or ranged') ? 'Melee or Ranged'
        : (rawClassif === 'finesse' ? 'Melee' : capitalize(rawClassif)); // a finesse attack is a Melee Attack Roll
    const formattedRange = formatDistance(b.range);
    const targetDesc = formatTargetText(b.target, formattedRange, true, b.subject);
    const rangeOutput = attackReach(b);
    const hit = a.hit ? formatPayloadList(a.hit, b.ctx) : '';
    const hitOrMiss = a.hitOrMiss ? formatPayloadList(a.hitOrMiss, b.ctx) : '';
    const crit = a.crit ? formatPayloadList(a.crit, b.ctx) : '';
    const text = blockText(b);
    return `_${classif} Attack Roll:_ ${a.bonus}, ${rangeOutput.replace(/\.+$/, '')}${targetDesc}.`
        + `${hit ? ` _Hit:_ ${hit}.` : ''}${hitOrMiss ? ` _Hit or Miss:_ ${capitalize(hitOrMiss)}.` : ''}`
        + `${outcomeText(a.miss, b.ctx, 'Miss')}${crit ? ` _Critical Hit:_ ${capitalize(crit)}.` : ''}${text ? ` ${trailingSentence(text)}` : ''}`;
}

function renderSave(b: Block): string {
    const s = b.save!;
    const ability = ABILITY_NAMES[s.ability] || capitalize(s.ability);
    const targetDesc = formatTargetText(b.target, formatDistance(b.range), false, b.subject);
    const always = s.failureOrSuccess ? formatPayloadList(s.failureOrSuccess, b.ctx) : '';
    const fail = s.failure ? formatPayloadList(s.failure, b.ctx) : '';
    const text = blockText(b);
    return `_${ability} Saving Throw:_ DC ${s.dc}${targetDesc}.${always ? ` _Failure or Success:_ ${capitalize(always)}.` : ''}`
        + `${fail ? ` _Failure:_ ${capitalize(fail)}.` : ''}${outcomeText(s.success, b.ctx, 'Success')}${text ? ` ${trailingSentence(text)}` : ''}`.replace(/\.\./g, '.');
}

function renderHealing(b: Block): string {
    const h = b.healing!;
    const defaultSubject = b.subject.en;
    const subject = subjectNounPhrase(b.target, b.range, defaultSubject);
    const label = h.temp ? 'Temporary Hit Points' : 'Hit Points';
    const isSelf = subject === 'You';
    const base = h.temp ? 'gain' : 'regain';
    const verb = isSelf || isPluralSubject(subject) ? base : `${base}s`;
    const d = dice(h.dice);
    let heal = d ? `${d} ${label}` : label;
    if (h.pool) heal += ', divided among the targets';
    if (h.perCharge) heal += ` per charge expended${h.maxCharges ? ` (up to ${h.maxCharges})` : ''}`;
    const texts = h.payloads.map(p => {
        const t = formatPayload(p, b.ctx);
        if (p.kind !== 'conditionCleanse') return t;
        return `${defaultSubject !== 'You' ? `${defaultSubject.toLowerCase()} can` : 'you can'} ${t}`;
    }).filter(Boolean);
    const text = blockText(b);
    let main = `${subject} ${verb} ${heal}${texts.length > 0 ? `, and ${texts.join(', and ')}` : ''}.`;
    if (text) main += ` ${capitalize(text.replace(/\.$/, ''))}.`;
    return main;
}

function renderAutomatic(b: Block): string {
    const text = blockText(b);
    const t = b.target;
    const fromPayloads = !!b.automatic!.payloads && !text;
    const payloadText = b.automatic!.payloads ? formatPayloadList(b.automatic!.payloads, b.ctx) : '';
    const rawBody = payloadText && text ? `${payloadText}. ${capitalize(text)}` : (payloadText || text);
    const classification = classifyBody(rawBody, fromPayloads);
    const defaultSubject = b.subject.en;
    const subject = subjectNounPhrase(t, b.range, defaultSubject);
    const isPlural = isPluralSubject(subject);
    const isSelf = subject === 'You';
    let body = rawBody;
    const only = b.automatic!.payloads?.length === 1 && !text ? b.automatic!.payloads[0] : null;

    if (only?.kind === 'rollModifier' && only.yoursAgainstTarget) {
        body = `You have Advantage on attack rolls against ${lowerFirst(subject)}${endPhrase(only.end, END_TURN_PHRASES)}`;
    } else if (t?.aoe) {
        const shape = capitalize(t.aoe.shape);
        const sizePhrase = sizePhraseOf(shape, t.aoe.size);
        const rangePart = b.range && !/^self$/i.test(b.range) ? ` centered on a point within ${b.range}` : '';
        const lower = rawBody.toLowerCase().trim();
        body = ['sheds ', 'fills ', 'emanates ', 'spreads '].some(v => lower.startsWith(v))
            ? `A ${sizePhrase}${rangePart} ${lowerFirst(rawBody)}`
            : `Within a ${sizePhrase}${rangePart}, ${lowerFirst(rawBody)}`;
    } else if (t?.inherit === 'trigger') {
        const lower = rawBody.toLowerCase();
        if (lower.startsWith('the target') || lower.startsWith('the attacker') || lower.startsWith('the next')
            || classification === 'HAS_SUBJECT' || classification === 'NARRATIVE') {
            body = rawBody;
        } else if (isDamageBody(rawBody)) {
            body = `The target takes ${lowerFirst(rawBody)}`;
        } else if (lower.startsWith('base ')) {
            body = `The target's ${lowerFirst(rawBody)}`;
        } else {
            const third = conjugateToThirdPerson(rawBody);
            if (/^target's\s+/i.test(third)) body = `The target's ${third.replace(/^target's\s+/i, '').trim()}`;
            else body = `The target ${lowerFirst(third.replace(/^target\s+/i, ''))}`;
        }
    } else if (t?.inherit === 'prev_step') {
        body = isDamageBody(rawBody) ? `The target takes ${lowerFirst(rawBody)}` : rawBody;
    } else if (classification === 'STRUCTURED') {
        const lowerBody = lowerFirst(rawBody);
        if (lowerBody.toLowerCase().startsWith('base ')) {
            const possessive = isSelf ? 'Your' : ((subject.endsWith("'s") || subject.endsWith("'")) ? subject : `${subject}'s`);
            body = `${possessive} ${lowerBody}`;
        } else if (isDamageBody(rawBody)) {
            body = `${subject} ${isSelf ? 'deal' : (isPlural ? 'take' : 'takes')} ${lowerBody}`;
        } else {
            body = new RegExp(`^${subject}\\b`, 'i').test(rawBody.trim()) ? rawBody : `${subject} ${lowerBody}`;
        }
    } else if (classification === 'INFINITIVE') {
        const lowerBody = lowerFirst(rawBody);
        body = `${subject} ${isSelf || isPlural ? lowerBody : conjugateToThirdPerson(lowerBody)}`;
    } else if (classification === 'HAS_SUBJECT') {
        let resolved = rawBody;
        if (!isSelf && subject && /^(the\s+)?target('s)?\b/i.test(rawBody)) {
            const possessive = /^(the\s+)?target's\b/i.test(rawBody);
            const rep = possessive ? ((subject.endsWith("'s") || subject.endsWith("'")) ? subject : `${subject}'s`) : subject;
            resolved = isPlural && !possessive
                ? `${rep} ${pluralizePredicates(rawBody.replace(/^(the\s+)?target\s+/i, ''))}`
                : rawBody.replace(/^(the\s+)?target('s)?\b/i, rep);
        }
        body = resolved;
    }

    if (body) body = capitalize(body);
    let clean = body.trim();
    if (clean && !/[.!?]$/.test(clean)) clean = `${clean}.`;

    const range = b.explicitRange || b.inheritedRange;
    // The trigger of a reaction or rider often states the same distance: once is enough.
    const lowerClean = `${b.trigger ? `${formatTrigger(b.trigger)} ` : ''}${clean}`.toLowerCase();
    const hasRange = range && (lowerClean.includes(`within ${range.toLowerCase()}`)
        || lowerClean.includes(`range: ${range.toLowerCase()}`)
        || (range.toLowerCase() === 'touch' && lowerClean.includes('you touch')));
    const rangeText = range && !/^self$/i.test(range) && !hasRange ? ` _Range:_ ${capitalize(range)}.` : '';
    return `${clean}${rangeText}`.trim();
}

function renderAura(b: Block): string {
    const a = b.aura!;
    const shape = capitalize(a.shape);
    const sizePhrase = sizePhraseOf(shape, a.size);
    const isLine = shape.toLowerCase() === 'line';
    let location = '';
    if (shape.toLowerCase() === 'emanation' || /^self$/i.test(a.range)) location = isLine ? 'originating from you' : 'centered on you';
    else if (a.range) location = `centered on a point within ${a.range}`;

    let auraText = blockText(b);
    if (auraText) {
        auraText = auraText
            .replace(/^a\s+(\d+-foot(-radius|-diameter)?\s+(cube|sphere|cylinder|emanation|wall|line)\s+of\s+)/i, '')
            .replace(/^a\s+(sphere|cube|cylinder|wall|line|emanation)\s+of\s+/i, '')
            .replace(/\s+(flit around you in a \d+-foot emanation|flit around you|fills the air|appears|shines down)$/i, '')
            .replace(/^(a|an)\s+/i, '')
            .trim();
    }
    let body = `A ${sizePhrase}${auraText ? ` of ${auraText}` : ''} appears ${location}`.trim();
    const extras: string[] = [];
    if (a.difficultTerrain) extras.push('creates Difficult Terrain');
    if (a.obscured) extras.push('is Heavily Obscured');
    if (extras.length > 0) body += ` and ${extras.join(' and ')}`;
    let move = '';
    if (a.move) {
        const noun = a.move.action === 'bonus_action' ? 'Bonus Action' : 'action';
        move = ` You can take ${article(noun)} ${noun} to move the area${a.move.distance ? ` up to ${a.move.distance} feet` : ''}.`;
    }
    return `${body}.${move}`.replace(/\.\./g, '.');
}

/** The label between a reaction's trigger and its effect; none when the effect opens with its own label ("_Dexterity Saving Throw:_"). */
const responseLabel = (body: string): string => (body.startsWith('_') ? '' : ' _Response:_');

export function renderBlock(b: Block): string {
    let main: string;
    if (b.attack) main = renderAttack(b);
    else if (b.save) main = renderSave(b);
    else if (b.healing) main = renderHealing(b);
    else if (b.automatic) main = renderAutomatic(b);
    else if (b.aura) main = renderAura(b);
    else main = blockText(b);

    const repeat = formatRepeat(b.repeat, b.pattern);
    const reliable = b.reliable ? ' (does not expend resource on failure)' : '';
    let result = main.trim();
    if (result && !/[.!?]$/.test(result)) result = `${result}${reliable}.`;
    else if (reliable) result = result.replace(/\.$/, `${reliable}.`);
    if (repeat) result = `${result}${repeat}`;

    const trigger = formatTrigger(b.trigger);
    if (!trigger) return result;
    const body = result.replace(/\.$/, '');
    if (b.reaction) return `_Trigger:_ ${capitalize(trigger)}.${responseLabel(body)} ${body}.`;
    const capTrig = capitalize(trigger.replace(/[.,:;]+$/, '').trim());
    const trimmed = result.trim();
    if (/^_[A-Z][a-z]+ Saving Throw:_/i.test(trimmed) || /^Choose one/i.test(trimmed) || /^[0-9]/.test(trimmed)) {
        return `_Condition:_ ${capTrig}. ${trimmed}`;
    }
    const lower = /^[A-Z][a-z]/.test(trimmed) && !/^(I|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/.test(trimmed)
        ? lowerFirst(trimmed) : trimmed;
    return `${capTrig}, ${lower}`;
}

// --- Activity -----------------------------------------------------------------------------

function upcastLabel(u: UpcastLabel): string {
    if (u.kind === 'custom') return u.label;
    const out = u.parts.map(p => {
        switch (p.kind) {
            case 'targetCount':
                return `${p.prefix}${p.filterJoined ? ` ${capitalize(p.filterJoined)}` : ''} ${p.add === 1 ? 'target' : 'targets'}`;
            case 'aoeSize': {
                const shape = capitalize(p.shape);
                const s = shape.toLowerCase();
                const suffix = s === 'line' || s === 'wall' ? 'length' : (s === 'cube' || s === 'square' ? 'size' : 'radius');
                return `${p.prefix} ft. ${shape} ${suffix}`;
            }
            case 'healing': return `${p.prefix}${p.sides} ${p.temp ? 'Temporary Hit Points' : p.sides ? 'healing' : 'Hit Points'}`;
            case 'damage': {
                const types = p.types.map(capitalize).filter(Boolean);
                const type = types.length === 0 ? '' : ` ${listJoin(types, 'or')}`;
                return `${p.prefix}${p.sides}${type} damage`;
            }
            default: return p.prefix;
        }
    });
    return out.length <= 1 ? (out[0] ?? '') : `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}`;
}

/** Options that all end with the same range state it once, before the list. */
function hoistRange(texts: string[]): { texts: string[]; range: string | null } {
    const ranges = texts.map(t => t.match(/ _Range:_ ([^._]+)\.$/)?.[1] ?? null);
    if (texts.length < 2 || ranges[0] === null || ranges.some(r => r !== ranges[0])) return { texts, range: null };
    return { texts: texts.map(t => t.replace(/ _Range:_ [^._]+\.$/, '')), range: ranges[0] };
}

export function renderMechanic(ir: MechanicIR): string {
    const dur = !ir.duration ? '' : ir.duration.kind === 'concentration'
        ? ` _Concentration:_ Up to ${ir.duration.text}.` : ` _Duration:_ ${capitalize(ir.duration.text)}.`;
    const extras = ir.extras.length === 0 ? ''
        : '\n\n' + ir.extras.map(e => `> ${`${e.name ? `_${e.name}:_ ` : ''}${e.body}`.trim()}`).join('\n\n');
    const ending = `${dur}${ir.ritual ? ' _Ritual_.' : ''}${ir.upcast ? ` _Upcast:_ ${upcastLabel(ir.upcast)}.` : ''}`;
    const head = `**${ir.name}.**`;
    const body = ir.body;

    if (body.kind === 'fallback') return `${head} ${body.text}${ending}${extras}`;
    if (body.kind === 'single') return `${head} ${renderBlock(body.block)}${ending}${extras}`;

    if (body.kind === 'choice') {
        const topTrigger = formatTrigger(body.trigger);
        let triggerPart = '';
        if (topTrigger) triggerPart = body.reaction ? ` _Trigger:_ ${topTrigger}. _Response:_` : ` _Condition:_ ${topTrigger}.`;
        const aura = body.blocks[0]?.pattern === 'aura';
        const auraPreamble = aura ? renderBlock(body.blocks[0]) : '';
        const choices = aura ? body.blocks.slice(1) : body.blocks;
        const preamble = body.text ? body.text.text.trim() : (body.prompt ? choicePrompt(body.prompt) : (aura ? '' : 'Choose one of the following:'));
        const { texts, range } = hoistRange(choices.map(renderBlock));
        const lines = choices.map((b, i) => `> ${b.name ? `**${b.name.raw}**: ` : ''}${texts[i]}`).join('\n\n');
        const suffix = `${range && !preamble.includes(range) ? ` _Range:_ ${range}.` : ''}${ending}`;
        // "Choose one of the following:" leads straight into the options, so the duration and upcast go before it.
        const promptLast = /:$/.test(preamble);
        const lead = aura ? `${auraPreamble}${promptLast ? suffix : ''}${preamble ? ` ${preamble}` : ''}` : preamble;
        const beforeTrigger = promptLast && !aura ? suffix : '';
        return `${head}${beforeTrigger}${triggerPart} ${lead}${promptLast ? '' : `${suffix}${extras}`}\n\n${lines}${promptLast ? extras : ''}`;
    }

    const parts = body.blocks.map(b => {
        const content = renderBlock(b);
        return content ? `${b.name && b.index > 0 ? `**${b.name.raw}.** ` : ''}${content}` : '';
    }).filter(Boolean);
    // A trigger on the succession itself leads the whole text ("_Trigger:_ ... _Response:_" for a reaction).
    const topTrigger = formatTrigger(body.trigger);
    const lead = !topTrigger ? '' : body.reaction ? ` _Trigger:_ ${topTrigger}.${responseLabel(parts[0] ?? '')}` : ` _Condition:_ ${topTrigger}.`;
    return `${head}${lead} ${parts.join(' ')}${ending}${extras}`;
}
