/** English words for the play model. */
import type { ClauseCtx, Payload, RollSel } from '../ir';
import { termMap } from '../../terms';
import {
    blockText, diceLabel, durationSpan, filterText, formatPayloadList, formatTrigger, renderBlock, upcastLabel,
} from '../render/en';
import { capitalize } from '../render/util';
import type { Segment } from './model';
import { effectShape, parseSpan } from './shared';
import type { PlayWords } from './words';

const ABILITIES = termMap('en', 'abilities');
const DAMAGE_TYPES = termMap('en', 'damageTypes');
const CONDITIONS = termMap('en', 'conditions');
const SENSES = termMap('en', 'senses');

const SHORT_ABILITIES: Record<string, string> = { str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA' };
const RADIUS_SHAPES = new Set(['sphere', 'cylinder']);
const SPAN_UNITS: Record<string, string> = { minute: 'min', hour: 'hr', round: 'round', day: 'day' };

const AREA_EVENTS: Record<string, string> = {
    on_cast: 'on cast',
    enter_area: 'enters',
    start_turn: 'starts its turn there',
    end_turn: 'ends its turn there',
    leave_area: 'leaves',
    area_moves_into_space: 'the area moves into its space',
    move_into_space: 'the area moves into its space',
};

const ACTIONS: Record<string, string> = { action: 'Action', bonus_action: 'Bonus Action', reaction: 'Reaction', free_action: 'Free action' };
const DEFENSES: Record<string, string> = { resistance: 'Resistance', immunity: 'Immunity', vulnerability: 'Vulnerability' };
const ROLL_KINDS: Record<string, string> = { attack: 'attacks', save: 'saves', check: 'checks', damage: 'damage', initiative: 'Initiative', d20Test: 'D20 Tests' };
const STAT_FEET: Record<string, string> = { speed: 'Speed', flyspeed: 'Fly Speed', swimspeed: 'Swim Speed', climbspeed: 'Climb Speed', burrowspeed: 'Burrow Speed' };

const abilityName = (a: string) => ABILITIES[a.toLowerCase()] ?? capitalize(a);
const typeName = (t: string) => DAMAGE_TYPES[t.toLowerCase()] ?? capitalize(t);
const feet = (n: string) => `${n} ft`;
const signed = (v: string) => (/^[+-]/.test(v) ? v.replace(/^-/, '−') : `+${v}`);

function joinWith(list: string[], conj: string): string {
    if (list.length <= 1) return list[0] ?? '';
    if (list.length === 2) return `${list[0]} ${conj} ${list[1]}`;
    return `${list.slice(0, -1).join(', ')}, ${conj} ${list[list.length - 1]}`;
}

/** "Strength checks and saves", "attacks", "Initiative": the rolls a modifier applies to. */
function rollsPhrase(rolls: RollSel[]): string | null {
    if (rolls.length === 0 || rolls.some(r => r.skill.length > 0 || !ROLL_KINDS[r.kind])) return null;
    const abilities = JSON.stringify(rolls[0].ability);
    if (rolls.some(r => JSON.stringify(r.ability) !== abilities)) return null;
    const kinds = joinWith(rolls.map(r => ROLL_KINDS[r.kind]), 'and');
    const ab = rolls[0].ability.map(abilityName);
    return ab.length > 0 ? `${joinWith(ab, 'or')} ${kinds}` : capitalize(kinds);
}

function effect(p: Payload, ctx: ClauseCtx): Segment[] | null {
    const shape = effectShape(p, ctx);
    if (!shape) return null;
    const text = (t: string): Segment[] => [{ kind: 'text', text: t }];
    switch (shape.kind) {
        case 'conditions': return text(shape.conditions.map(c => CONDITIONS[c.toLowerCase()] ?? capitalize(c)).join(', '));
        case 'push': return text(`${shape.direction === 'pull' ? 'Pull' : 'Push'} ${feet(shape.distance)}`);
        case 'teleport': return text(`Teleport ${feet(shape.distance)}`);
        case 'ac': return text(shape.op === 'set'
            ? `AC ${shape.value}${shape.abilityMod ? ` + ${SHORT_ABILITIES[shape.abilityMod] ?? shape.abilityMod}` : ''}`
            : `AC ${shape.op === 'subtract' ? `−${shape.value}` : signed(shape.value)}`);
        case 'feetStat': {
            const name = STAT_FEET[shape.stat];
            if (shape.factor !== null) return text(`${name} ×${shape.factor === 0.5 ? '½' : shape.factor}`);
            if (shape.op === 'set') return text(`${name} ${feet(shape.value)}${shape.hover ? ' (hover)' : ''}`);
            return text(`${name} ${shape.op === 'subtract' ? `−${shape.value}` : signed(shape.value)} ft`);
        }
        case 'sense': return text(`${SENSES[shape.sense] ?? capitalize(shape.sense)} ${feet(shape.range)}`);
        case 'defense': {
            const what = shape.damageTypes ? shape.damageTypes.map(typeName) : shape.conditions!.map(c => CONDITIONS[c.toLowerCase()] ?? capitalize(c));
            return [{ kind: 'label', text: `${DEFENSES[shape.defense]}:` }, { kind: 'text', text: what.join(', ') }];
        }
        case 'rollAdvantage': {
            const word = shape.advantage ? 'Advantage' : 'Disadvantage';
            if (shape.against) return text(`Attacks against ${shape.self ? 'you' : 'the target'} have ${word}`);
            const rolls = rollsPhrase(shape.rolls);
            return rolls ? text(`${word} on ${rolls}`) : null;
        }
        case 'rollBonus': {
            const rolls = rollsPhrase(shape.rolls);
            if (!rolls) return null;
            const v = shape.bonus ? signed(shape.dice) : `−${shape.dice.replace(/^[+-]/, '')}`;
            return text(`${v} ${shape.rolls.every(r => r.kind === 'damage') ? rolls : `to ${rolls}`}`);
        }
        case 'halve': return text('Halve the damage');
        case 'reduce': return [{ kind: 'text', text: 'Reduce damage by' }, { kind: 'roll', formula: shape.dice.text, text: diceLabel(shape.dice), role: 'other' }];
        default: return null;
    }
}

export const PLAY_EN: PlayWords = {
    labels: {
        hit: 'Hit:', hitOrMiss: 'Hit or Miss:', miss: 'Miss:', crit: 'Critical Hit:', failure: 'Failure:', success: 'Success:',
        failureOrSuccess: 'Failure or Success:', trigger: 'Trigger:', repeat: 'Repeat:', move: 'Move:', upcast: 'Upcast:',
    },
    dc: (ability, dc) => `${SHORT_ABILITIES[ability.toLowerCase()] ?? ability.toUpperCase()} DC ${dc}`,
    dice: d => diceLabel(d),
    damageTypes: types => joinWith(types.map(typeName), 'or'),
    heal: temp => (temp ? 'Temp HP' : 'HP'),
    onHit: classification => (classification === 'melee' ? 'On melee hit' : classification === 'ranged' ? 'On ranged hit' : 'On hit'),
    times: n => `×${n}`,
    distance: range => {
        const r = String(range || '').trim().toLowerCase().replace(/^(reach|range)\s+/, '');
        if (!r || r === 'self' || r === 'inherit') return '';
        if (r === 'touch') return 'Touch';
        return r.replace(/\b(feet|foot|ft\.?)(?=\s|$)/g, 'ft');
    },
    thrown: (reach, normal, long) => `${reach || '5 ft'} or ${normal}/${long} ft`,
    area: (shape, size) => `${size}-ft${RADIUS_SHAPES.has(shape.toLowerCase()) ? '-radius' : ''} ${capitalize(shape.toLowerCase())}`,
    within: (area, distance) => `${area} within ${distance}`,
    areaOnTarget: area => `${area} on the target`,
    either: list => joinWith(list, 'or'),
    targets: (count, filter) => (count ? `Up to ${count} ${filterText(filter, count !== '1')}` : `${capitalize(filterText(filter, true))} of your choice`),
    targetKind: filter => (filter && filter.length > 0 ? capitalize(filterText(filter, false)) : ''),
    difficultTerrain: 'Difficult Terrain',
    heavilyObscured: 'Heavily Obscured',
    action: a => ACTIONS[a] ?? capitalize(a.replace(/_/g, ' ')),
    moveArea: (action, distance) => `${ACTIONS[action] ?? action}${distance ? `, up to ${distance} ft` : ''}`,
    halfDamage: 'Half damage',
    reliable: 'Not expended on a failure',
    pool: 'Divided among the targets',
    ritual: 'Ritual',
    duration: d => {
        const span = parseSpan(d.text);
        const short = span ? `${span.upTo ? 'up to ' : ''}${span.amount} ${SPAN_UNITS[span.unit]}${span.unit === 'round' || span.unit === 'day' ? (span.amount === '1' ? '' : 's') : ''}` : durationSpan(d);
        return d.kind === 'concentration' ? `Conc. ${short}` : capitalize(short);
    },
    areaEvent: e => AREA_EVENTS[e] ?? null,
    areaEvents: phrases => capitalize(joinWith(phrases, 'or')),
    effect,
    title: b => (b.name ? b.name.raw : ''),
    text: t => t.text,
    prose: {
        begin: () => {},
        block: renderBlock,
        blockText,
        payloads: formatPayloadList,
        trigger: formatTrigger,
        upcast: upcastLabel,
        extra: body => body,
    },
};
