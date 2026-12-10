/**
 * Builds the play model from the mechanic IR. The first row carries, for as many actions as possible, how the action
 * lands (to-hit, save DC or "On hit"), its damage with type and a count; everything else goes on short lines below in a
 * fixed order: reach and duration, trigger, outcomes, later steps, repeat, upcast. Choices lead with their damaging
 * option and list the others as sub-rows.
 */
import type { Block, ClauseCtx, MechanicIR, Outcome, Payload, PayloadList, Trigger } from '../ir';
import { capitalize, trailingSentence } from '../render/util';
import type { Line, PlayAction, PlayOption, Segment } from './model';
import { areaEvents } from './shared';
import type { LabelKey, PlayWords } from './words';

/**
 * What one block contributes: first-row segments, its range, the rest of its reach, and lines.
 *
 * The range rule: a plain distance ("60 feet", "Touch", a thrown weapon's "5 feet or 20/60 feet") always goes on the
 * first row. Everything that describes a shape or a group goes on the line below with the duration: areas ("20-foot
 * Square within 90 feet"), target groups ("Up to 3 creatures within 30 feet"), target kinds ("Beast"), free-text targets.
 */
interface View {
    head: Segment[];
    range: string;
    reach: string[];
    lines: Line[];
}

const text = (t: string): Segment => ({ kind: 'text', text: t });
const SEP = text('·');
const prose = (markdown: string): Segment => ({ kind: 'prose', markdown });
const sentence = (s: string): Segment => prose(/:$/.test(s.trim()) ? s.trim() : trailingSentence(s));

const isSameType = (t: string) => /^same( type)?$/i.test(t);
const hasDamage = (v: View) => v.head.some(s => s.kind === 'roll' && s.role === 'damage');
const hasHeal = (v: View) => v.head.some(s => s.kind === 'roll' && s.role === 'heal');
const hasRoll = (v: View) => v.head.some(s => s.kind === 'roll' || s.kind === 'dc');

class Builder {
    /** The activity places an area (an aura block): its events read as short phrases ("enters"). */
    area = false;

    constructor(private readonly w: PlayWords) {}

    private label(key: LabelKey): Segment {
        return { kind: 'label', text: this.w.labels[key] };
    }

    /** Damage payloads with dice become chips (formula then type); the rest is returned for the lines below. */
    private splitDamage(list: PayloadList | null): { segs: Segment[]; rest: Payload[] } {
        const segs: Segment[] = [];
        const rest: Payload[] = [];
        for (const p of list ?? []) {
            if (p.kind === 'damage' && p.dice && !p.timing && !p.duration && !p.types.some(isSameType)) {
                if (segs.length > 0) segs.push(text('+'));
                segs.push({ kind: 'roll', formula: p.dice.text, text: this.w.dice(p.dice), role: 'damage' });
                const types = p.types.filter(t => t && t.toLowerCase() !== 'damage');
                if (types.length > 0) segs.push(text(this.w.damageTypes(types)));
            } else {
                rest.push(p);
            }
        }
        return { segs, rest };
    }

    /** A payload list on one line: short forms joined by commas, or the renderer's prose when any has no short form. */
    private effects(list: Payload[], ctx: ClauseCtx): Segment[] {
        if (list.length === 0) return [];
        const shorts = list.map(p => this.w.effect(p, ctx));
        if (shorts.some(s => s === null)) {
            const md = this.w.prose.payloads(list, ctx);
            return md ? [sentence(capitalize(md))] : [];
        }
        const out: Segment[] = [];
        for (const segs of shorts as Segment[][]) {
            const last = out[out.length - 1];
            if (last && last.kind === 'text') out[out.length - 1] = { kind: 'text', text: `${last.text},` };
            else if (last) out.push(text(','));
            out.push(...segs);
        }
        return out;
    }

    /** A buff's payloads, one line each; consecutive payloads with no short form share one prose line. */
    private effectLines(list: Payload[], ctx: ClauseCtx): Line[] {
        const lines: Line[] = [];
        let pending: Payload[] = [];
        const flush = () => {
            if (pending.length === 0) return;
            const md = this.w.prose.payloads(pending, ctx);
            if (md) lines.push([sentence(capitalize(md))]);
            pending = [];
        };
        for (const p of list) {
            const short = this.w.effect(p, ctx);
            if (short) {
                flush();
                lines.push(short);
            } else {
                pending.push(p);
            }
        }
        flush();
        return lines;
    }

    private outcome(o: Outcome | null, ctx: ClauseCtx): Segment[] {
        if (!o) return [];
        if (o.kind === 'list') return this.effects(o.list, ctx);
        const out: Segment[] = [];
        if (o.halfDamage) out.push(text(this.w.halfDamage));
        const more = this.effects(o.payloads ?? [], ctx);
        if (more.length > 0) {
            if (out.length > 0) out[0] = text(`${this.w.halfDamage},`);
            out.push(...more);
        }
        if (o.text) {
            const t = this.w.text(o.text).trim();
            if (t) out.push(out.length > 0 ? prose(trailingSentence(t)) : sentence(capitalize(t)));
        }
        return out;
    }

