/**
 * Mechanic describer: every interpretation decision about an activity's mechanic, made
 * once and without reference to a language. Orders and merges payloads, resolves
 * targets/triggers and returns plain data (`MechanicIR`) for the renderers in `./render`.
 *
 * It reads an activity already resolved by `resolveActivity` (engine/sheet): templates evaluated,
 * upcast applied, translated texts evaluated into `activity.mechanicTexts` by stable key. It evaluates
 * nothing itself. No React/DOM here. Pass `opts.translations` (the ES `data.json`) for the translated
 * labels and names; without it the IR is the authored (English) one.
 */
import { highestSlotLevel, pactSlotLevel, spellSlotLevel } from '../../engine/dnd5e';
import { formatBonus } from '../../engine/expr';
import { resolveUpcastPath, resourceIdOf } from '../../engine/sheet/upcast';
import type {
    Block, Body, ChoiceOption, ChoicePromptIR, ClauseCtx, Dice, Duration, DurationIR, EndRule, Extra, MechanicIR, Outcome, Payload,
    PayloadList, Subject, Target, Text, TitleRef, Translations, Trigger, UpcastLabel, UpcastPart, Weapon,
} from './ir';

/** Authored mechanic data is untyped JSON; this alias marks the boundary. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

export type ActivityInput = { [key: string]: unknown };
export type CharacterInput = { [key: string]: unknown };
export interface DescribeOptions {
    translations?: Translations | null;
    /** English `data.json` (id -> { name }): the English display names of spells and companions referenced by id. */
    names?: Translations | null;
}

/** Canonical order of payloads within a clause. */
export const PAYLOAD_ORDER: Record<string, number> = {
    damage: 1, damageReduction: 2, healing: 3, movement: 4, teleport: 5, condition: 6,
    conditionCleanse: 7, defense: 8, statModifier: 9, light: 9.9, rollModifier: 10, restriction: 10.5, text: 11, narrative: 11, cast: 11, sense: 11, action: 12,
};

/** Highest spell slot level of the character (0 without slots). */
export function computeMaxSlotLevel(characterData: Raw): number {
    return highestSlotLevel(characterData?.resources);
}

const asList = (v: Raw): Raw[] => (Array.isArray(v) ? v : [v]);
const SKIPPED_EXTRAS = ['Using a Higher-Level Spell Slot', 'Con un espacio de conjuro superior'];

// --- Describer ---------------------------------------------------------------------------

