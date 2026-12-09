/** Language-neutral reading of the IR for the play model: which payloads have a short form, and their fields. */
import type { ClauseCtx, Dice, Payload, RollSel } from '../ir';

/** A payload that has a short form, with only the fields the words need. */
export type EffectShape =
    | { kind: 'conditions'; conditions: string[] }
    | { kind: 'push'; direction: string; distance: string }
    | { kind: 'teleport'; distance: string }
    | { kind: 'ac'; op: 'add' | 'subtract' | 'set'; value: string; abilityMod: string | null }
    | { kind: 'feetStat'; stat: string; op: 'add' | 'subtract' | 'set'; value: string; factor: number | null; hover: boolean }
    | { kind: 'sense'; sense: string; range: string }
    | { kind: 'defense'; defense: string; damageTypes: string[] | null; conditions: string[] | null }
    | { kind: 'rollAdvantage'; advantage: boolean; rolls: RollSel[]; against: boolean; self: boolean }
    | { kind: 'rollBonus'; bonus: boolean; dice: string; rolls: RollSel[] }
    | { kind: 'halve' }
    | { kind: 'reduce'; dice: Dice };

const FEET_STATS = new Set(['speed', 'flyspeed', 'swimspeed', 'climbspeed', 'burrowspeed']);
const SENSE_STATS = new Set(['darkvision', 'blindsight', 'truesight', 'tremorsense']);
const DEFENSES = new Set(['resistance', 'immunity', 'vulnerability']);
const isNumber = (v: string) => /^[+-]?\d+$/.test(String(v).trim());

/** The short form's fields of `p`, or null when it needs the renderer's prose (free text, an end, a duration...). */
export function effectShape(p: Payload, ctx: ClauseCtx): EffectShape | null {
    if (p.duration) return null;
    switch (p.kind) {
        case 'condition':
            if (p.end || p.location || p.text || p.conditions.length === 0) return null;
            return { kind: 'conditions', conditions: p.conditions };
        case 'movement':
            if (p.text || !p.forced || !p.distance || !['push', 'pull'].includes(p.direction)) return null;
            return { kind: 'push', direction: p.direction, distance: p.distance };
        case 'teleport':
            if (p.text || p.target || !isNumber(p.distance)) return null;
            return { kind: 'teleport', distance: p.distance };
        case 'statModifier': {
            if (p.text || p.end) return null;
            const stat = p.stat.toLowerCase();
            const op = p.operation === 'set' || p.operation === 'subtract' ? p.operation : (p.operation === 'add' || p.operation === null ? 'add' : null);
            if (!op && p.factor === null) return null;
            if (stat === 'ac' && op && isNumber(p.value)) return { kind: 'ac', op, value: String(p.value).replace(/^[+-]/, ''), abilityMod: op === 'set' ? p.abilityMod : null };
            if (SENSE_STATS.has(stat) && isNumber(p.value)) return { kind: 'sense', sense: stat, range: p.value };
            if (!FEET_STATS.has(stat)) return null;
            if (p.factor !== null) return { kind: 'feetStat', stat, op: 'add', value: '', factor: p.factor, hover: false };
            if (!op || !isNumber(p.value)) return null;
            // A speed other than walking is granted ("Fly Speed 40 ft"), not added to.
            const fixed = stat !== 'speed' ? 'set' : op;
            return { kind: 'feetStat', stat, op: fixed, value: String(p.value).replace(/^[+-]/, ''), factor: null, hover: p.hover };
        }
        case 'defense':
            if (p.text || p.end || p.all || p.except.length > 0 || !DEFENSES.has(p.defense)) return null;
            if (p.damageTypes && p.damageTypes.length > 0 && !(p.conditions && p.conditions.length > 0)) return { kind: 'defense', defense: p.defense, damageTypes: p.damageTypes, conditions: null };
            if (p.conditions && p.conditions.length > 0 && !(p.damageTypes && p.damageTypes.length > 0)) return { kind: 'defense', defense: p.defense, damageTypes: null, conditions: p.conditions };
            return null;
        case 'rollModifier': {
            const s = p.spec;
            if (p.text || !s || (s.scope && s.scope !== 'all') || s.attackTarget) return null;
            if (s.mode === 'advantage' || s.mode === 'disadvantage') {
                if (s.who === 'attackersAgainst') return { kind: 'rollAdvantage', advantage: s.mode === 'advantage', rolls: [], against: true, self: ctx.targetSelf && ctx.subject.you };
                if (s.who !== 'bearer') return null;
                return { kind: 'rollAdvantage', advantage: s.mode === 'advantage', rolls: s.rolls, against: false, self: true };
            }
            if ((s.mode === 'bonus' || s.mode === 'penalty') && s.who === 'bearer' && s.dice && s.dice.min === null) {
                return { kind: 'rollBonus', bonus: s.mode === 'bonus', dice: s.dice.text, rolls: s.rolls };
            }
            return null;
        }
        case 'damageReduction': {
            const s = p.spec;
            if (p.text || !s || s.cancelsCriticalHit || s.roundDown) return null;
            if (s.amount === 'half') return { kind: 'halve' };
            if (s.amount && s.source === 'triggering') return { kind: 'reduce', dice: s.amount };
            return null;
        }
        default:
            return null;
    }
}

/** "10 minutes" -> { amount: '10', unit: 'minute' }: a duration's span as the data states it, or null. */
export function parseSpan(text: string): { upTo: boolean; amount: string; unit: 'minute' | 'hour' | 'round' | 'day' } | null {
    const m = /^(up to\s+)?(\d+)\s+(minute|hour|round|day)s?$/i.exec(String(text).trim());
    return m ? { upTo: !!m[1], amount: m[2], unit: m[3].toLowerCase() as 'minute' } : null;
}

/** Area events in the order a turn meets them; the area moving onto a creature reads as the creature entering it. */
const AREA_EVENT_ORDER = ['on_cast', 'enter_area', 'area_moves_into_space', 'move_into_space', 'start_turn', 'end_turn', 'leave_area'];
const ENTERS = new Set(['enter_area', 'area_moves_into_space', 'move_into_space']);

/** The events of an area trigger, ordered and with "enters" once; null when any is not an area event. */
export function areaEvents(events: string[]): string[] | null {
    if (events.length === 0 || events.some(e => !AREA_EVENT_ORDER.includes(e))) return null;
    const out: string[] = [];
    for (const e of [...events].sort((a, b) => AREA_EVENT_ORDER.indexOf(a) - AREA_EVENT_ORDER.indexOf(b))) {
        const key = ENTERS.has(e) ? 'enter_area' : e;
        if (!out.includes(key)) out.push(key);
    }
    return out;
}
