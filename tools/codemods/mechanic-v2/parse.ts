/**
 * Loose EN parsers: text -> candidate structure. A candidate becomes a proposal ONLY if the phrase
 * function in phrases.ts renders it back to exactly the original text (the round-trip is the
 * guarantee; the parsers may be as permissive as they like).
 */
import {
    ABILITY_NAMES, ACTION_NAMES, DURATION_STRINGS, RESTRICTION_VERBS, cap, hasDie,
    phraseAction, phraseCast, phraseChoicePrompt, phraseDamage, phraseDamageReduction, phraseDefense, phraseDuration,
    phraseLight, phraseNarrative, phraseRestriction, phraseRollModifier, phraseSense, phraseStatModifier, phraseTrigger,
    withDuration,
    type ActionName, type Duration, type RestrictionKind, type RollSelectorShape, type Subject,
} from './phrases.js';
import type { Obj, Site } from './sites.js';

export type Cluster =
    | 'narrative-summary' | 'duration' | 'action' | 'cast' | 'rollModifier' | 'damageReduction' | 'damageTiming'
    | 'speed' | 'restriction' | 'light' | 'sense' | 'defense' | 'trigger' | 'choicePrompt' | 'narrative-residual';

export const CLUSTERS: Cluster[] = [
    'narrative-summary', 'duration', 'action', 'cast', 'rollModifier', 'damageReduction', 'damageTiming',
    'speed', 'restriction', 'light', 'sense', 'defense', 'trigger', 'choicePrompt', 'narrative-residual',
];

export type Proposal =
    | { op: 'replacePayload'; at: string; with: Obj; dropped: string[]; renderHint?: { subject: Subject } }
    | { op: 'patchBlock'; at: string; remove: string[]; add: Obj }
    | { op: 'replaceTrigger'; at: string; with: Obj };

export interface NearMiss { cluster: Cluster; rendered: string; reason: 'first-letter-case' | 'wording' }

export interface Analysis {
    /** Proposal's cluster if there is one, otherwise the classifier's candidate cluster. */
    cluster: Cluster;
    proposal: Proposal | null;
    nearMiss: NearMiss | null;
    /** Why a classified (non-residual) site has no proposal. */
    reason: string | null;
}

// ---- regex building blocks -------------------------------------------------------------------

const TPL = '\\$\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)';
const ATOM = `(?:[^\\s$,;()]|${TPL})+`;
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const CNT = `(?:${WORDS.slice(1).join('|')}|${ATOM})`;
const TYPES = '[A-Z][a-z]+(?: or [A-Z][a-z]+)*';

const parseCount = (s: string): number | string => {
    const w = WORDS.indexOf(s);
    if (w > 0) return w;
    return /^\d+$/.test(s) ? Number(s) : s;
};
const parseNum = (s: string): number | string => (/^\d+(\.\d+)?$/.test(s) ? Number(s) : s);
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

const ACTION_BY_NAME = new Map<string, ActionName>(
    (Object.entries(ACTION_NAMES) as Array<[ActionName, string]>).map(([k, v]) => [v.toLowerCase(), k]),
);
const ABILITY_BY_NAME = new Map(Object.entries(ABILITY_NAMES).map(([k, v]) => [v.toLowerCase(), k]));
const VERB_BY_PHRASE = new Map(Object.entries(RESTRICTION_VERBS).map(([k, v]) => [v, k as RestrictionKind]));

function splitList(s: string, sep: RegExp): string[] { return s.split(sep).map(x => x.trim()).filter(Boolean); }
const OR = /,? or |, /;
const AND = /,? and |, /;

/** Split on top-level ", or " / " or " / ", " (not inside parentheses). */
function splitTop(s: string): string[] {
    const out: string[] = [];
    let depth = 0; let cur = '';
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '(') depth++;
        if (c === ')') depth--;
        const rest = s.slice(i);
        const m = depth === 0 ? /^(?:, or | or |, )/.exec(rest) : null;
        if (m) { out.push(cur); cur = ''; i += m[0].length - 1; } else cur += c;
    }
    out.push(cur);
    return out;
}

// ---- durations --------------------------------------------------------------------------------

interface Split { body: string; duration?: Duration }

