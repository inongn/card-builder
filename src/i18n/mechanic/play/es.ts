/** Spanish words for the play model. */
import type { ClauseCtx, Payload, RollSel } from '../ir';
import { termMap } from '../../terms';
import {
    blockText, diceLabel, durationSpan, filterText, formatPayloadList, formatTrigger, phrase, renderBlock, setPhrases, titleOf, upcastLabel,
} from '../render/es';
import { capitalize } from '../render/util';
import type { Segment } from './model';
import { effectShape, parseSpan } from './shared';
import type { PlayWords } from './words';

const ABILITIES = termMap('es', 'abilities');
const DAMAGE_TYPES = termMap('es', 'damageTypes');
const CONDITIONS = termMap('es', 'conditions');
const SENSES = termMap('es', 'senses');
const SHAPES = termMap('es', 'shapes');

const SHORT_ABILITIES: Record<string, string> = { str: 'FUE', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };
const RADIUS_SHAPES = new Set(['sphere', 'cylinder']);
const SPAN_UNITS: Record<string, [string, string]> = { minute: ['minuto', 'minutos'], hour: ['hora', 'horas'], round: ['asalto', 'asaltos'], day: ['día', 'días'] };

const AREA_EVENTS: Record<string, string> = {
    on_cast: 'al lanzarlo',
    enter_area: 'entra',
    start_turn: 'empieza su turno allí',
    end_turn: 'termina su turno allí',
    leave_area: 'sale',
    area_moves_into_space: 'el área se mueve a su espacio',
    move_into_space: 'el área se mueve a su espacio',
};

const ACTIONS: Record<string, string> = { action: 'Acción', bonus_action: 'Acción Adicional', reaction: 'Reacción', free_action: 'Acción gratuita' };
const DEFENSES: Record<string, string> = { resistance: 'Resistencia', immunity: 'Inmunidad', vulnerability: 'Vulnerabilidad' };
const ROLL_KINDS: Record<string, string> = { attack: 'ataques', save: 'salvaciones', check: 'pruebas', damage: 'daño', initiative: 'iniciativa', d20Test: 'pruebas d20' };
const STAT_FEET: Record<string, string> = { speed: 'Velocidad', flyspeed: 'Velocidad de Vuelo', swimspeed: 'Velocidad de Nado', climbspeed: 'Velocidad de Escalada', burrowspeed: 'Velocidad de Excavación' };

const abilityName = (a: string) => ABILITIES[a.toLowerCase()] ?? capitalize(a);
const typeName = (t: string) => DAMAGE_TYPES[t.toLowerCase()] ?? capitalize(t);
const feet = (n: string) => `${n} pies`;
const signed = (v: string) => (/^[+-]/.test(v) ? v.replace(/^-/, '−') : `+${v}`);

function joinWith(list: string[], conj: string): string {
    if (list.length <= 1) return list[0] ?? '';
    return `${list.slice(0, -1).join(', ')} ${conj} ${list[list.length - 1]}`;
}

/** "pruebas y salvaciones de Fuerza", "ataques", "iniciativa": the rolls a modifier applies to. */
function rollsPhrase(rolls: RollSel[]): string | null {
    if (rolls.length === 0 || rolls.some(r => r.skill.length > 0 || !ROLL_KINDS[r.kind])) return null;
    const abilities = JSON.stringify(rolls[0].ability);
    if (rolls.some(r => JSON.stringify(r.ability) !== abilities)) return null;
    const kinds = joinWith(rolls.map(r => ROLL_KINDS[r.kind]), 'y');
    const ab = rolls[0].ability.map(abilityName);
    return ab.length > 0 ? `${kinds} de ${joinWith(ab, 'o')}` : kinds;
}