    /** "On hit": a trigger that is only hitting with an attack. */
    private onHit(t: Trigger | null): Segment | null {
        if (!t || t.kind !== 'events' || t.events.length !== 1 || t.events[0] !== 'hit_with_attack') return null;
        if (t.whileState || t.frequency || t.spellFilter || t.saveFilter || t.checkFilter || t.damageFilter || t.actionFilter || t.subject || t.range || t.weaponFilter) return null;
        const c = t.attackFilter?.classification ?? null;
        return { kind: 'tag', text: this.w.onHit(c === 'finesse' ? 'melee' : c) };
    }

    triggerLine(t: Trigger | null, reaction: boolean, inArea: boolean): Line | null {
        if (!t) return null;
        const area = inArea && t.kind === 'events' && !t.whileState && !t.frequency && !t.subject && !t.range ? areaEvents(t.events) : null;
        if (area) {
            const phrases = area.map(e => this.w.areaEvent(e));
            if (phrases.every(p => p !== null)) return [text(this.w.areaEvents(phrases as string[]))];
        }
        const s = this.w.prose.trigger(t).trim();
        if (!s) return null;
        return reaction ? [this.label('trigger'), prose(capitalize(s))] : [prose(capitalize(s))];
    }

    /** The block's range (a plain distance, for the first row) and the rest of its reach (areas, groups, kinds). */
    private reach(b: Block, counted: boolean): { range: string; rest: string[] } {
        const w = this.w;
        const t = b.target;
        const dist = w.distance(b.range);
        if (t?.text) return { range: '', rest: [capitalize(w.text(t.text))] };
        if (t?.aoe) {
            const area = w.area(t.aoe.shape, t.aoe.size);
            if (t.inherit === 'trigger' || t.inherit === 'prev_step') return { range: '', rest: [w.areaOnTarget(area)] };
            return { range: '', rest: [dist && t.aoe.shape.toLowerCase() !== 'emanation' ? w.within(area, dist) : area] };
        }
        if (t?.inherit) return { range: '', rest: [] };
        if (b.attack?.thrown) return { range: w.thrown(dist, b.attack.thrown.normal, b.attack.thrown.long), rest: [] };
        if (counted) return { range: dist, rest: [] };
        const count = t?.count ? parseInt(t.count, 10) : NaN;
        if (t && (t.type === 'multiple' || t.type === 'multi' || count > 1)) {
            const who = w.targets(Number.isNaN(count) ? null : String(count), t.filter);
            return { range: '', rest: [dist ? w.within(who, dist) : who] };
        }
        const kind = w.targetKind(t?.filter ?? null);
        return { range: dist, rest: kind ? [kind] : [] };
    }

    /** ×N when the block hits several targets with the same roll (rays, darts, beams). */
    private count(b: Block): Segment | null {
        const t = b.target;
        if (!t || t.aoe || t.text || t.inherit || !t.count) return null;
        const n = parseInt(t.count, 10);
        return n > 1 ? { kind: 'tag', text: this.w.times(String(n)) } : null;
    }