function durationSplits(text: string): Split[] {
    const splits: Split[] = [{ body: text }];
    const candidates: Duration[] = [
        ...DURATION_STRINGS, { while: 'raging' }, { while: 'concentrating' }, { for: { amount: 1, unit: 'turn' } },
    ];
    for (const d of candidates) {
        const ph = phraseDuration(d);
        if (ph && text.endsWith(` ${ph}`)) splits.push({ body: text.slice(0, -(ph.length + 1)), duration: d });
    }
    const m = new RegExp(`^(.+) for (${ATOM}) (round|minute|hour|day)s?$`).exec(text);
    if (m) splits.push({ body: m[1], duration: { for: { amount: parseNum(m[2]), unit: m[3] } } });
    if (text.startsWith('while active, ')) splits.push({ body: text.slice('while active, '.length), duration: { while: 'active' } });
    return splits;
}

// ---- candidates -------------------------------------------------------------------------------

interface Cand {
    cluster: Cluster;
    obj: Obj;
    subject?: Subject;
    render: () => string | null;
}

const leadSubject = (l: string | undefined): Subject => (l === 'the target' || l === "the target's" ? 'target' : l === 'you' || l === 'your' ? 'you' : 'none');
const strip = (o: Obj): Obj => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function actionCands(body: string, duration: Duration | undefined): Cand[] {
    const out: Cand[] = [];
    const mk = (obj: Obj): void => {
        const o = strip({ type: 'action', ...obj, duration });
        out.push({ cluster: 'action', obj: o, render: () => phraseAction({ ...(o as object), duration } as never) });
    };
    let actor: string | undefined;
    let inner = body;
    const c = /^command your ([a-z]+) to (take .+)$/.exec(body);
    if (c) { actor = c[1]; inner = c[2]; }
    let m = /^take the (.+) action$/.exec(inner);
    if (m) {
        const names = splitList(m[1], OR).map(n => ACTION_BY_NAME.get(n.toLowerCase()));
        if (names.length === 1 && names[0]) mk({ action: names[0], actor });
        else if (names.length > 1 && names.every(Boolean)) mk({ options: names, actor });
    }
    m = /^take both the (.+) actions$/.exec(inner);
    if (m) {
        const names = splitList(m[1], AND).map(n => ACTION_BY_NAME.get(n.toLowerCase()));
        if (names.length > 1 && names.every(Boolean)) mk({ all: names, actor });
    }
    m = new RegExp(`^make (${CNT}) Unarmed Strikes?$`).exec(body);
    if (m) mk({ action: 'unarmedStrike', count: parseCount(m[1]) });
    m = new RegExp(`^make (${CNT}) ([A-Z][\\w'-]*(?: [A-Z][\\w'-]*)*) attacks?$`).exec(body);
    if (m) mk({ action: 'attack', attackName: m[2], count: parseCount(m[1]) });
    return out;
}

function castCands(body: string, duration: Duration | undefined, spellIds: Map<string, string>): Cand[] {
    const m = /^cast (.+?)( as a Bonus Action)?( without expending a spell slot(?: or requiring Material components)?| without Material components)?$/.exec(body);
    if (!m) return [];
    const id = spellIds.get(m[1]);
    if (!id) return [];
    const names = new Map([[id, m[1]]]);
    const obj = strip({
        type: 'cast', spell: id, castingTime: m[2] ? 'bonus_action' : undefined,
        noSlot: m[3]?.includes('expending') ? true : undefined, noMaterial: m[3]?.includes('Material') ? true : undefined, duration,
    });
    return [{ cluster: 'cast', obj, render: () => phraseCast(obj as never, i => names.get(i)) }];
}