export function describeMechanic(
    activityIn: ActivityInput | null | undefined,
    characterIn?: CharacterInput | null,
    opts: DescribeOptions = {},
): MechanicIR | null {
    if (!activityIn) return null;
    const activity: Raw = activityIn;
    const characterData: Raw = characterIn;
    const translations = (opts.translations ?? null) as Raw;
    const translated = translations !== null;
    const mechTexts: Record<string, string> = activity.mechanicTexts || {};
    const mechLabels: Record<string, { text: string }> = translations?.$mechanic?.labels || {};
    const phrases: Record<string, string> | undefined = translations?.$mechanic?.phrases;

    const activityId = activity.id || '';
    const transEntry = translations?.[activityId] || (activity.name ? translations?.[activity.name] : null);
    // Already evaluated by `resolveActivity` (the localized texts the narrative payload and the fallback line stand for).
    const resolved = activity.evaluated || { summary: '', line: '', spellSave: '', spellAttack: '' };
    // A bare attribute the character does not have (Battle Master's superiority die seen from the debug list) stays
    // unresolved after evaluation; it prints as `[superiorityDie]` instead of the raw `$(attributes.superiorityDie)`.
    const unresolved = (s: string): string => s.replace(/\$\(\s*attributes\.(\w+)\s*\)/g, '[$1]');
    const ev = (val: unknown): string => (val === null || val === undefined ? '' : unresolved(String(val)));

    // Translation lookups: by the stable key of the field (`<topNodeId>/<activityId>:<json path>`), which the data
    // compiler stamps into each text-owning object as `$k` (see tools/data-compiler/mechanicKeys.ts).
    const keyOf = (o: Raw, field: string): string => (o && typeof o === 'object' && typeof o.$k === 'string' ? `${o.$k}.${field}` : '');
    const lookupText = (key: string): string | null => (translated && key && mechTexts[key] ? unresolved(mechTexts[key]) : null);
    const lookupLabel = (key: string): string | null => (translated && key ? (mechLabels[key]?.text || null) : null);
    const txt = (raw: unknown, key = ''): Text => {
        const s = raw === undefined || raw === null ? '' : String(raw);
        const tpl = lookupText(key);
        return { key, raw: s, text: ev(raw), tr: tpl };
    };
    /** The text in `owner[field]`, or null when absent. */
    const fld = (owner: Raw, field: string): Text | null => (owner?.[field] ? txt(owner[field], keyOf(owner, field)) : null);

    // --- Values ---
    const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v));

    const dice = (v: Raw, payloadMin?: Raw): Dice | null => {
        if (!v) return null;
        if (typeof v === 'number' || typeof v === 'string') {
            const t = String(ev(v));
            return t ? { text: t, min: null } : null;
        }
        if (typeof v !== 'object') return null;
        const cnt = v.count !== undefined ? ev(v.count) : '';
        const sds = v.sides !== undefined ? ev(v.sides) : '';
        const rawBns = (v.bonus !== undefined && v.bonus !== null) ? v.bonus : 0;
        const numBns = num(rawBns);
        const bns = !isNaN(numBns) ? (numBns !== 0 ? formatBonus(numBns) : '') : (v.bonus ? ev(v.bonus) : '');
        let min: string | number | null = null;
        const minPerDie = v.min !== undefined ? v.min : null;
        const minTotal = payloadMin !== undefined ? payloadMin : null;
        if (minPerDie !== null && minPerDie !== undefined && minPerDie !== '') {
            min = ((Number(cnt) || 1) * (Number(minPerDie) || 0)) + (numBns || 0);
        } else if (minTotal !== null && minTotal !== undefined && minTotal !== '') {
            min = minTotal;
        }
        let text = '';
        if (cnt && sds && String(cnt) !== '0' && String(sds) !== '0') text = `${cnt}d${sds}${bns}`;
        else if (cnt && String(cnt) !== '0') text = `${cnt}${bns}`;
        else if (bns) text = `${String(bns).replace(/^\+/, '')}`;
        else if (v.bonus !== undefined && v.bonus !== null && !isNaN(numBns) && (!cnt || cnt === '0') && (!sds || sds === '0')) text = '0'; // a flat 0 (1 + a negative modifier)
        return text ? { text, min } : null;
    };

    const subject: Subject = {
        you: !activity.subject || activity.subject === 'You',
        en: activity.subject || 'You',
        es: activity.subjectEs || 'Tú',
    };
    const reaction = (activity.time || '').toLowerCase().includes('reaction');
    const mech0 = activity.mechanic;
    const attackerTrigger = (() => {
        const e = mech0?.trigger?.event ?? mech0?.blocks?.[0]?.trigger?.event ?? '';
        return asList(e).some((x: Raw) => x === 'be_hit' || x === 'take_damage');
    })();

    const end = (e: Raw, saveDc: string): EndRule | null => {
        if (!e) return null;
        if (typeof e === 'string') {
            return { kind: 'code', code: e, evaluated: ev(e), dc: e === 'action_check' ? saveDc : '' };
        }
        return e.text ? { kind: 'text', text: txt(e.text, keyOf(e, 'text')) } : null;
    };

    const weaponsOf = (): Weapon[] => {
        const all: Raw[] = characterData?.activities || [];
        return all.filter(a => a.id !== 'offHandAttack' && a.tags?.includes('light')).map(a => {
            const entry = (a.id && translations?.[a.id]) || (a.name && translations?.[a.name])
                || (a.id && translations?.[a.id.toLowerCase()]);
            return {
                name: a.name || a.id,
                tr: translated ? (entry?.name || a.displayName || a.name || a.id) : null,
            };
        });
    };

    const title = (owner: Raw): TitleRef | null => {
        if (!owner?.name) return null;
        const key = keyOf(owner, 'name');
        return { raw: String(owner.name), tr: lookupLabel(key) || lookupText(key) };
    };
    const narrativeText = (): string => resolved.summary;

    // --- Payloads ---
    const duration = (d: Raw): DurationIR | null => {
        if (!d) return null;
        if (typeof d === 'string') return { kind: 'code', code: d };
        if (d.for) return { kind: 'for', amount: String(ev(d.for.amount)), unit: String(d.for.unit) };
        if (d.while) return { kind: 'while', state: String(d.while) };
        return null;
    };
    const describePayload = (p: Raw, saveDc: string): Payload => {
        const core = describePayloadCore(p, saveDc);
        const d = p && typeof p === 'object' ? duration(p.duration) : null;
        return d ? { ...core, duration: d } : core;
    };
    const names = (opts.names ?? null) as Raw;
    const humanize = (id: string) => id.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
    const spellOf = (id: string) => ({
        id, en: names?.[id]?.name ?? humanize(id),
        tr: translated ? (translations?.[id]?.name ?? null) : null,
    });
    /** `familiar` stays lower case (a common noun); `steelDefender` becomes "Steel Defender". */
    const actorName = (id: string): string => { const h = spellOf(id).en; return /\s/.test(h) ? h : h.toLowerCase(); };
    const describePayloadCore = (p: Raw, saveDc: string): Payload => {
        if (typeof p === 'string') return { kind: 'literal', text: ev(p) };
        const type = p.type || 'text';
        const e = () => end(p.end, saveDc);
        const strs = (v: Raw): string[] => asList(v).map(x => ev(x));
        switch (type) {
            case 'text': return { kind: 'text', text: txt(p.text, keyOf(p, 'text')) };
            case 'narrative': return { kind: 'narrative', source: 'summary', text: narrativeText() };
            case 'damage':
                return {
                    kind: 'damage', dice: dice(p.dice, p.min), text: fld(p, 'text'),
                    types: p.damageType ? strs(p.damageType) : [],
                    extra: !!p.extra,
                    timing: p.timing ? {
                        at: String(p.timing.at), of: p.timing.of ?? null, recurring: !!p.timing.recurring,
                        next: !!p.timing.next, oncePerTurn: !!p.timing.oncePerTurn,
                    } : null,
                };
            case 'healing': {
                const h = p.healing || p;
                return { kind: 'healing', dice: dice(h.dice), temp: h.type === 'tempHitPoints' };
            }
            case 'condition':
                return {
                    kind: 'condition', conditions: strs(p.condition), chooseOne: !!p.chooseOne, end: e(),
                    location: fld(p, 'location'), text: fld(p, 'text'),
                };
            case 'rollModifier': {
                const rolls = Array.isArray(p.targetRolls) ? p.targetRolls : (p.targetRolls ? [p.targetRolls] : []);
                const sf = p.saveFilter;
                return {
                    kind: 'rollModifier', text: fld(p, 'text'), modifier: p.modifierType || 'advantage',
                    rolls: rolls.map((r: Raw) => ({ raw: r, ev: ev(r) })), hasTargetRolls: !!p.targetRolls, end: e(),
                    saveAbilities: sf?.ability ? strs(sf.ability) : null, saveText: fld(sf, 'text'),
                    dice: dice(p.dice || p.formula),
                    yoursAgainstTarget: p.modifierType === 'advantage' && p.recipient === 'self' && p.against === 'target',
                    nextOnly: p.scope === 'next',
                    spec: p.mode ? {
                        mode: String(p.mode), dice: dice(p.dice ?? p.value),
                        rolls: asList(p.rolls ?? []).map((r: Raw) => ({
                            kind: String(r.kind), ability: r.ability ? strs(r.ability) : [], skill: r.skill ? strs(r.skill) : [],
                        })),
                        who: p.who ?? 'bearer', scope: p.scope ?? null, attackTarget: p.attackTarget ?? null,
                    } : null,
                };
            }
            case 'movement':
                return {
                    kind: 'movement', text: fld(p, 'text'), direction: p.direction || 'push',
                    distance: p.distance ? ev(p.distance) : null, forced: p.movementType === 'forced',
                    provokes: p.provokesOpportunityAttacks !== false,
                };
            case 'statModifier':
                return {
                    kind: 'statModifier', stat: (p.stat || 'speed').toLowerCase(), value: ev(p.value),
                    abilityMod: p.abilityModifier ? String(p.abilityModifier).toLowerCase() : null,
                    operation: p.operation ?? null, hover: !!p.hover, text: fld(p, 'text'), end: e(),
                    factor: p.operation === 'multiply' ? Number(p.value) : null, op: p.operation ?? null,
                };
            case 'defense':
                return {
                    kind: 'defense', defense: ev(p.defense || 'resistance').toLowerCase(),
                    damageTypes: p.damageTypes && p.damageTypes !== 'all' ? strs(p.damageTypes) : null,
                    conditions: p.conditions ? strs(p.conditions) : null, end: e(), text: fld(p, 'text'),
                    all: p.damageTypes === 'all', except: p.except ? strs(p.except) : [],
                };
            case 'light':
                return {
                    kind: 'light', bright: p.bright !== undefined ? String(ev(p.bright)) : null,
                    dim: p.dim !== undefined ? String(ev(p.dim)) : null,
                };
            case 'sense':
                return {
                    kind: 'sense', sense: String(p.kind), count: p.count !== undefined ? String(ev(p.count)) : null,
                    range: p.range !== undefined ? String(ev(p.range)) : null,
                };
            case 'damageReduction':
                return {
                    kind: 'damageReduction', text: fld(p, 'text'), dice: p.dice ? dice(p.dice) : null,
                    flat: !p.dice && p.flat ? ev(p.flat) : null,
                    damageTypes: p.damageTypes ? strs(p.damageTypes) : null, halve: !!p.halve,
                    spec: p.amount !== undefined || p.then ? {
                        amount: p.amount === undefined ? null : p.amount === 'half' ? 'half' : dice(p.amount),
                        source: p.source ?? 'taken', cancelsCriticalHit: !!p.cancelsCriticalHit, roundDown: p.rounding === 'down',
                        setHp: p.then?.setHp !== undefined ? String(ev(p.then.setHp)) : null,
                    } : null,
                };
            case 'restriction':
                return { kind: 'restriction', blocks: strs(p.blocks), text: fld(p, 'text') };
            case 'teleport':
                return {
                    kind: 'teleport', text: fld(p, 'text'), distance: String(ev(p.distance || '30')).trim(),
                    target: p.target ?? null,
                };
            case 'conditionCleanse':
                return {
                    kind: 'conditionCleanse', all: p.conditions === 'all',
                    conditions: p.conditions === 'all' ? [] : strs(p.conditions), count: p.count ? ev(p.count) : null,
                };
            case 'action': {
                const f = p.attackFilter;
                const light = p.actionType === 'attack' && !!f && f.classification === 'light';
                const structured = !!(p.action || p.options || p.all || p.attackName);
                return {
                    kind: 'action', text: fld(p, 'text'), actionType: p.actionType ?? null, light,
                    noAbilityMod: f?.abilityModifier === false, weapons: light ? weaponsOf() : [],
                    spec: structured ? {
                        action: p.action ?? null, options: p.options ?? null, all: p.all ?? null,
                        count: p.count !== undefined ? String(ev(p.count)) : null,
                        actor: p.actor && p.actor !== 'you' ? { ...spellOf(String(p.actor)), en: actorName(String(p.actor)) } : null,
                        attackName: p.attackName ?? null, free: !!p.free,
                    } : null,
                };
            }
            case 'cast':
                return {
                    kind: 'cast', spell: spellOf(String(p.spell)), noSlot: !!p.noSlot, noMaterial: !!p.noMaterial,
                    castingTime: p.castingTime ?? null, text: fld(p, 'text'),
                };
            case 'transform': case 'summon':
                return { kind: type, statblocks: (p.statblock === undefined ? [] : asList(p.statblock)).map((id: Raw) => spellOf(String(id))) };
            case 'choice':
                return {
                    kind: 'choice', text: fld(p, 'text'),
                    options: (Array.isArray(p.options) ? p.options : []).map((o: Raw): ChoiceOption => ({
                        name: o.name ? { raw: ev(o.name), tr: optionName(o) } : null,
                        text: fld(o, 'text'),
                        payloads: o.payloads && !o.text ? describeList(o.payloads, saveDc) : null,
                    })),
                };
            default:
                return { kind: 'other', type };
        }
    };
    const optionName = (o: Raw): string | null => {
        const key = keyOf(o, 'name');
        const t = lookupLabel(key) || lookupText(key);
        return t || null;
    };

    const isSameType = (p: Raw): boolean => p?.type === 'damage' && /^same( type)?$/i.test(String(p.damageType ?? ''));
    /** The type of the first damage in `list`: what "same type" stands for in the rest of the list and in the other outcomes. */
    const firstDamageType = (list: Raw): Raw =>
        (list ? asList(list).find(p => p?.type === 'damage' && p.damageType && !isSameType(p))?.damageType : undefined);
    /** Two conditions applied together ("the Charmed and Incapacitated conditions"); Prone reads on its own ("is Prone"). */
    const joinConditions = (list: PayloadList): PayloadList => list.reduce<PayloadList>((out, p) => {
        const prev = out[out.length - 1];
        const plain = (q: Payload) => q.kind === 'condition' && !q.chooseOne && !q.text && !q.location && !q.conditions.some(c => /^prone$/i.test(c));
        if (prev?.kind === 'condition' && p.kind === 'condition' && plain(prev) && plain(p)
            && JSON.stringify([prev.end, prev.duration ?? null]) === JSON.stringify([p.end, p.duration ?? null])) {
            out[out.length - 1] = { ...prev, conditions: [...prev.conditions, ...p.conditions] };
        } else out.push(p);
        return out;
    }, []);

    /** Sorts payloads into canonical order and merges forced movement of the same direction. */
    const describeList = (list: Raw, saveDc: string, damageTypeOf: Raw = undefined): PayloadList | null => {
        if (!list) return null;
        // A structured action ("take the Dash action") reads like a text clause and keeps its authored position.
        const rank = (p: Raw) => (p && typeof p === 'object' && p.type === 'action' && (p.action || p.options || p.all || p.attackName)
            ? PAYLOAD_ORDER.text
            : PAYLOAD_ORDER[(p && typeof p === 'object' ? p.type : undefined) || 'text'] ?? PAYLOAD_ORDER.text);
        const sorted = [...asList(list)].sort((a, b) => rank(a) - rank(b));
        const merged: Raw[] = [];
        let push = 0;
        let pull = 0;
        for (const p of sorted) {
            if (!p) continue;
            if (typeof p === 'object' && (p.type || 'text') === 'movement' && p.movementType === 'forced') {
                const dir = p.direction || 'push';
                const rawDist = p.distance ? ev(p.distance) : '5';
                if (/\d+d\d+/i.test(rawDist)) { merged.push(p); continue; }
                const n = parseInt(rawDist, 10);
                const v = !isNaN(n) ? n : 5;
                if (dir === 'push') push += v;
                else if (dir === 'pull') pull += v;
                else merged.push(p);
            } else merged.push(p);
        }
        if (push > 0) merged.push({ type: 'movement', movementType: 'forced', direction: 'push', distance: `${push}` });
        if (pull > 0) merged.push({ type: 'movement', movementType: 'forced', direction: 'pull', distance: `${pull}` });
        const type = firstDamageType(list) ?? damageTypeOf;
        return joinConditions(merged.map(p => describePayload(type && isSameType(p) ? { ...p, damageType: type } : p, saveDc)));
    };

    const outcome = (o: Raw, saveDc: string, damageTypeOf: Raw = undefined): Outcome | null => {
        if (!o) return null;
        const structured = typeof o === 'object' && !Array.isArray(o)
            && ('halfDamage' in o || 'payloads' in o || ('text' in o && !('type' in o)));
        if (!structured) return { kind: 'list', list: describeList(o, saveDc, damageTypeOf) ?? [] };
        return {
            kind: 'structured', halfDamage: !!o.halfDamage,
            payloads: o.payloads ? describeList(o.payloads, saveDc) : null, text: fld(o, 'text'),
        };
    };

    // --- Targets, triggers ---
    const describeTarget = (t: Raw): Target | null => {
        if (!t) return null;
        return {
            text: fld(t, 'text'),
            filter: t.filter ? asList(t.filter).map(f => ev(f)).filter(Boolean) : null,
            aoe: t.aoe ? { shape: ev(t.aoe.shape || 'sphere'), size: ev(t.aoe.size || '') } : null,
            inherit: t.inherit ?? null,
            type: (ev(t.type) || '').toLowerCase(),
            count: t.count !== undefined ? ev(t.count) : null,
            attackerTrigger,
        };
    };

    const describeTrigger = (t: Raw, owner: Raw): Trigger | null => {
        if (!t) return null;
        if (typeof t === 'string') return { kind: 'text', text: txt(t, keyOf(owner, 'trigger')) };
        if (t.text) return { kind: 'text', text: txt(t.text, keyOf(t, 'text')) };
        if (t.event) {
            return {
                kind: 'events', events: asList(t.event), attackFilter: t.attackFilter ?? null,
                spellFilter: t.spellFilter ? {
                    ...t.spellFilter, ...(t.spellFilter.name ? { nameRef: spellOf(String(t.spellFilter.name)) } : {}),
                    ...(t.spellFilter.level !== undefined ? { level: String(ev(t.spellFilter.level)) } : {}),
                } : null,
                saveFilter: t.saveFilter ? { ability: t.saveFilter.ability, text: fld(t.saveFilter, 'text') } : null,
                weaponFilter: t.weaponFilter ?? null, checkFilter: t.checkFilter ?? null, damageFilter: t.damageFilter ?? null,
                actionFilter: t.actionFilter?.action ?? null, subject: t.subject ?? null,
                whileState: t.while ?? null, frequency: t.frequency ?? null,
                range: t.range !== undefined ? String(ev(t.range)) : null,
            };
        }
        return null;
    };

    // --- Blocks ---
    /** An evaluated range; a bare number is a distance in feet. */
    const distance = (v: Raw): string => {
        const s = String(ev(v)).trim();
        if (/^varies$/i.test(s)) return ''; // the text says what it depends on
        return /^\d+$/.test(s) ? `${s} feet` : s;
    };
    const describeBlock = (block: Raw, index: number): Block => {
        const pattern: string | undefined = block.pattern;
        const target = block.target;
        const range = distance(target?.range || activity.range || '');
        const dcRaw = block.save ? ev(block.save.dc || resolved.spellSave) : '';
        const isSave = pattern === 'save';
        const saveDc = isSave && dcRaw ? dcRaw : resolved.spellSave;
        const targetSelf = !target?.aoe && (target?.type === 'self'
            || (typeof target?.range === 'string' && target.range.toLowerCase() === 'self'));
        const multiSave = !!(isSave && target && (
            target.aoe || target.type === 'multiple' || target.type === 'multi'
            || (target.count && parseInt(ev(target.count), 10) > 1)));
        const ctx: ClauseCtx = {
            isSave, targetSelf, multiSave, hasTrigger: !!(block.trigger || mech0?.trigger), subject,
        };
        const list = (l: Raw) => describeList(l, saveDc);

        // A narrative payload stands for the activity's localized summary as the block text.
        const listed: Raw[] | null = block.payloads === undefined || block.payloads === null ? null : asList(block.payloads);
        const narrativeP = listed?.find(p => p && typeof p === 'object' && p.type === 'narrative');
        const narrative = narrativeP ? { source: 'summary' as const, text: narrativeText() } : null;
        const rest: Raw[] | null = narrative ? listed!.filter(p => p !== narrativeP) : listed;
        const blockPayloads = rest && rest.length > 0 ? rest : (narrative ? undefined : block.payloads);

        const rawRepeat = typeof block.repeat === 'string' ? block.repeat : block.repeat?.action;
        const b: Block = {
            pattern, index,
            name: title(block),
            text: fld(block, 'text'),
            narrative,
            textExact: translated && block.text && block.text === String(block.text).trim() && lookupText(keyOf(block, 'text'))
                ? lookupText(keyOf(block, 'text')) : null,
            trigger: describeTrigger(block.trigger, block),
            range,
            explicitRange: target?.range ? distance(target.range) : '',
            inheritedRange: index === 0 ? distance(activity.range || '') : '',
            target: describeTarget(target),
            ctx,
            repeat: rawRepeat ? String(rawRepeat).toLowerCase() : null,
            reliable: block.reliable === true,
            reaction, subject,
        };

        if (pattern === 'attack' && block.attack) {
            const bonusRaw = block.attack.bonus || resolved.spellAttack;
            const nb = num(bonusRaw);
            b.attack = {
                classification: ev(block.attack.classification || 'melee'),
                bonus: !isNaN(nb) ? String(formatBonus(nb)) : ev(bonusRaw),
                thrown: block.attack.thrown ? { normal: Number(block.attack.thrown.normal), long: Number(block.attack.thrown.long) } : null,
                longRange: block.attack.longRange ? Number(block.attack.longRange) : null,
                hit: list(block.hit), hitOrMiss: list(block.hitOrMiss),
                miss: outcome(block.miss, saveDc, firstDamageType(block.hit)), crit: describeList(block.crit, saveDc, firstDamageType(block.hit)),
            };
        } else if (pattern === 'save' && block.save) {
            b.save = {
                ability: (ev(block.save.ability) || 'dex').toLowerCase(), dc: dcRaw,
                failureOrSuccess: list(block.failureOrSuccess), failure: list(block.failure),
                success: outcome(block.success, saveDc),
            };
        } else if (pattern === 'healing' && block.healing) {
            b.healing = {
                dice: dice(block.healing.dice), temp: block.healing.type === 'tempHitPoints',
                pool: !!block.healing.pool, perCharge: !!block.healing.perCharge,
                maxCharges: block.healing.maxCharges ? ev(block.healing.maxCharges) : null,
                payloads: blockPayloads ? asList(blockPayloads).filter(Boolean).map(p => describePayload(p, saveDc)) : [],
            };
        } else if (pattern === 'automatic') {
            b.automatic = { payloads: list(blockPayloads) };
        } else if (pattern === 'aura') {
            const mv = block.move;
            b.aura = {
                shape: ev(target?.aoe?.shape || 'sphere'), size: ev(target?.aoe?.size || ''), range,
                difficultTerrain: !!block.difficultTerrain, obscured: !!block.obscured,
                move: mv ? { action: (mv.action || 'action').toLowerCase(), distance: mv.distance ? ev(mv.distance) : '' } : null,
            };
        }
        return b;
    };

    // --- Upcast label ---
    const describeUpcastLabel = (spec: Raw, mech: Raw): UpcastLabel => {
        if (spec.display?.label) {
            return { kind: 'custom', label: spec.display.label, tr: lookupLabel(keyOf(spec.display, 'label')) };
        }
        const parts: UpcastPart[] = [];
        for (const { path, add } of (spec.modifications || [])) {
            const addNum = typeof add === 'number' ? add : Number(add);
            const prefix = addNum > 0 ? `+${addNum}` : `${addNum}`;
            if (path === 'target.count') {
                const f = mech?.target?.filter;
                parts.push({
                    kind: 'targetCount', prefix, add: addNum,
                    filter: f ? asList(f).map(x => ev(x)).filter(Boolean) : null, filterJoined: f ? ev(f) : '',
                });
            } else if (path.endsWith('target.aoe.size')) {
                const shape = resolveUpcastPath(mech, path.replace(/\.size$/, '.shape')) || mech?.target?.aoe?.shape || 'sphere';
                parts.push({ kind: 'aoeSize', prefix, shape: ev(String(shape)) });
            } else if (path.includes('healing') && /\bdice\.(count|bonus)$/.test(path)) {
                const d = resolveUpcastPath(mech, path.replace(/\.(count|bonus)$/, ''));
                const owner = resolveUpcastPath(mech, path.replace(/\.dice\.(count|bonus)$/, ''));
                parts.push({
                    kind: 'healing', prefix, sides: path.endsWith('.count') && d && typeof d === 'object' && d.sides ? `d${d.sides}` : '',
                    temp: !!owner && typeof owner === 'object' && owner.type === 'tempHitPoints',
                });
            } else if (path.includes('dice.count')) {
                const dicePath = path.replace(/\.count$/, '');
                const d = resolveUpcastPath(mech, dicePath);
                const owner = resolveUpcastPath(mech, dicePath.replace(/\.dice$/, ''));
                parts.push({
                    kind: 'damage', prefix, sides: d && typeof d === 'object' && d.sides ? `d${d.sides}` : '',
                    types: owner && typeof owner === 'object' && owner.damageType
                        ? asList(owner.damageType).map(t => ev(String(t))) : [],
                });
            } else parts.push({ kind: 'generic', prefix });
        }
        return { kind: 'parts', parts };
    };

    // --- Activity-level suffixes ---
    const durationOf = (): Duration | null => {
        const raw = activity.duration ? ev(String(activity.duration)) : '';
        if (!raw || typeof raw !== 'string') return null;
        const clean = raw.trim();
        if (/^instantaneous$/i.test(clean) || clean === '') return null;
        const conc = clean.match(/concentration(?:,\s*|\s+)?(?:up to\s+)?(.+)/i);
        return conc ? { kind: 'concentration', text: conc[1].trim() } : { kind: 'plain', text: clean };
    };
    const ritualOf = (): boolean => {
        const tags = Array.isArray(activity.tags) ? activity.tags : (activity.tags ? [activity.tags] : []);
        return activity.ritual === true || tags.some((t: Raw) => String(t).toLowerCase() === 'ritual');
    };
    const extrasOf = (): Extra[] => {
        if (!activity.extra) return [];
        const out: Extra[] = [];
        for (const item of asList(activity.extra)) {
            if (!item) continue;
            let name = '';
            let body = '';
            if (typeof item === 'object') {
                const rawName = item.name || '';
                if (SKIPPED_EXTRAS.includes(rawName)) continue;
                name = rawName ? ev(rawName) : '';
                if (SKIPPED_EXTRAS.includes(name)) continue;
                body = item.description ? ev(item.description) : '';
            } else {
                body = ev(String(item)).trim();
                if (SKIPPED_EXTRAS.includes(body)) continue;
            }
            if (`${name ? `_${name}:_ ` : ''}${body}`.trim()) out.push({ name, body });
        }
        return out;
    };

    // --- Assemble ---
    const name = translated
        ? (activity.name === '@@entry@@' ? '@@entry@@' : (transEntry?.name || activity.name || activityId))
        : ev(activity.name || activity.id || '');
    const base = { name, duration: durationOf(), ritual: ritualOf(), extras: extrasOf() };

    if (!mech0) {
        return { ...base, upcast: null, body: { kind: 'fallback', text: resolved.line }, phrases };
    }

    const mechanic: Raw = Array.isArray(mech0)
        ? { mode: 'succession', blocks: mech0 }
        : (Array.isArray(mech0.blocks) && !mech0.mode ? { mode: 'succession', ...mech0 } : mech0);
    const spec = mechanic.upcast ?? mech0.upcast ?? null;
    const isWarlock = pactSlotLevel(characterData) !== null;
    const effective = mechanic;

    const baseLevel = spellSlotLevel(resourceIdOf(activity));
    const upcast = spec && !isWarlock && baseLevel > 0 && computeMaxSlotLevel(characterData) > baseLevel
        ? describeUpcastLabel(spec, effective) : null;

    let body: Body;
    if (effective.mode || Array.isArray(effective.blocks)) {
        const blocks: Raw[] = Array.isArray(effective.blocks) ? effective.blocks : [];
        const trigger = describeTrigger(effective.trigger, effective);
        const text = effective.text ? txt(String(effective.text), keyOf(effective, 'text')) : null;
        const pr = effective.prompt;
        const prompt: ChoicePromptIR | null = pr === 'chooseOne' ? { kind: 'chooseOne' } : pr === 'transformation' ? { kind: 'transformation' }
            : pr?.rollTable ? { kind: 'rollTable', dice: String(ev(pr.rollTable.dice)) } : null;
        body = effective.mode === 'choice'
            ? { kind: 'choice', blocks: blocks.map(b => describeBlock(b, 0)), trigger, text, prompt, reaction }
            : { kind: 'succession', blocks: blocks.map((b, i) => describeBlock(b, i)), trigger, text, reaction };
    } else {
        body = { kind: 'single', block: describeBlock(effective, 0) };
    }
    return { ...base, upcast, body, phrases };
}