    view(b: Block): View {
        const w = this.w;
        const v: View = { head: [], range: '', reach: [], lines: [] };
        const tag = this.onHit(b.trigger);
        const ctx = b.ctx;
        let counted = false;
        if (b.attack) {
            const a = b.attack;
            if (tag) v.head.push(tag);
            v.head.push({ kind: 'roll', formula: a.bonus, text: a.bonus, role: 'attack' });
            const { segs, rest } = this.splitDamage(a.hit);
            v.head.push(...segs);
            const n = this.count(b);
            if (n) { v.head.push(n); counted = true; }
            if (rest.length > 0) v.lines.push([this.label('hit'), ...this.effects(rest, ctx)]);
            if (a.hitOrMiss) v.lines.push([this.label('hitOrMiss'), ...this.effects(a.hitOrMiss, ctx)]);
            const miss = this.outcome(a.miss, ctx);
            if (miss.length > 0) v.lines.push([this.label('miss'), ...miss]);
            if (a.crit) v.lines.push([this.label('crit'), ...this.effects(a.crit, ctx)]);
        } else if (b.save) {
            const s = b.save;
            const dc: Segment = { kind: 'dc', text: w.dc(s.ability, s.dc) };
            const always = this.splitDamage(s.failureOrSuccess);
            const fail = this.splitDamage(s.failure);
            const fromAlways = always.segs.length > 0;
            const damage = fromAlways ? always.segs : fail.segs;
            const failRest = fromAlways ? (s.failure ?? []) : fail.rest;
            const outcomes: Line[] = [];
            if (always.rest.length > 0) outcomes.push([this.label('failureOrSuccess'), ...this.effects(always.rest, ctx)]);
            if (failRest.length > 0) outcomes.push([this.label('failure'), ...this.effects(failRest, ctx)]);
            const success = this.outcome(s.success, ctx);
            if (success.length > 0) outcomes.push([this.label('success'), ...success]);
            if (tag && fromAlways) {
                // A smite: the damage lands on the hit; the save is the rider's.
                v.head.push(tag, ...damage);
                if (outcomes.length > 0) outcomes[0] = [dc, ...outcomes[0]];
                else outcomes.push([dc]);
            } else {
                if (tag) v.head.push(tag);
                v.head.push(dc, ...damage);
            }
            v.lines.push(...outcomes);
        } else if (b.healing) {
            const h = b.healing;
            if (tag) v.head.push(tag);
            if (h.dice) v.head.push({ kind: 'roll', formula: h.dice.text, text: w.dice(h.dice), role: 'heal' }, text(w.heal(h.temp)));
            if (h.pool) v.lines.push([text(w.pool)]);
            v.lines.push(...this.effectLines(h.payloads, ctx));
        } else if (b.automatic) {
            const { segs, rest } = this.splitDamage(b.automatic.payloads);
            if (tag) v.head.push(tag);
            v.head.push(...segs);
            if (segs.length > 0) {
                const n = this.count(b);
                if (n) { v.head.push(n); counted = true; }
            }
            v.lines.push(...this.effectLines(rest, ctx));
        } else if (b.aura) {
            const a = b.aura;
            const area = w.area(a.shape, a.size);
            const dist = w.distance(a.range);
            v.reach.push(dist && a.shape.toLowerCase() !== 'emanation' ? w.within(area, dist) : area);
            if (a.difficultTerrain) v.reach.push(w.difficultTerrain);
            if (a.obscured) v.reach.push(w.heavilyObscured);
            if (a.move) v.lines.push([this.label('move'), text(w.moveArea(a.move.action, a.move.distance))]);
            return v;
        } else {
            // Free text only: the renderer's sentence, trigger included.
            const md = w.prose.block(b).trim();
            if (md) v.lines.push([prose(md)]);
            return v;
        }

        const r = this.reach(b, counted);
        v.range = r.range;
        v.reach = r.rest;
        const t = w.prose.blockText(b);
        if (t) v.lines.push([sentence(capitalize(t))]);
        if (!tag) {
            const trig = this.triggerLine(b.trigger, b.reaction, this.area || !!b.target?.aoe);
            if (trig) v.lines.unshift(trig);
        }
        if (b.repeat) v.lines.push([this.label('repeat'), text(w.action(b.repeat))]);
        if (b.reliable) v.lines.push([text(w.reliable)]);
        return v;
    }
}

const reachLine = (parts: string[]): Line => parts.flatMap((p, i) => (i === 0 ? [text(p)] : [SEP, text(p)]));

/** One segment, so the dot wraps with the range rather than ending a row. */
const rangeSeg = (range: string): Segment => text(`· ${range}`);

/** A view's rows: the range on the first row; the rest of the reach, with `meta` (duration), on the line below. */
function rows(v: View, meta: string[] = []): { head: Segment[]; lines: Line[] } {
    const head = v.range ? [...v.head, rangeSeg(v.range)] : v.head;
    const below = [...v.reach, ...meta];
    return { head, lines: below.length > 0 ? [reachLine(below), ...v.lines] : v.lines };
}

const reachKey = (v: View) => JSON.stringify([v.range, ...v.reach]);

/** A later step on one line: its own chips and reach (unless it is the lead's), then its lines. */
function stepLines(v: View, lead: View): Line[] {
    const reach = reachKey(v) === reachKey(lead) ? [] : [v.range, ...v.reach].filter(Boolean);
    if (v.head.length === 0) return reach.length > 0 ? [reachLine(reach), ...v.lines] : v.lines;
    const first = reach.length > 0 ? [...v.head, SEP, ...reachLine(reach)] : v.head;
    // A rider without damage and one outcome reads on one line: "CON DC 16 Failure: Prone".
    if (v.lines.length === 1 && !hasDamage(v) && !v.lines[0].some(x => x.kind === 'prose')) return [[...first, ...v.lines[0]]];
    return [first, ...v.lines];
}

/** Choice options that differ only in their area (a breath weapon's cone or line) merge into one. */
function mergeKey(b: Block): string {
    return JSON.stringify({ ...b, name: null, index: 0, target: b.target ? { ...b.target, aoe: null } : null });
}