function parseRollItem(s: string): RollSelectorShape | null {
    let m = /^(?:an? )?(attack|damage) rolls?$/.exec(s);
    if (m) return { kind: m[1] as 'attack' | 'damage' };
    if (/^(?:an? )?D20 Tests?$/.test(s)) return { kind: 'd20Test' };
    if (/^(?:an? )?Initiative(?: rolls?)?$/.test(s)) return { kind: 'initiative' };
    m = /^(?:an? )?(?:([A-Z][a-z]+) )?saving throws?$/.exec(s);
    if (m) {
        if (!m[1]) return { kind: 'save' };
        const a = ABILITY_BY_NAME.get(m[1].toLowerCase());
        return a ? { kind: 'save', ability: a } : null;
    }
    m = /^(?:an? )?(?:([A-Z][a-z]+) )?\((.+)\) checks?$/.exec(s);
    if (m) {
        const a = ABILITY_BY_NAME.get(m[1]?.toLowerCase() ?? '');
        if (m[1] && !a) return null;
        const skills = splitList(m[2], OR).map(skillId);
        return strip({ kind: 'check', ability: a, skill: skills.length === 1 ? skills[0] : skills }) as unknown as RollSelectorShape;
    }
    m = /^(?:an? )?([A-Z][a-z]+) checks?$/.exec(s);
    if (m && ABILITY_BY_NAME.has(m[1].toLowerCase())) return { kind: 'check', ability: ABILITY_BY_NAME.get(m[1].toLowerCase()) };
    if (/^(?:an? )?ability checks?$/.test(s)) return { kind: 'check' };
    m = /^(?:an? )?([A-Z][A-Za-z ]*(?:(?:, or | or |, )[A-Z][A-Za-z ]*)*) checks?$/.exec(s);
    if (m) {
        const skills = splitList(m[1], OR).map(skillId);
        return { kind: 'check', skill: skills.length === 1 ? skills[0] : skills };
    }
    return null;
}

function skillId(s: string): string {
    const w = s.split(' ');
    return w.map((x, i) => (i === 0 ? lowerFirst(x) : x.toLowerCase() === 'of' ? 'Of' : cap(x))).join('').replace(/Of(?=[A-Z])/g, 'Of');
}

function parseRolls(s: string): RollSelectorShape[] | null {
    if (s === 'the roll') return [];
    // a lone skill list ("History, Insight, or Investigation check") must not be split into items
    const whole = parseRollItem(s);
    if (whole) return [whole];
    const items = splitTop(s).map(parseRollItem);
    return items.every(Boolean) ? (items as RollSelectorShape[]) : null;
}

function rollCands(body: string, duration: Duration | undefined): Cand[] {
    const out: Cand[] = [];
    let m = new RegExp(`^(add|subtract) (${ATOM}) (to|from) (.+)$`).exec(body);
    if (m) {
        const rolls = parseRolls(m[4]);
        if (rolls) {
            const obj = strip({ type: 'rollModifier', mode: m[1] === 'add' ? 'bonus' : 'penalty', dice: m[2], rolls: rolls.length ? rolls : undefined, duration });
            out.push({ cluster: 'rollModifier', obj, subject: 'none', render: () => phraseRollModifier(obj as never, 'none') });
        }
    }
    m = /^(?:(the target|you) )?(has|have) (Advantage|Disadvantage) on (.+?)(?: against (you|targets other than you))?$/.exec(body);
    if (m) {
        let rest = m[4];
        let scope: 'next' | undefined;
        const n = /^(?:its|your) next (.+)$/.exec(rest);
        if (n) { scope = 'next'; rest = n[1]; }
        const rolls = parseRolls(rest);
        if (rolls) {
            const subject = leadSubject(m[1]);
            const obj = strip({
                type: 'rollModifier', mode: m[3].toLowerCase(), rolls: rolls.length ? rolls : undefined, scope,
                attackTarget: m[5] === 'you' ? 'you' : m[5] ? 'othersThanYou' : undefined, duration,
            });
            out.push({ cluster: 'rollModifier', obj, subject, render: () => phraseRollModifier(obj as never, subject) });
        }
    }
    m = /^attack rolls against (you|the target|it) have (Advantage|Disadvantage)$/.exec(body);
    if (m) {
        const subject: Subject = m[1] === 'you' ? 'you' : m[1] === 'it' ? 'none' : 'target';
        const obj = strip({
            type: 'rollModifier', mode: m[2].toLowerCase(), rolls: [{ kind: 'attack' }], who: 'attackersAgainst', duration,
        });
        out.push({ cluster: 'rollModifier', obj, subject, render: () => phraseRollModifier(obj as never, subject) });
    }
    return out;
}