function effect(p: Payload, ctx: ClauseCtx): Segment[] | null {
    const shape = effectShape(p, ctx);
    if (!shape) return null;
    const text = (t: string): Segment[] => [{ kind: 'text', text: t }];
    switch (shape.kind) {
        case 'conditions': return text(shape.conditions.map(c => CONDITIONS[c.toLowerCase()] ?? capitalize(c)).join(', '));
        case 'push': return text(`${shape.direction === 'pull' ? 'Atraído' : 'Empujado'} ${feet(shape.distance)}`);
        case 'teleport': return text(`Teletransporte de ${feet(shape.distance)}`);
        case 'ac': return text(shape.op === 'set'
            ? `CA ${shape.value}${shape.abilityMod ? ` + ${SHORT_ABILITIES[shape.abilityMod] ?? shape.abilityMod}` : ''}`
            : `CA ${shape.op === 'subtract' ? `−${shape.value}` : signed(shape.value)}`);
        case 'feetStat': {
            const name = STAT_FEET[shape.stat];
            if (shape.factor !== null) return text(`${name} ×${shape.factor === 0.5 ? '½' : shape.factor}`);
            if (shape.op === 'set') return text(`${name} ${feet(shape.value)}${shape.hover ? ' (levitar)' : ''}`);
            return text(`${name} ${shape.op === 'subtract' ? `−${shape.value}` : signed(shape.value)} pies`);
        }
        case 'sense': return text(`${SENSES[shape.sense] ?? capitalize(shape.sense)} ${feet(shape.range)}`);
        case 'defense': {
            const what = shape.damageTypes ? shape.damageTypes.map(typeName) : shape.conditions!.map(c => CONDITIONS[c.toLowerCase()] ?? capitalize(c));
            return [{ kind: 'label', text: `${DEFENSES[shape.defense]}:` }, { kind: 'text', text: what.join(', ') }];
        }
        case 'rollAdvantage': {
            const word = shape.advantage ? 'Ventaja' : 'Desventaja';
            if (shape.against) return text(`Los ataques contra ${shape.self ? 'ti' : 'el objetivo'} tienen ${word}`);
            const rolls = rollsPhrase(shape.rolls);
            return rolls ? text(`${word} en ${rolls}`) : null;
        }
        case 'rollBonus': {
            const rolls = rollsPhrase(shape.rolls);
            if (!rolls) return null;
            const v = shape.bonus ? signed(shape.dice) : `−${shape.dice.replace(/^[+-]/, '')}`;
            return text(`${v} ${shape.rolls.every(r => r.kind === 'damage') ? `al ${rolls}` : `a ${rolls}`}`);
        }
        case 'halve': return text('Reduce el daño a la mitad');
        case 'reduce': return [{ kind: 'text', text: 'Reduce el daño en' }, { kind: 'roll', formula: shape.dice.text, text: diceLabel(shape.dice), role: 'other' }];
        default: return null;
    }
}

export const PLAY_ES: PlayWords = {
    labels: {
        hit: 'Impacto:', hitOrMiss: 'Impacto o Fallo:', miss: 'Fallo:', crit: 'Crítico:', failure: 'Fallo:', success: 'Éxito:',
        failureOrSuccess: 'Fallo o Éxito:', trigger: 'Desencadenante:', repeat: 'Repetir:', move: 'Mover:', upcast: 'Mejora:',
    },
    dc: (ability, dc) => `${SHORT_ABILITIES[ability.toLowerCase()] ?? ability.toUpperCase()} CD ${dc}`,
    dice: d => diceLabel(d),
    damageTypes: types => joinWith(types.map(typeName), 'o'),
    heal: temp => (temp ? 'PG temp.' : 'PG'),
    onHit: classification => (classification === 'melee' ? 'Al impactar cuerpo a cuerpo' : classification === 'ranged' ? 'Al impactar a distancia' : 'Al impactar'),
    times: n => `×${n}`,
    distance: range => {
        const r = String(range || '').trim().toLowerCase().replace(/^(reach|range)\s+/, '');
        if (!r || r === 'self' || r === 'inherit' || r === 'personal') return '';
        if (r === 'touch' || r === 'toque') return 'Toque';
        return r.replace(/\b(feet|foot|ft\.?)(?=\s|$)/g, 'pies').replace(/\bmiles\b/g, 'millas').replace(/\bmile\b/g, 'milla');
    },
    thrown: (reach, normal, long) => `${reach || '5 pies'} o ${normal}/${long} pies`,
    area: (shape, size) => {
        const key = shape.toLowerCase();
        return `${capitalize(SHAPES[key] ?? key)} de ${size} pies${RADIUS_SHAPES.has(key) ? ' de radio' : ''}`;
    },
    within: (area, distance) => `${area} a ${distance}`,
    areaOnTarget: area => `${area} sobre el objetivo`,
    either: list => joinWith(list, 'o'),
    targets: (count, filter) => (count ? `Hasta ${count} ${filterText(filter, count !== '1')}` : `${capitalize(filterText(filter, true))} a tu elección`),
    targetKind: filter => (filter && filter.length > 0 ? capitalize(filterText(filter, false)) : ''),
    difficultTerrain: 'Terreno Difícil',
    heavilyObscured: 'Ocultación Total',
    action: a => ACTIONS[a] ?? capitalize(a.replace(/_/g, ' ')),
    moveArea: (action, distance) => `${ACTIONS[action] ?? action}${distance ? `, hasta ${distance} pies` : ''}`,
    halfDamage: 'Mitad de daño',
    reliable: 'No se gasta si falla',
    pool: 'Repartidos entre los objetivos',
    ritual: 'Ritual',
    duration: d => {
        const span = parseSpan(d.text);
        const short = span ? `${span.upTo ? 'hasta ' : ''}${span.amount} ${SPAN_UNITS[span.unit][span.amount === '1' ? 0 : 1]}` : durationSpan(d);
        return d.kind === 'concentration' ? `Concentración, ${short}` : capitalize(short);
    },
    areaEvent: e => AREA_EVENTS[e] ?? null,
    areaEvents: phrases => capitalize(joinWith(phrases, 'o')),
    effect,
    title: titleOf,
    text: t => t.tr ?? t.text,
    prose: {
        begin: setPhrases,
        block: renderBlock,
        blockText,
        payloads: formatPayloadList,
        trigger: formatTrigger,
        upcast: upcastLabel,
        extra: phrase,
    },
};