export function buildPlayAction(ir: MechanicIR, w: PlayWords): PlayAction {
    w.prose.begin(ir.phrases);
    const bld = new Builder(w);
    const body = ir.body;
    bld.area = body.kind !== 'fallback' && (body.kind === 'single' ? [body.block] : body.blocks).some(b => !!b.aura);
    let main: View = { head: [], range: '', reach: [], lines: [] };
    const steps: View[] = [];
    const options: PlayOption[] = [];
    const pre: Line[] = [];

    if (body.kind === 'fallback') {
        if (body.text.trim()) main.lines.push([prose(body.text.trim())]);
    } else if (body.kind === 'single') {
        main = bld.view(body.block);
    } else if (body.kind === 'succession') {
        const views = body.blocks.map(b => bld.view(b));
        let lead = views.findIndex(hasDamage);
        if (lead < 0) lead = views.findIndex(hasHeal);
        if (lead < 0) lead = views.findIndex(hasRoll);
        if (lead < 0) lead = 0;
        main = views[lead];
        // The area the roll happens in (Spirit Guardians, Moonbeam, Aura of Vitality) is the action's reach.
        const auraAt = body.blocks.findIndex(b => !!b.aura);
        const leadTarget = body.blocks[lead].target;
        let skip = -1;
        if (auraAt >= 0 && auraAt !== lead && !leadTarget?.aoe) {
            const aura = views[auraAt];
            const own = leadTarget?.text ? main.reach : [];
            main = { ...main, range: '', reach: [...aura.reach, ...own], lines: [...main.lines, ...aura.lines] };
            skip = auraAt;
        }
        views.forEach((v, i) => { if (i !== lead && i !== skip) steps.push(v); });
    } else {
        const aura = body.blocks[0]?.aura ? bld.view(body.blocks[0]) : null;
        const blocks = aura ? body.blocks.slice(1) : body.blocks;
        const groups: { blocks: Block[]; view: View }[] = [];
        for (const b of blocks) {
            const v = bld.view(b);
            const twin = b.target?.aoe ? groups.find(g => g.blocks[0].target?.aoe && mergeKey(g.blocks[0]) === mergeKey(b)) : undefined;
            if (twin && twin.view.reach.length === 1 && v.reach.length === 1) {
                twin.blocks.push(b);
                twin.view = { ...twin.view, reach: [w.either([twin.view.reach[0], v.reach[0]])] };
            } else {
                groups.push({ blocks: [b], view: v });
            }
        }
        let lead = groups.findIndex(g => hasDamage(g.view));
        if (lead < 0) lead = groups.findIndex(g => hasHeal(g.view));
        if (lead < 0 && groups.length === 1) lead = 0;
        if (lead >= 0) main = groups[lead].view;
        if (aura) {
            if (main.reach.length === 0 && !main.range) main = { ...main, reach: aura.reach, lines: [...main.lines, ...aura.lines] };
            else pre.push(...stepLines(aura, main));
        }
        const shared = reachKey(main);
        groups.forEach((g, i) => {
            if (i === lead) return;
            // An option at the lead's reach doesn't repeat it.
            const r = rows(reachKey(g.view) === shared ? { ...g.view, range: '', reach: [] } : g.view);
            const name = g.blocks.map(b => w.title(b)).filter(Boolean).join(' / ');
            // A short option without damage reads on one row: "Shove: DEX DC 10 Failure: Prone".
            if (r.lines.length === 1 && !hasDamage(g.view) && r.head.length > 0 && !r.lines[0].some(x => x.kind === 'prose')) options.push({ name, head: [...r.head, ...r.lines[0]], lines: [] });
            else options.push({ name, head: r.head, lines: r.lines });
        });
    }

    const meta: string[] = [];
    if (ir.duration) meta.push(w.duration(ir.duration));
    if (ir.ritual) meta.push(w.ritual);
    const { head, lines: mainLines } = rows(main, meta);

    const lines: Line[] = [];
    if (mainLines.length > 0 && (main.reach.length > 0 || meta.length > 0)) lines.push(mainLines.shift()!);
    if (body.kind === 'succession' || body.kind === 'choice') {
        const trig = bld.triggerLine(body.trigger, body.reaction, bld.area);
        if (trig) lines.push(trig);
        if (body.text) {
            const t = w.text(body.text).trim();
            if (t) lines.push([sentence(capitalize(t))]);
        }
    }
    lines.push(...pre, ...mainLines);
    for (const s of steps) lines.push(...stepLines(s, main));
    if (ir.upcast) {
        const u = w.prose.upcast(ir.upcast).trim();
        if (u) lines.push([{ kind: 'label', text: w.labels.upcast }, text(u)]);
    }
    for (const e of ir.extras) {
        const md = `${e.name ? `_${e.name}:_ ` : ''}${w.prose.extra(e.body)}`.trim();
        if (md) lines.push([prose(md)]);
    }
    return { head, lines, options };
}