function reductionCands(body: string, duration: Duration | undefined): Cand[] {
    const forms: Array<[RegExp, string]> = [
        [new RegExp(`^reduce the damage taken by (${ATOM})$`), 'taken'],
        [new RegExp(`^reduce the damage by (${ATOM})$`), 'triggering'],
        [new RegExp(`^reduce incoming attack damage by (${ATOM})$`), 'incomingAttack'],
        [new RegExp(`^reduce any fall damage you take by (${ATOM})$`), 'fall'],
    ];
    const out: Cand[] = [];
    const push = (extra: Obj): void => {
        const obj = strip({ type: 'damageReduction', ...extra, duration });
        out.push({ cluster: 'damageReduction', obj, render: () => phraseDamageReduction(obj as never) });
    };
    for (const [re, source] of forms) {
        const m = re.exec(body);
        if (m) push({ amount: /^\d+$/.test(m[1]) ? Number(m[1]) : m[1], source });
    }
    const h = /^halve the attack's damage(, and if the attack was a Critical Hit, its Critical Hit effects are canceled)?$/.exec(body);
    if (h) push({ amount: 'half', cancelsCriticalHit: h[1] ? true : undefined });
    const d = /^drop to (\d+) Hit Points? instead$/.exec(body);
    if (d) push({ then: { setHp: Number(d[1]) } });
    return out;
}

const typeList = (t: string | undefined): string | string[] | undefined => {
    if (!t) return undefined;
    const l = t.split(' or ').map(x => x.toLowerCase());
    return l.length === 1 ? l[0] : l;
};

function damageCands(body: string, duration: Duration | undefined): Cand[] {
    const out: Cand[] = [];
    const push = (extra: Obj): void => {
        const obj = strip({ type: 'damage', ...extra, duration });
        out.push({ cluster: 'damageTiming', obj, render: () => phraseDamage(obj as never) });
    };
    let m = new RegExp(`^the target takes (${ATOM})(?: (${TYPES}))? damage at the (start|end) of (its next turn|each of its turns)$`).exec(body);
    if (m) {
        push({
            dice: m[1], damageType: typeList(m[2]),
            timing: strip({ at: m[3] === 'start' ? 'startOfTurn' : 'endOfTurn', of: 'target', next: m[4] === 'its next turn' ? true : undefined, recurring: m[4] !== 'its next turn' ? true : undefined }),
        });
    }
    m = new RegExp(`^your attacks deal an extra (${ATOM})(?: (${TYPES}))? damage to the target$`).exec(body);
    if (m) push({ dice: m[1], damageType: typeList(m[2]), extra: true, timing: { at: 'onHit', of: 'you' } });
    m = new RegExp(`^once per turn, deal (?:an extra (${ATOM})|(${ATOM}) extra)(?: (${TYPES}))? damage$`).exec(body);
    if (m) push({ dice: m[1] ?? m[2], damageType: typeList(m[3]), extra: true, timing: { at: 'onHit', of: 'you', oncePerTurn: true } });
    return out;
}

const STAT_BY_NAME: Record<string, string> = { speed: 'speed', 'jump distance': 'jump', reach: 'reach', ac: 'ac' };

function statCands(body: string, duration: Duration | undefined): Cand[] {
    const out: Cand[] = [];
    const push = (stat: string, operation: string, value: number | string, subject: Subject): void => {
        const obj = strip({ type: 'statModifier', stat, operation, value, duration });
        out.push({ cluster: 'speed', obj, subject, render: () => phraseStatModifier(obj as never, subject) });
    };
    const NAME = '(speed|jump distance|reach|ac)';
    let m = new RegExp(`^(?:(the target's|your) )?${NAME} is (halved|doubled)$`, 'i').exec(body);
    if (m) push(STAT_BY_NAME[m[2].toLowerCase()], 'multiply', m[3] === 'halved' ? 0.5 : 2, leadSubject(m[1]));
    m = new RegExp(`^increase (your|the target's) ${NAME} by (${ATOM})(?: feet)?$`, 'i').exec(body);
    if (m) push(STAT_BY_NAME[m[2].toLowerCase()], 'add', parseNum(m[3]), leadSubject(m[1]));
    m = new RegExp(`^${NAME} increases by (${ATOM})(?: feet)?$`, 'i').exec(body);
    if (m) push(STAT_BY_NAME[m[1].toLowerCase()], 'add', parseNum(m[2]), 'none');
    m = new RegExp(`^reduce your ${NAME} by (${ATOM})(?: feet)?$`, 'i').exec(body);
    if (m) push(STAT_BY_NAME[m[1].toLowerCase()], 'subtract', parseNum(m[2]), 'you');
    m = new RegExp(`^(?:(the target) )?has its ${NAME} reduced by (${ATOM})(?: feet)?$`, 'i').exec(body);
    if (m) push(STAT_BY_NAME[m[2].toLowerCase()], 'subtract', parseNum(m[3]), leadSubject(m[1]));
    m = new RegExp(`^(the target gains|gain) a Fly Speed of (${ATOM}) feet$`).exec(body);
    if (m) push('flySpeed', 'set', parseNum(m[2]), m[1] === 'gain' ? 'you' : 'target');
    return out;
}

function restrictionCands(body: string, duration: Duration | undefined): Cand[] {
    const m = /^(?:(the target|you) )?(?:can't|cannot|can not) (.+)$/i.exec(body);
    if (!m) return [];
    const kinds = splitList(m[2], /,? or /).map(v => VERB_BY_PHRASE.get(v));
    if (!kinds.every(Boolean)) return [];
    const subject = leadSubject(m[1]);
    const obj = strip({ type: 'restriction', blocks: kinds, duration });
    return [{ cluster: 'restriction', obj, subject, render: () => phraseRestriction(obj as never, subject) }];
}

function lightCands(body: string, duration: Duration | undefined): Cand[] {
    const m = new RegExp(`^(?:(the target) sheds|shed|sheds) (?:Bright Light in a (${ATOM})-foot radius(?: and Dim Light for (?:an additional )?(${ATOM}) feet)?|Dim Light in a (${ATOM})-foot radius)$`).exec(body);
    if (!m) return [];
    const subject: Subject = m[1] ? 'target' : 'you';
    const dimRaw = m[3] ?? m[4];
    const obj = strip({ type: 'light', bright: m[2] === undefined ? undefined : parseNum(m[2]), dim: dimRaw === undefined ? undefined : parseNum(dimRaw), duration });
    return [{ cluster: 'light', obj, subject, render: () => phraseLight(obj as never, subject) }];
}

function senseCands(body: string, duration: Duration | undefined): Cand[] {
    const mk = (extra: Obj): Cand[] => {
        const obj = strip({ type: 'sense', ...extra, duration });
        return [{ cluster: 'sense', obj, render: () => phraseSense(obj as never) }];
    };
    const m = new RegExp(`^gain telepathy to simultaneously contact up to (${ATOM}) creatures$`).exec(body);
    if (m) return mk({ kind: 'telepathy', count: parseNum(m[1]) });
    if (body === "you know the target's location") return mk({ kind: 'knowLocation' });
    if (body === "perceive through the target's senses") return mk({ kind: 'perceiveThrough' });
    return [];
}

function defenseCands(body: string, duration: Duration | undefined): Cand[] {
    const out: Cand[] = [];
    let m = /^gain (Resistance|Immunity|Vulnerability) to every damage type except (.+)$/.exec(body);
    if (m) {
        const obj = strip({ type: 'defense', defense: m[1].toLowerCase(), damageTypes: 'all', except: splitList(m[2], AND).map(x => x.toLowerCase()), duration });
        out.push({ cluster: 'defense', obj, render: () => phraseDefense(obj as never) });
    }
    m = /^gain (Resistance|Immunity|Vulnerability) to (.+) damage$/.exec(body);
    if (m) {
        const obj = strip({ type: 'defense', defense: m[1].toLowerCase(), damageTypes: splitList(m[2], AND).map(x => x.toLowerCase()), duration });
        out.push({ cluster: 'defense', obj, render: () => phraseDefense(obj as never) });
    }
    return out;
}

/** All shape candidates for one payload sentence. */
function payloadCands(text: string, spellIds: Map<string, string>): Cand[] {
    const out: Cand[] = [];
    // The lower-cased variant lets a capitalized sentence parse (it is then reported as a first-letter-case near miss).
    const texts = lowerFirst(text) === text ? [text] : [text, lowerFirst(text)];
    for (const { body, duration } of texts.flatMap(durationSplits)) {
        out.push(
            ...actionCands(body, duration), ...castCands(body, duration, spellIds), ...rollCands(body, duration),
            ...reductionCands(body, duration), ...damageCands(body, duration), ...statCands(body, duration),
            ...restrictionCands(body, duration), ...lightCands(body, duration), ...senseCands(body, duration),
            ...defenseCands(body, duration),
        );
    }
    return out;
}

function triggerCands(text: string): Array<{ obj: Obj; render: () => string | null }> {
    const m = /^(while Raging, )?(once per turn )?when (.+)$/i.exec(text);
    if (!m) return [];
    const mods = strip({ while: m[1] ? 'raging' : undefined, frequency: m[2] ? 'oncePerTurn' : undefined });
    const body = m[3];
    let ev: Obj | null = null;
    let x = /^you take the (\w+) action$/.exec(body);
    if (x) { const a = ACTION_BY_NAME.get(x[1].toLowerCase()); if (a) ev = { event: 'take_action', actionFilter: { action: a } }; }
    if (body === 'you hit a creature with a weapon or Unarmed Strike') ev = { event: 'hit_with_attack', attackFilter: { type: 'weaponOrUnarmed' } };
    x = /^(you|a creature) takes? damage$/.exec(body);
    if (x) ev = strip({ event: 'take_damage', subject: x[1] === 'a creature' ? 'creature' : undefined });
    if (body === 'you finish a Long Rest') ev = { event: 'finish_long_rest' };
    if (!ev) return [];
    const obj = { ...ev, ...mods };
    return [{ obj, render: () => phraseTrigger(obj as never) }];
}

// ---- classifier (candidate cluster for sites without a proposal) -------------------------------

export function classify(site: Site): Cluster {
    const t = site.original;
    if (site.kind === 'trigger-text') return 'trigger';
    if (site.kind === 'mechanic-text' && /^\$\((summary|description)\)$/.test(t)) return 'narrative-summary';
    if (site.kind === 'mechanic-text' && /(one of the following|to determine the effect)[^.]*:\s*$/i.test(t)) return 'choicePrompt';
    if (site.kind !== 'payload-text' && site.kind !== 'typed-payload-text') return 'narrative-residual';
    const rules: Array<[Cluster, RegExp]> = [
        ['cast', /\bcast\b/i],
        ['action', /\btake (the|both|an|one|any)\b[^.]*\baction|\bmake (\w+|\$\([^)]*\)) [^.]*\battacks?\b|\bmake (\w+|\$\([^)]*\)) Unarmed Strikes?|\bcommand your\b/i],
        ['sense', /telepath|know[^.]*location|perceive through/i],
        ['light', /\b(Bright|Dim) Light\b|emits? light/i],
        ['restriction', /can(?:'|no)t|cannot|can not/i],
        ['defense', /\b(Resistance|Immunity|Vulnerability)\b/],
        ['damageReduction', /reduce[^.]*damage|halve|damage taken|drop to \d+ Hit Point/i],
        ['damageTiming', /damage at (the )?(start|end)|\bextra\b[^.]*damage|\bdeal\b[^.]*extra/i],
        ['rollModifier', /advantage|disadvantage|\b(add|subtract)\b[^.]* (to|from) |\breroll/i],
        ['speed', /\bSpeed\b|jump distance|\breach\b/i],
        ['duration', /until the (start|end) of|for the turn|for \d+ (minute|hour)|while Raging/i],
    ];
    for (const [c, re] of rules) if (re.test(t)) return c;
    return 'narrative-residual';
}

// ---- analysis -----------------------------------------------------------------------------------

const keysOf = (o: Obj): string[] => Object.keys(o);

export function analyze(site: Site, spellIds: Map<string, string>, pathStr: string): Analysis {
    const classified = classify(site);
    const none = (reason: string | null, nearMiss: NearMiss | null = null): Analysis => ({ cluster: classified, proposal: null, nearMiss, reason });
    const t = site.original;

    if (site.kind === 'mechanic-text') {
        const n = /^\$\((summary|description)\)$/.exec(t);
        if (n) {
            const p = site.owner;
            if (p.payloads !== undefined) return none('block already has payloads');
            if (p.pattern !== 'automatic' && p.pattern !== 'text') return none('block pattern is not automatic/text');
            const source = n[1] as 'summary' | 'description';
            if (phraseNarrative({ source }) !== t) return none('round-trip failed');
            return { cluster: 'narrative-summary', nearMiss: null, reason: null, proposal: { op: 'patchBlock', at: pathStr, remove: ['text'], add: { payloads: [{ type: 'narrative', source }] } } };
        }
        for (const prompt of ['chooseOne', 'transformation'] as const) {
            const r = phraseChoicePrompt(prompt);
            if (r === t) return { cluster: 'choicePrompt', nearMiss: null, reason: null, proposal: { op: 'patchBlock', at: pathStr, remove: ['text'], add: { prompt } } };
            if (r.toLowerCase() === t.toLowerCase()) return none('wording', { cluster: 'choicePrompt', rendered: r, reason: 'first-letter-case' });
        }
        const rt = new RegExp(`^roll (${ATOM}) to determine the effect:$`).exec(t);
        if (rt) {
            const prompt = { rollTable: { dice: rt[1] } };
            if (phraseChoicePrompt(prompt) === t) return { cluster: 'choicePrompt', nearMiss: null, reason: null, proposal: { op: 'patchBlock', at: pathStr, remove: ['text'], add: { prompt } } };
        }
        return classified === 'narrative-residual' ? none(null) : none('compound or unsupported wording');
    }

    if (site.kind === 'trigger-text') {
        const ownerKeys = keysOf(site.owner);
        let miss: NearMiss | null = null;
        for (const c of triggerCands(t)) {
            const r = c.render();
            if (r === t) {
                if (ownerKeys.some(k => k !== 'text')) return none('trigger has other fields next to text');
                return { cluster: 'trigger', nearMiss: null, reason: null, proposal: { op: 'replaceTrigger', at: pathStr.replace(/\.text$/, ''), with: c.obj } };
            }
            if (r !== null && !miss) miss = { cluster: 'trigger', rendered: r, reason: r.slice(1) === t.slice(1) && r[0].toLowerCase() === t[0].toLowerCase() ? 'first-letter-case' : 'wording' };
        }
        return none('compound or unsupported wording', miss);
    }

    if (site.kind === 'payload-text' || site.kind === 'typed-payload-text') {
        const isPayloadOwner = site.owner.type !== undefined || site.kind === 'payload-text';
        const cands = payloadCands(t, spellIds);
        let miss: NearMiss | null = null;
        for (const c of cands) {
            const r = c.render();
            if (r === t && isPayloadOwner && site.path[site.path.length - 1] === 'text') {
                const dropped = keysOf(site.owner).filter(k => k !== 'text' && k !== 'type');
                return { cluster: c.cluster, nearMiss: null, reason: null, proposal: { op: 'replacePayload', at: pathStr.replace(/\.text$/, ''), with: c.obj, dropped, ...(c.subject ? { renderHint: { subject: c.subject } } : {}) } };
            }
            if (r !== null && !miss) {
                miss = { cluster: c.cluster, rendered: r, reason: r.slice(1) === t.slice(1) && r[0].toLowerCase() === t[0].toLowerCase() ? 'first-letter-case' : 'wording' };
            }
        }
        // body text + structured duration (body stays narrative)
        if (site.kind === 'payload-text') {
            for (const { body, duration } of durationSplits(t)) {
                if (!duration || !body.trim()) continue;
                if (withDuration(body, duration) === t) {
                    return { cluster: 'duration', nearMiss: null, reason: null, proposal: { op: 'replacePayload', at: pathStr.replace(/\.text$/, ''), with: { type: 'text', text: body, duration }, dropped: [] } };
                }
            }
        }
        return none(classified === 'narrative-residual' ? null : 'compound or unsupported wording', miss);
    }

    return none(null);
}

export { hasDie };
