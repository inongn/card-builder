/** Spanish renderer: grammar, agreement and word order only. Everything it needs is in the IR. */
import type {
    ActionSpec, Block, ChoicePromptIR, ClauseCtx, DurationIR, EndRule, MechanicIR, Outcome, Payload, PayloadList, ReductionSpec, RollModSpec, RollSel,
    Target, Text, Trigger, UpcastLabel,
} from '../ir';
import { termMap } from '../../terms';
import { capitalize, diceText, lowerFirst, trailingSentence } from './util';

// Closed vocabularies live in locales/es/terms.json.
const ABILITY_NAMES_ES = termMap('es', 'abilities');
const STAT_NAMES_ES: Record<string, string> = { ...termMap('es', 'statNames'), ...ABILITY_NAMES_ES };
const DAMAGE_TYPES_ES = termMap('es', 'damageTypesInline');
const SHAPES_ES = termMap('es', 'shapes');
const ACTION_NAMES_ES = termMap('es', 'standardActions');
const ATTACK_NAMES_ES = termMap('es', 'actionNames');
const ATTACK_NOUNS_ES = termMap<[string, string]>('es', 'attackNouns');
const ACTORS_ES = termMap('es', 'actors');
const NUM_WORDS_ES = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const CONDITIONS_ES = termMap('es', 'conditions');
const TRIGGER_EVENT_PHRASES_ES: Record<string, { subject: string | null; phrase: string }> = {
    make_attack: { subject: null, phrase: 'haces un ataque' },
    hit_with_attack: { subject: null, phrase: 'impactas a una criatura con un ataque' },
    miss_with_attack: { subject: null, phrase: 'fallas un ataque' },
    be_hit: { subject: null, phrase: 'recibes un impacto de un ataque' },
    take_damage: { subject: null, phrase: 'recibes daño' },
    make_save: { subject: null, phrase: 'haces una tirada de salvación' },
    fail_save: { subject: 'tú o una criatura que puedas ver', phrase: 'falla una tirada de salvación' },
    make_check: { subject: null, phrase: 'haces una prueba de característica' },
    fail_check: { subject: 'tú o una criatura que puedas ver', phrase: 'falla una prueba de característica' },
    roll_initiative: { subject: null, phrase: 'tiras iniciativa' },
    roll_damage: { subject: null, phrase: 'tiras el daño' },
    land_crit: { subject: null, phrase: 'consigues un impacto crítico' },
    drop_enemy_zero: { subject: null, phrase: 'reduces a un enemigo a 0 Puntos de Golpe' },
    cast_spell: { subject: null, phrase: 'lanzas un conjuro' },
    long_rest: { subject: null, phrase: 'terminas un Descanso Largo' },
    short_rest: { subject: null, phrase: 'terminas un Descanso Corto' },
    fall: { subject: null, phrase: 'caes' },
    start_your_turn: { subject: null, phrase: 'empiezas tu turno' },
    activate_rage: { subject: null, phrase: 'activas tu Furia' },
    drop_to_zero: { subject: null, phrase: 'caes a 0 Puntos de Golpe' },
    take_action: { subject: null, phrase: 'realizas una acción' },
    restore_hit_points: { subject: null, phrase: 'restauras Puntos de Golpe a una criatura con un conjuro' },
    finish_long_rest: { subject: null, phrase: 'terminas un Descanso Largo' },
    on_cast: { subject: null, phrase: 'el área es creada' },
    enter_area: { subject: null, phrase: 'una criatura entra en el área' },
    start_turn: { subject: null, phrase: 'una criatura empieza su turno allí' },
    end_turn: { subject: null, phrase: 'una criatura termina su turno allí' },
    leave_area: { subject: null, phrase: 'una criatura abandona el área' },
    leave_reach: { subject: null, phrase: 'una criatura que puedas ver abandona tu alcance' },
    enter_reach: { subject: null, phrase: 'una criatura que puedas ver entra en tu alcance' },
    move_within_range: { subject: null, phrase: 'una criatura se mueve dentro del alcance' },
    area_moves_into_space: { subject: null, phrase: 'el área se mueve hacia el espacio de una criatura' },
    move_into_space: { subject: null, phrase: 'el área se mueve hacia el espacio de una criatura' },
};
const ROLL_NAMES: Record<string, string> = {
    attack: 'tirada de ataque', check: 'prueba de característica', abilityCheck: 'prueba de característica',
    save: 'tirada de salvación', savingThrow: 'tirada de salvación', dmg: 'tirada de daño',
    trigger: 'tirada desencadenante', roll: 'tirada',
};
const ROLL_NAMES_PLURAL: Record<string, string> = {
    attack: 'tiradas de ataque', check: 'pruebas de característica', abilityCheck: 'pruebas de característica',
    save: 'tiradas de salvación', savingThrow: 'tiradas de salvación', dmg: 'tiradas de daño',
    trigger: 'tiradas desencadenantes', roll: 'tiradas',
};
const FILTER_NOUNS: Record<string, [string, string]> = {
    creature: ['criatura', 'criaturas'], undead: ['Muerto Viviente', 'Muertos Vivientes'], beast: ['bestia', 'bestias'],
    humanoid: ['humanoide', 'humanoides'], fiend: ['inmunda', 'inmundas'], celestial: ['celestial', 'celestiales'],
    fey: ['hada', 'hadas'], elemental: ['elemental', 'elementales'], dragon: ['dragón', 'dragones'],
    monstrosity: ['monstruosidad', 'monstruosidades'], construct: ['autómata', 'autómatas'],
    aberration: ['aberración', 'aberraciones'], plant: ['planta', 'plantas'], giant: ['gigante', 'gigantes'],
    enemy: ['enemigo', 'enemigos'], ally: ['aliado', 'aliados'], target: ['objetivo', 'objetivos'],
};
/** Whole-phrase filter translations: [singular, plural] (plural omitted = same). */
const FILTER_PHRASES: Record<string, [string, string?]> = {
    'creatures of your choice': ['criatura que elijas', 'criaturas que elijas'],
    'creature of your choice': ['criatura que elijas', 'criaturas que elijas'],
    'prone creature': ['criatura Derribada', 'criaturas Derribadas'],
    'prone creatures': ['criatura Derribada', 'criaturas Derribadas'],
    'self or creature': ['criatura (o tú mismo)'],
    'creature or self': ['criatura (o tú mismo)'],
    'large or smaller creature other than you': ['criatura Grande o más pequeña que no seas tú'],
    'large or smaller creature': ['criatura Grande o más pequeña'],
    'creature no more than one size larger than you': ['criatura como máximo una categoría de tamaño mayor que tú'],
    'bloodied creatures': ['criatura Malherida', 'criaturas Malheridas'],
    'bloodied creature': ['criatura Malherida', 'criaturas Malheridas'],
    'creature of your choice in the area': ['criatura que elijas en el área', 'criaturas que elijas en el área'],
    'creature grappled by you': ['criatura que tengas agarrada', 'criaturas que tengas agarradas'],
    'creature you have grappled': ['criatura que tengas agarrada', 'criaturas que tengas agarradas'],
    'creature the insect can see': ['criatura que el insecto pueda ver', 'criaturas que el insecto pueda ver'],
    'creature with 0 hit points': ['criatura con 0 Puntos de Golpe', 'criaturas con 0 Puntos de Golpe'],
    'falling creature': ['criatura que caiga', 'criaturas que caigan'],
    'willing creature': ['criatura voluntaria', 'criaturas voluntarias'],
    'undead creature': ['criatura Muerta Viviente', 'criaturas Muertas Vivientes'],
    steeldefender: ['Defensor de Acero'],
    reanimatedcompanion: ['Compañero Reanimado'],
    primalcompanion: ['Compañero Primigenio'],
    allies: ['aliado', 'aliados'],
    familiar: ['familiar'],
};

/** Exact-match translation of an English fragment (set per render from the IR; the renderer is synchronous). */
let phrases: Record<string, string> = {};
const clean = (text: string | null | undefined): string => {
    if (!text || typeof text !== 'string') return text || '';
    return phrases[text] ?? text;
};

/** "y" before an i sound is "e", "o" before an o sound is "u" ("Hechizado e Incapacitado", "siete u ocho"). */
const euphony = (s: string): string => s
    .replace(/(?<!\p{L})y (?=[_*]*[hH]?[iíIÍ](?![aeou]))/gu, 'e ')
    .replace(/(?<!\p{L})o (?=[_*]*[hH]?[oóOÓ])/gu, 'u ');

const dice = (d: Parameters<typeof diceText>[0]) => diceText(d, 'mín');
/** Translated text of a free-text field, falling back to the exact-phrase table. */
const tx = (t: Text): string => t.tr ?? clean(t.text);

/** "a, b o c" (no serial comma in Spanish). */
function listJoin(list: string[], conj = 'o'): string {
    if (list.length <= 1) return list[0] ?? '';
    if (list.length === 2) return `${list[0]} ${conj} ${list[1]}`;
    return `${list.slice(0, -1).join(', ')} ${conj} ${list[list.length - 1]}`;
}

// --- Small phrase helpers ----------------------------------------------------------------

export function formatDistanceEs(distStr: string): string {
    if (!distStr) return '';
    let str = String(distStr).trim().replace(/\.+$/, '');
    str = str.replace(/\bft\.?/gi, 'pies');
    if (/^5\s*(feet|foot|pies)$/i.test(str)) return 'alcance de 5 pies';
    if (/^10\s*(feet|foot|pies)$/i.test(str)) return 'alcance de 10 pies';
    if (/^touch$/i.test(str) || /^toque$/i.test(str)) return 'alcance de Toque';
    if (/^self$/i.test(str) || /^personal$/i.test(str)) return 'alcance Personal';
    return str
        .replace(/\breach\s*/gi, 'alcance de ')
        .replace(/\brange\s*/gi, 'alcance de ')
        .replace(/\bor\b/gi, 'o')
        .replace(/\bunlimited\b/gi, 'ilimitado')
        .replace(/\bmiles\b/gi, 'millas')
        .replace(/\bmile\b/gi, 'milla')
        .replace(/\bfeet\b/gi, 'pies')
        .replace(/\bfoot\b/gi, 'pie');
}
const stripRange = (s: string) => s.replace(/^(alcance|reach|range)\s*(de\s*)?/i, '').trim();

function damageType(types: string[]): string {
    const out = types.map(s => {
        if (!s || s === 'damage') return '';
        const lower = s.toLowerCase();
        if (lower === 'same type' || lower === 'same') return 'del mismo tipo';
        return DAMAGE_TYPES_ES[lower] || lower;
    }).filter(Boolean);
    return listJoin(out);
}

function filterText(filter: string[] | null, plural: boolean): string {
    if (!filter || filter.length === 0) return plural ? 'criaturas' : 'criatura';
    return filter.map(s => {
        const lower = String(s).trim().toLowerCase();
        const phrase = FILTER_PHRASES[lower];
        if (phrase) return plural && phrase[1] ? phrase[1] : phrase[0];
        const noun = FILTER_NOUNS[lower];
        if (noun) return noun[plural ? 1 : 0];
        if (plural) return lower.endsWith('s') ? lower : `${lower}s`;
        return lower;
    }).join(' o ');
}

function indefiniteArticle(noun: string): string {
    if (!noun) return 'un';
    const lower = noun.trim().toLowerCase();
    const fem = ['criatura', 'planta', 'bestia', 'monstruosidad', 'aberración', 'hada', 'inmunda', 'esfera', 'línea', 'emanación'];
    return fem.some(w => lower.startsWith(w)) ? 'una' : 'un';
}

function aoePhrase(shapeKey: string, size: string): string {
    const raw = String(shapeKey || 'sphere').toLowerCase();
    const shape = SHAPES_ES[raw] || raw;
    const article = ['sphere', 'line', 'emanation'].includes(raw) ? 'una' : 'un';
    if (['line', 'wall', 'cube', 'square', 'cone', 'emanation'].includes(raw)) return `${article} ${shape} de ${size} pies`;
    return `${article} ${shape} de ${size} pies de radio`;
}

/** A Cone, a Cube or a Line starts at its origin; the other areas are centered on theirs. */
const isDirected = (shape: string): boolean => /^(line|cone|cube)$/i.test(shape);

const OTHER_SUBJECTS_ES: Record<string, string> = { creature: 'una criatura', ally: 'un aliado', enemy: 'un enemigo' };

/** "un ataque cuerpo a cuerpo": the attack an event is about, from its `attackFilter`. */
function attackQualifierEs(af: { classification?: string; type?: string } | null | undefined, wf: WeaponFilter = null): string {
    if (af?.type === 'weaponOrUnarmed' || af?.type === 'unarmed') return '';
    const eff = af || wf ? { classification: af?.classification ?? wf?.classification, type: af?.type ?? (wf ? 'weapon' : undefined) } : null;
    if (!eff) return '';
    const classEs = eff.classification === 'ranged' ? 'a distancia' : eff.classification === 'melee' || eff.classification === 'finesse' ? 'cuerpo a cuerpo' : eff.classification;
    const typeEs = eff.type === 'weapon' ? 'de arma' : eff.type === 'spell' ? 'de conjuro' : eff.type;
    const kind = wf?.weaponType ? ` ${WEAPON_TYPES_ES[wf.weaponType.toLowerCase()] ?? wf.weaponType.toLowerCase()}` : '';
    if (typeEs && classEs) return `de ${eff.type === 'weapon' ? 'arma' : 'conjuro'} ${classEs}${kind}`;
    return `${classEs || typeEs || ''}${kind}`;
}
type WeaponFilter = { weaponType?: string; classification?: string } | null;
const WEAPON_TYPES_ES: Record<string, string> = { simple: 'simple', martial: 'marcial' };
const asArr = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const SKILL_NAMES_ES = termMap('es', 'skills');

/** The check a trigger is about, from its `checkFilter`: "prueba de característica" / "prueba de Destreza (Sigilo)". */
function checkNounEs(f: { ability?: string | string[]; skill?: string | string[] } | null): string {
    const abilities = asArr(f?.ability).map(a => ABILITY_NAMES_ES[String(a).toLowerCase()] || capitalize(String(a)));
    const skills = asArr(f?.skill).map(s => SKILL_NAMES_ES[String(s)] || capitalize(String(s)));
    if (abilities.length === 0 && skills.length === 0) return 'prueba de característica';
    if (abilities.length === 1 && skills.length > 0) return `prueba de ${abilities[0]} (${skills.join(' o ')})`;
    return `prueba de ${[...abilities, ...skills].join(' o ')}`;
}

/** The damage a trigger is about, from its `damageFilter`: "daño" / "daño de fuego" / "daño de un ataque cuerpo a cuerpo". */
function damageNounEs(f: { damageType?: string | string[]; classification?: string } | null): string {
    const types = asArr(f?.damageType).map(s => DAMAGE_TYPES_ES[String(s).toLowerCase()] || String(s).toLowerCase());
    const cls = f?.classification;
    const from = !cls ? '' : cls === 'spell' ? ' de un conjuro' : ` de un ataque ${cls === 'ranged' ? 'a distancia' : 'cuerpo a cuerpo'}`;
    return `daño${types.length > 0 ? ` ${types.join(' o ')}` : ''}${from}`;
}

/** An event performed by somebody else (`subject: creature|ally|enemy`); attacks are aimed at you. */
function otherSubjectPhraseEs(e: string, who: string, atk: string, t: Extract<Trigger, { kind: 'events' }>): string | null {
    const sfx = t.saveFilter?.text ? ` ${tx(t.saveFilter.text)}` : '';
    const within = t.range ? ` a ${t.range} pies` : '';
    const table: Record<string, string> = {
        make_attack: `${who}${within} realiza ${atk}`,
        hit_with_attack: `${who} te impacta con ${atk}`,
        miss_with_attack: `${who} te falla con ${atk}`,
        be_hit: `${who}${within} recibe un impacto de ${atk}`,
        take_damage: `${who}${within} recibe ${damageNounEs(t.damageFilter)}`,
        make_save: `${who} hace una tirada de salvación${sfx}`,
        fail_save: `${who} falla una tirada de salvación${sfx}`,
        make_check: `${who} hace una ${checkNounEs(t.checkFilter)}`,
        fail_check: `${who} falla una ${checkNounEs(t.checkFilter)}`,
        roll_initiative: `${who} tira iniciativa`,
        roll_damage: `${who} tira el ${damageNounEs(t.damageFilter)}`,
        land_crit: `${who} consigue un impacto crítico`,
        cast_spell: `${who}${within} lanza un conjuro`,
        take_action: t.actionFilter ? `${who} realiza la acción de ${ACTION_NAMES_ES[t.actionFilter] ?? t.actionFilter}` : `${who} realiza una acción`,
    };
    return table[e] ?? null;
}

/** Two events of the same creature share it: "una criatura entra en el área o empieza su turno allí". */
function joinEvents(events: string[]): string {
    const who = events.length === 2 ? events[0].match(/^(una criatura (que puedas ver )?|tú o una criatura (que puedas ver|a \d+ pies) falláis |haces )/)?.[0] : undefined;
    return who && events[1].startsWith(who) ? `${events[0]} o ${events[1].slice(who.length)}` : listJoin(events);
}

export function formatTrigger(trigger: Trigger | null): string {
    if (!trigger) return '';
    if (trigger.kind === 'text') return tx(trigger.text);
    const phrases: string[] = [];
    for (const e of trigger.events) {
        const entry = TRIGGER_EVENT_PHRASES_ES[e];
        if (!entry) { phrases.push(String(e).replace(/_/g, ' ')); continue; }
        const q = attackQualifierEs(trigger.attackFilter, trigger.weaponFilter);
        const who = trigger.subject ? OTHER_SUBJECTS_ES[trigger.subject] : undefined;
        const other = who ? otherSubjectPhraseEs(e, who, q ? `un ataque ${q}` : 'un ataque', trigger) : null;
        if (other) { phrases.push(other); continue; }
        let phrase = entry.phrase;
        if (e === 'take_action' && trigger.actionFilter) phrase = `realizas la acción de ${ACTION_NAMES_ES[trigger.actionFilter] ?? trigger.actionFilter}`;
        if (e === 'hit_with_attack' && trigger.attackFilter?.type === 'unarmed') phrase = 'impactas a una criatura con un Ataque sin Armas';
        if (e === 'hit_with_attack' && trigger.attackFilter?.type === 'weaponOrUnarmed') {
            const c = trigger.attackFilter.classification;
            const wt = trigger.weaponFilter?.weaponType;
            phrase = `impactas a una criatura con un arma${c === 'melee' || c === 'finesse' ? ' cuerpo a cuerpo' : c === 'ranged' ? ' a distancia' : ''}${wt ? ` ${WEAPON_TYPES_ES[wt.toLowerCase()] ?? wt.toLowerCase()}` : ''} o Ataque sin Armas`;
        }
        if (e === 'take_damage') phrase = `${trigger.subject === 'creature' ? 'una criatura recibe' : 'recibes'} ${damageNounEs(trigger.damageFilter)}`;
        if (e === 'roll_damage') phrase = `tiras el ${damageNounEs(trigger.damageFilter)}`;
        if (e === 'make_check' || e === 'fail_check') phrase = phrase.replace('prueba de característica', checkNounEs(trigger.checkFilter));
        if (entry.subject) phrase = `${trigger.range ? `tú o una criatura a ${trigger.range} pies` : entry.subject} ${phrase.replace(/^falla\b/, 'falláis')}`;
        const af = trigger.attackFilter?.type === 'weaponOrUnarmed' || trigger.attackFilter?.type === 'unarmed' ? null
            : (trigger.attackFilter || trigger.weaponFilter)
                ? { classification: trigger.attackFilter?.classification ?? trigger.weaponFilter?.classification, type: trigger.attackFilter?.type ?? (trigger.weaponFilter ? 'weapon' : undefined) }
                : null;
        if (af) {
            const { classification, type } = af;
            const classEs = classification === 'ranged' ? 'a distancia' : classification === 'melee' || classification === 'finesse' ? 'cuerpo a cuerpo' : classification;
            const typeEs = type === 'weapon' ? 'de arma' : type === 'spell' ? 'de conjuro' : type;
            let qualifier = '';
            if (typeEs && classEs) qualifier = `de ${type === 'weapon' ? 'arma' : 'conjuro'} ${classEs}`;
            else if (classEs) qualifier = classEs;
            else if (typeEs) qualifier = typeEs;
            if (qualifier && trigger.weaponFilter?.weaponType) qualifier += ` ${WEAPON_TYPES_ES[trigger.weaponFilter.weaponType.toLowerCase()] ?? trigger.weaponFilter.weaponType.toLowerCase()}`;
            if (qualifier) {
                if (phrase.includes('impactas a una criatura con un ataque')) {
                    phrase = phrase.replace('impactas a una criatura con un ataque', `impactas a una criatura con un ataque ${qualifier}`);
                } else if (phrase.includes('fallas con un ataque') || phrase.includes('fallas un ataque')) {
                    phrase = phrase.replace(/fallas (con )?un ataque/, `fallas con un ataque ${qualifier}`);
                } else if (phrase.includes('haces un ataque')) {
                    phrase = phrase.replace('haces un ataque', `haces un ataque ${qualifier}`);
                } else if (phrase.includes('recibes un impacto de un ataque')) {
                    phrase = phrase.replace('recibes un impacto de un ataque', `recibes un impacto de un ataque ${qualifier}`);
                }
            }
        }
        const sf = trigger.spellFilter;
        if (sf && e === 'cast_spell') {
            if (sf.name) {
                phrase = `lanzas ${sf.nameRef?.tr ?? ({ divineSmite: 'Castigo divino' } as Record<string, string>)[sf.name] ?? sf.nameRef?.en ?? sf.name}`;
            } else if (sf.school) {
                const schoolMap: Record<string, string> = {
                    abjuration: 'Abjuración', conjuration: 'Conjuración', divination: 'Adivinación',
                    enchantment: 'Encantamiento', evocation: 'Evocación', illusion: 'Ilusión',
                    necromancy: 'Nigromancia', transmutation: 'Transmutación',
                };
                const schools = (Array.isArray(sf.school) ? sf.school : [sf.school]).map(s => schoolMap[s.toLowerCase()] || capitalize(s));
                phrase = `lanzas un conjuro de ${schools.join(' o ')}${sf.level ? ` de nivel ${sf.level}` : ''}`;
            } else if (sf.level) phrase = `lanzas un conjuro de nivel ${sf.level}`;
        }
        const sv = trigger.saveFilter;
        if (sv?.ability && (e === 'fail_save' || e === 'make_save')) {
            const abilities = (Array.isArray(sv.ability) ? sv.ability : [sv.ability]).map(a => ABILITY_NAMES_ES[String(a).toLowerCase()] || capitalize(a));
            phrase = phrase.replace('tirada de salvación', `tirada de salvación de ${listJoin(abilities)}`);
        }
        if (sv?.text && (e === 'fail_save' || e === 'make_save')) phrase += ` ${tx(sv.text)}`;
        phrases.push(phrase);
    }
    if (phrases.length === 0) return '';
    const raging = trigger.whileState === 'raging';
    const lead = `${raging ? 'Mientras estés en Furia, ' : ''}${trigger.frequency === 'oncePerTurn' ? (raging ? 'una vez por turno, ' : 'Una vez por turno, ') : ''}`;
    return `${lead}${lead ? 'cuando' : 'Cuando'} ${joinEvents(phrases)}`;
}

/** The prompt of a choice mechanic ("Elige una de las siguientes opciones:"). */
function choicePromptEs(p: ChoicePromptIR): string {
    if (p.kind === 'chooseOne') return 'Elige una de las siguientes opciones:';
    if (p.kind === 'transformation') return 'Elige una de las siguientes transformaciones:';
    return `Tira ${p.dice} para determinar el efecto:`;
}

function formatRepeat(action: string | null, pattern: string | undefined): string {
    if (!action) return '';
    const noun = action === 'bonus_action' ? 'una Acción Adicional' : action === 'free_action' ? 'una Acción Gratuita'
        : action === 'reaction' ? 'una Reacción' : 'una Acción';
    const what = pattern === 'attack' ? 'repetir el ataque'
        : pattern === 'save' ? 'mover el efecto y repetir la tirada de salvación' : 'repetir el efecto';
    return ` _Repetir:_ En turnos posteriores, puedes realizar ${noun} para ${what}.`;
}

function formatTargetText(t: Target | null, formattedRange: string, isAttack: boolean, subjectEs: string): string {
    if (!t) return '';
    if (t.text) return `, ${tx(t.text)}`;
    const cleanRange = formattedRange.replace(/^(alcance|range|reach)\s*(de\s*)?/i, '').trim();
    const single = filterText(t.filter, false);
    const plural = filterText(t.filter, true);
    const art = indefiniteArticle(single);

    if (t.aoe) {
        const rawShape = t.aoe.shape.toLowerCase();
        const phrase = aoePhrase(rawShape, t.aoe.size);
        const centered = ['sphere', 'line', 'emanation'].includes(rawShape) ? 'centrada' : 'centrado';
        let rangePart = '';
        const lowerRange = cleanRange.toLowerCase();
        if (t.inherit === 'trigger' || t.inherit === 'prev_step') {
            rangePart = ` ${centered} en el objetivo`;
        } else if (lowerRange === 'personal' || lowerRange === 'self' || rawShape === 'emanation') {
            const noun = subjectEs === 'Tú' ? 'ti' : subjectEs.toLowerCase();
            rangePart = isDirected(rawShape) ? ` que se origina en ${noun}` : ` ${centered} en ${noun}`;
        } else if (cleanRange) {
            rangePart = ` ${centered} en un punto a ${cleanRange}`;
        }
        return `, cada ${single} en ${phrase}${rangePart}`;
    }
    if (t.inherit === 'trigger') return t.attackerTrigger ? ', el atacante' : ', el objetivo';
    if (t.inherit === 'prev_step') return '';

    const countRaw = t.count ?? '';
    const countNum = parseInt(countRaw, 10);
    if (t.type === 'multiple' || t.type === 'multi' || (!isNaN(countNum) && countNum > 1)) {
        // An attack roll already states its range, and a single target goes without saying.
        if (isAttack && countNum === 1 && !t.filter) return '';
        const rangePart = !isAttack && cleanRange && !/^(personal|self)$/i.test(cleanRange) ? ` a ${cleanRange}` : '';
        if (!countRaw || isNaN(countNum)) return `, ${plural} que elijas${rangePart}`;
        if (countNum === 1) return `, ${t.filter ? `${art} ${single}` : 'un objetivo'}${rangePart}`;
        const noun = t.filter ? plural : 'objetivos';
        return `, hasta ${countRaw} ${noun}${rangePart}`;
    }
    if (isAttack) return '';
    if (!cleanRange) return '';
    const lowerRange = cleanRange.toLowerCase();
    if (lowerRange === 'personal' || lowerRange === 'self') return '';
    if (lowerRange === 'toque' || lowerRange === 'touch') return `, ${art} ${single} que toques`;
    return `, ${art} ${single} a ${cleanRange}`;
}

// --- Payloads ------------------------------------------------------------------------------

const TURN_PHRASES: Record<string, string> = {
    end_of_next_turn: ' hasta el final del siguiente turno',
    end_of_your_next_turn: ' hasta el final de tu siguiente turno',
    end_of_its_next_turn: ' hasta el final de su siguiente turno',
    start_of_your_next_turn: ' hasta el inicio de tu siguiente turno',
    start_of_its_next_turn: ' hasta el inicio de su siguiente turno',
};

function endPhrase(end: EndRule | null, map: Record<string, string>): string {
    if (!end) return '';
    if (end.kind === 'text') return ` (${tx(end.text)})`;
    return map[end.code] ?? ` (${clean(end.evaluated)})`;
}

function conditionEnd(end: EndRule | null): string {
    if (!end) return '';
    if (end.kind === 'text') return ` (${tx(end.text)})`;
    let actionCheck = ' (CD de escape)';
    if (end.code === 'action_check') {
        const dc = end.dc.replace(/^CD\s*/i, '').replace(/^DC\s*/i, '').trim();
        actionCheck = dc && !dc.includes('$') ? ` (CD de escape ${dc})` : ' (CD de escape)';
    }
    return ({
        take_damage: ' (termina si el objetivo recibe daño)',
        repeat_save_on_damage: ' (repite la tirada de salvación cada vez que recibe daño)',
        action_check: actionCheck,
        turn_repeat_save: ' (repite la tirada de salvación al final de cada uno de sus turnos)',
        end_of_its_next_turn: ' hasta el final de su siguiente turno',
        end_of_your_next_turn: ' hasta el final de tu siguiente turno',
        start_of_your_next_turn: ' hasta el inicio de tu siguiente turno',
        end_of_next_turn: ' hasta el final del siguiente turno',
        break_line_of_sight: ' (repite la tirada de salvación si el objetivo rompe la línea de visión)',
        '1_minute': ' durante 1 minuto',
    } as Record<string, string>)[end.code] ?? ` (${clean(end.evaluated)})`;
}

const condName = (c: string) => CONDITIONS_ES[c.toLowerCase()] || capitalize(c);

/** " hasta el final de ..." as a deadline: " antes del final de ...". */
const beforeEnd = (endStr: string): string => endStr.replace(/^ hasta el /, ' antes del ');

function rollModifier(p: Extract<Payload, { kind: 'rollModifier' }>, ctx: ClauseCtx): string {
    if (p.text) return tx(p.text);
    if (p.spec) return rollModifierSpecEs(p.spec, ctx);
    const mod = p.modifier;
    const endStr = endPhrase(p.end, TURN_PHRASES);
    const you = ctx.subject.you;
    const self = ctx.targetSelf;
    const pronoun = self ? (you ? 'ti' : ctx.subject.es.toLowerCase()) : 'el objetivo';
    const possessive = self ? (you ? 'tu' : 'su') : 'su';
    const rolls = p.rolls;
    const generic = rolls.length === 0 || (rolls.length === 1 && rolls[0].raw === 'roll' && !p.hasTargetRolls);
    const list = () => listJoin(rolls.map(r => ROLL_NAMES_PLURAL[r.ev] || r.ev), ctx.hasTrigger ? 'o' : 'y').replace(/^/, 'las ');
    const single = () => {
        if (rolls[0].ev === 'initiative') return 'la iniciativa';
        const label = ROLL_NAMES[rolls[0].ev] || rolls[0].ev;
        return ctx.hasTrigger ? `la ${label}` : `${possessive} siguiente ${label}`;
    };
    if (p.yoursAgainstTarget && p.nextOnly) return `tienes Ventaja en tu siguiente tirada de ataque contra el objetivo${beforeEnd(endStr)}`;
    if (mod === 'advantage') {
        if (p.saveAbilities) {
            const abils = p.saveAbilities.map(a => ABILITY_NAMES_ES[a.toLowerCase()] || capitalize(a));
            return `tiene Ventaja en tiradas de salvación de ${listJoin(abils, 'y')}${endStr}`;
        }
        if (p.saveText) return `tiene Ventaja en tiradas de salvación ${tx(p.saveText)}${endStr}`;
    }
    if (mod === 'advantage' || mod === 'disadvantage') {
        const word = mod === 'advantage' ? 'Ventaja' : 'Desventaja';
        if (generic) return `tiene ${word} en la tirada${endStr}`;
        if (rolls.length > 1) return `tiene ${word} en ${list()}${endStr}`;
        return `tiene ${word} en ${single()}${endStr}`;
    }
    if (mod === 'reroll') {
        if (generic) return `vuelve a tirar la tirada${endStr}`;
        return `vuelve a tirar la ${rolls.map(r => ROLL_NAMES[r.ev] || r.ev).join(' o ')}${endStr}`;
    }
    if (mod === 'attacksAgainstAdvantage' && p.nextOnly) return `la siguiente tirada de ataque contra ${pronoun}${beforeEnd(endStr)} tiene Ventaja`;
    if (mod === 'attacksAgainstAdvantage') return `las tiradas de ataque contra ${pronoun} tienen Ventaja${endStr}`;
    if (mod === 'attacksAgainstDisadvantage') return `las tiradas de ataque contra ${pronoun} tienen Desventaja${endStr}`;
    const formula = dice(p.dice);
    if (mod === 'add' || mod === 'subtract') {
        const verb = mod === 'add' ? `añade ${formula} a` : `resta ${formula} de`;
        if (generic) return `${verb} la tirada${endStr}`;
        if (rolls.length > 1) return `${verb} ${list()}${endStr}`;
        return `${verb} ${single()}${endStr}`;
    }
    return '';
}

function statModifier(p: Extract<Payload, { kind: 'statModifier' }>, own: boolean): string {
    const stat = p.stat;
    const statName = STAT_NAMES_ES[stat] || capitalize(stat);
    const rawVal = clean(p.value);
    const num = Number(rawVal);
    const isNeg = !isNaN(num) && num < 0;
    const abs = !isNaN(num) ? Math.abs(num) : rawVal;
    const speedSuffix = stat === 'speed' ? ' pies' : '';
    const endStr = endPhrase(p.end, TURN_PHRASES);
    const suffix = p.text ? ` ${tx(p.text)}` : '';
    if (stat === 'flyspeed') return `gana una Velocidad de Vuelo de ${rawVal} pies${p.hover ? ' (levitar)' : ''}${suffix}${endStr}`;
    const named: Record<string, string> = { swimspeed: 'Velocidad de Nado', climbspeed: 'Velocidad de Escalada', burrowspeed: 'Velocidad de Excavación' };
    if (named[stat]) return `gana una ${named[stat]} de ${rawVal} pies${suffix}${endStr}`;
    if (['darkvision', 'blindsight', 'truesight', 'tremorsense'].includes(stat)) {
        return `gana ${STAT_NAMES_ES[stat]} con un alcance de ${rawVal} pies${suffix}${endStr}`;
    }
    if (p.operation === 'set') {
        const val = p.abilityMod ? `${rawVal} más su modificador de ${ABILITY_NAMES_ES[p.abilityMod] || capitalize(p.abilityMod)}` : rawVal;
        return `su ${statName} base pasa a ser ${val}${speedSuffix}${endStr}`;
    }
    if (p.factor !== null && V2_STATS_ES[stat]) {
        const word = p.factor === 0.5 ? 'reducida a la mitad' : p.factor === 2 ? 'duplicada' : `multiplicada por ${p.factor}`;
        return `ve su ${V2_STATS_ES[stat]} ${word}${endStr}`;
    }
    if (V2_STATS_ES[stat]) {
        return p.operation === 'subtract' || isNeg
            ? `ve su ${V2_STATS_ES[stat]} reducida en ${abs} pies${endStr}` : `ve su ${V2_STATS_ES[stat]} aumentada en ${abs} pies${endStr}`;
    }
    if (p.operation === 'subtract' || isNeg) return stat === 'ac' ? `ve su CA reducida en ${abs}${endStr}` : `su ${statName} se reduce en ${abs}${speedSuffix}${endStr}`;
    if (stat === 'speed') return `gana un bonificador de +${abs} pies a ${own ? 'tu' : 'su'} ${statName}${endStr}`;
    return `gana un bonificador de +${abs} a ${own ? 'tu' : 'su'}${stat === 'saves' ? 's' : ''} ${statName}${speedSuffix}${endStr}`;
}

const DAMAGE_NOUNS_ES = termMap('es', 'damageTypes');
const V2_STATS_ES: Record<string, string> = { speed: 'Velocidad', jump: 'distancia de salto', reach: 'alcance' };

/** Damage with a timing or marked extra (schema v2). */
function timedDamageEs(p: Extract<Payload, { kind: 'damage' }>, you: boolean): string {
    const d = dice(p.dice);
    const type = damageType(p.types);
    const body = `${d} de daño${type ? ` ${type}` : ''}${p.extra ? ' adicional' : ''}`;
    const tm = p.timing;
    if (!tm) return body;
    if (tm.at === 'onHit') {
        return tm.oncePerTurn ? `una vez por turno, ${you ? 'infliges' : 'inflige'} ${body}` : `tus ataques infligen ${body} al objetivo`;
    }
    const when = tm.at === 'startOfTurn' ? 'al inicio' : 'al final';
    const turns = tm.recurring ? 'de cada uno de sus turnos' : tm.next ? 'de su siguiente turno' : 'de su turno';
    return `el objetivo recibe ${body} ${when} ${turns}`;
}

function lightClauseEs(p: Extract<Payload, { kind: 'light' }>, you: boolean): string {
    const verb = you ? 'emites' : 'emite';
    if (p.bright !== null && p.dim !== null) return `${verb} Luz Brillante en un radio de ${p.bright} pies y Luz Tenue ${p.dim} pies más allá`;
    if (p.bright !== null) return `${verb} Luz Brillante en un radio de ${p.bright} pies`;
    return `${verb} Luz Tenue en un radio de ${p.dim ?? '0'} pies`;
}

function senseClauseEs(p: Extract<Payload, { kind: 'sense' }>): string {
    switch (p.sense) {
        case 'telepathy': return `ganas telepatía para contactar simultáneamente con ${!p.count || p.count === '1' ? 'una criatura' : `hasta ${p.count} criaturas`}${p.range ? ` a ${p.range} pies` : ''}`;
        case 'knowLocation': return 'conoces la ubicación del objetivo';
        default: return 'percibes a través de los sentidos del objetivo';
    }
}

// --- Structured roll modifiers, damage reduction, restrictions (schema v2) ------------------------

const abilityNameEs = (a: string): string => ABILITY_NAMES_ES[a.toLowerCase()] ?? capitalize(a);
const skillNameEs = (s: string): string => SKILL_NAMES_ES[s] ?? capitalize(s);

/** "Fuerza", "Destreza (Sigilo)", "Historia, Perspicacia o Investigación": what follows "prueba de". */
function checkHeadEs(r: RollSel, conj: string): string {
    const ability = listJoin(r.ability.map(abilityNameEs), conj);
    const skills = listJoin(r.skill.map(skillNameEs), conj);
    if (skills) return ability ? `${ability} (${skills})` : skills;
    return ability || 'característica';
}

/** One roll without article: "tirada de ataque" / "tiradas de ataque basadas en Fuerza". */
function rollItemEs(r: RollSel, plural: boolean): string {
    const conj = plural ? 'y' : 'o';
    const ability = listJoin(r.ability.map(abilityNameEs), conj);
    const s = plural ? 's' : '';
    switch (r.kind) {
        case 'attack': return `tirada${s} de ataque${ability ? ` basada${s} en ${ability}` : ''}`;
        case 'damage': return `tirada${s} de daño${ability ? ` basada${s} en ${ability}` : ''}`;
        case 'd20Test': return `Prueba${s} de d20`;
        case 'initiative': return `tirada${s} de iniciativa`;
        case 'save': return `tirada${s} de salvación${ability ? ` de ${ability}` : ''}`;
        default: return `prueba${s} de ${checkHeadEs(r, conj)}`;
    }
}

/** "una prueba de Destreza (Sigilo) o una tirada de iniciativa" / "las tiradas de ataque y las tiradas de salvación". */
function rollsPhraseEs(rolls: RollSel[], plural: boolean, withArticle: boolean): string {
    if (rolls.length === 0) return 'la tirada';
    if (rolls.length === 1 && rolls[0].kind === 'initiative' && !plural) return 'la iniciativa';
    if (plural && rolls.length > 1 && rolls.every(r => r.kind === 'check')) {
        return `las pruebas de ${rolls.map(r => checkHeadEs(r, 'y')).join(' y de ')}`;
    }
    const items = rolls.map(r => rollItemEs(r, plural));
    if (plural) return listJoin(items.map(i => `las ${i}`), 'y');
    return listJoin(items.map(i => (withArticle ? `una ${i}` : i)), 'o');
}

/** Roll modifier in the shared clause form (`tiene Ventaja en ...`, `añade ... a ...`) the list formatter conjugates. */
function rollModifierSpecEs(s: RollModSpec, ctx: ClauseCtx): string {
    const you = ctx.subject.you;
    const self = ctx.targetSelf;
    const pronoun = self ? (you ? 'ti' : ctx.subject.es.toLowerCase()) : 'el objetivo';
    const possessive = self && you ? 'tu' : 'su';
    if (s.who === 'attackersAgainst' && (s.mode === 'bonus' || s.mode === 'penalty')) {
        return `las tiradas de ataque contra ${pronoun} ${s.mode === 'bonus' ? 'aumentan' : 'se reducen'} en ${dice(s.dice)}`;
    }
    if (s.mode === 'bonus' || s.mode === 'penalty') {
        const formula = dice(s.dice).replace(/^\+/, '');
        const target = s.scope === 'next' ? `${possessive} siguiente ${rollsPhraseEs(s.rolls, false, false)}`
            : rollsPhraseEs(s.rolls, s.scope === 'all', true);
        return s.mode === 'bonus' ? `añade ${formula} a ${target}` : `resta ${formula} de ${target}`;
    }
    if (s.mode === 'floor' || s.mode === 'reroll') {
        const on = s.rolls.length > 0 ? ` en ${rollsPhraseEs(s.rolls, true, false)}` : '';
        const v = s.dice?.text ?? null;
        if (s.mode === 'floor') {
            if (v === null) return `trata una tirada baja de d20 como un número mayor${on}`;
            const n = Number(v);
            return isNaN(n) ? `trata una tirada de d20 inferior a ${v} como ${v}${on}` : `trata una tirada de d20 de ${n - 1} o menos como un ${v}${on}`;
        }
        return `vuelve a tirar el d20${on}${v !== null ? ` cuando muestra ${v} o menos` : ''}, usando el nuevo resultado`;
    }
    const word = s.mode === 'advantage' ? 'Ventaja' : 'Desventaja';
    if (s.who === 'attackersAgainst') return `las tiradas de ataque contra ${pronoun} tienen ${word}`;
    const rolls = s.scope === 'next' ? `${possessive} siguiente ${rollsPhraseEs(s.rolls, false, false)}` : rollsPhraseEs(s.rolls, true, false);
    const against = s.attackTarget === 'you' ? ' contra ti' : s.attackTarget === 'othersThanYou' ? ' contra objetivos distintos de ti' : '';
    return `tiene ${word} en ${rolls}${against}`;
}

/** You shield somebody else: the reduction is yours, not the target's. */
const protects = (ctx: ClauseCtx): boolean => ctx.subject.you && !ctx.targetSelf;

function damageReductionSpecEs(s: ReductionSpec, you: boolean, protecting: boolean): string {
    if (protecting && s.amount !== null && s.amount !== 'half') return `reduces el daño que recibe el objetivo en ${dice(s.amount)}`;
    if (s.amount === null) {
        const n = s.setHp ?? '1';
        return `${you ? 'pasas' : 'pasa'} a tener ${n} ${n === '1' ? 'Punto' : 'Puntos'} de Golpe en su lugar`;
    }
    const verb = you ? 'reduces' : 'reduce';
    if (s.amount === 'half') {
        return `${verb} a la mitad el daño del ataque${s.roundDown ? ' (redondeando hacia abajo)' : ''}${s.cancelsCriticalHit ? ', y si el ataque fue un Impacto Crítico, sus efectos de Impacto Crítico se cancelan' : ''}`;
    }
    const v = dice(s.amount);
    switch (s.source) {
        case 'triggering': return `${verb} el daño en ${v}`;
        case 'incomingAttack': return `${verb} el daño de ataque recibido en ${v}`;
        case 'fall': return `${verb} en ${v} cualquier daño por caída que recibas`;
        default: return `${verb} el daño recibido en ${v}`;
    }
}

function restrictionClauseEs(blocks: string[], ctx: ClauseCtx): string {
    const you = ctx.targetSelf && ctx.subject.you;
    const poss = you ? 'tu' : 'su';
    const verbs: Record<string, string> = {
        reactions: 'realizar Reacciones',
        opportunityAttacks: 'realizar Ataques de Oportunidad',
        bonusAction: 'realizar Acciones Adicionales',
        actionOrBonusAction: `realizar acciones ni Acciones Adicionales en ${poss} turno`,
        bothActionAndBonusAction: `realizar a la vez una acción y una Acción Adicional en ${poss} turno`,
        regainHitPoints: 'recuperar Puntos de Golpe',
        benefitFromInvisible: 'beneficiarse de la condición de Invisible',
        benefitFromCover: 'beneficiarse de la Cobertura',
        lie: 'mentir a sabiendas',
        verbalSpells: 'lanzar conjuros con componentes Verbales',
    };
    const list = blocks.map(b => verbs[b] ?? b);
    return `${you ? 'no puedes' : 'no puede'} ${listJoin(list, 'ni')}`;
}

// --- Duration, action and cast clauses (schema v2) ---------------------------------------------

const DURATION_CODES_ES: Record<string, string> = {
    end_of_your_next_turn: 'hasta el final de tu siguiente turno',
    end_of_its_next_turn: 'hasta el final de su siguiente turno',
    end_of_next_turn: 'hasta el final del siguiente turno',
    start_of_your_next_turn: 'hasta el inicio de tu siguiente turno',
    start_of_its_next_turn: 'hasta el inicio de su siguiente turno',
    end_of_current_turn: 'hasta el final del turno actual',
    '1_minute': 'durante 1 minuto',
    take_damage: 'hasta que reciba daño',
    break_line_of_sight: 'hasta que rompa la línea de visión',
};
const WHILE_STATES_ES: Record<string, string> = { raging: 'mientras estés en Furia', concentrating: 'mientras te concentres', active: 'mientras esté activo', spellDuration: 'mientras dure el conjuro' };
const UNITS_ES: Record<string, [string, string]> = {
    turn: ['turno', 'turnos'], round: ['asalto', 'asaltos'], minute: ['minuto', 'minutos'], hour: ['hora', 'horas'], day: ['día', 'días'],
};

function durationPhrase(d: DurationIR): string {
    if (d.kind === 'code') return DURATION_CODES_ES[d.code] ?? d.code.replace(/_/g, ' ');
    if (d.kind === 'while') return WHILE_STATES_ES[d.state] ?? `mientras ${d.state}`;
    if (d.unit === 'turn' && d.amount === '1') return 'durante el turno';
    const u = UNITS_ES[d.unit] ?? [d.unit, d.unit];
    return `durante ${d.amount} ${d.amount === '1' ? u[0] : u[1]}`;
}

/** Attaches a duration to a clause: `while active` leads ("mientras esté activo, lanzas ..."), the others trail. */
function withDuration(clause: string, d: DurationIR | null | undefined): string {
    if (!d || !clause) return clause;
    const ph = durationPhrase(d);
    return d.kind === 'while' && d.state === 'active' ? `${ph}, ${clause}` : `${clause} ${ph}`;
}

const countWord = (c: string): string => (/^\d+$/.test(c.trim()) && Number(c) <= 10 ? NUM_WORDS_ES[Number(c)] : c);
const isOne = (c: string): boolean => c.trim() === '1';
const camel = (name: string): string => name.replace(/\s+(.)/g, (_m, c: string) => c.toUpperCase()).replace(/^./, c => c.toLowerCase());
const actionNamesEs = (list: string[]): string[] => list.map(a => ACTION_NAMES_ES[a] ?? a);

function actionSpec(s: ActionSpec, you: boolean): string {
    const verb = you ? 'realizas' : 'realiza';
    const count = s.count ?? '1';
    let body: string;
    if (s.attackName) {
        const noun = ATTACK_NOUNS_ES[camel(s.attackName)];
        const name = ATTACK_NAMES_ES[camel(s.attackName)] ?? s.attackName;
        body = noun ? `${countWord(count)} ${noun[isOne(count) ? 0 : 1]}` : `${countWord(count)} ${isOne(count) ? 'ataque' : 'ataques'} de ${name}`;
        body = `${verb} ${body}`;
    } else if (s.action === 'unarmedStrike') {
        body = `${verb} ${countWord(count)} ${isOne(count) ? 'Ataque' : 'Ataques'} sin Armas`;
    } else if (s.action === 'opportunityAttack') {
        body = `${verb} un Ataque de Oportunidad`;
    } else if (s.options) {
        body = `${verb} la acción de ${listJoin(actionNamesEs(s.options))}`;
    } else if (s.all) {
        const names = actionNamesEs(s.all);
        body = names.length === 2 ? `${verb} tanto la acción de ${names[0]} como la de ${names[1]}` : `${verb} las acciones de ${listJoin(names, 'y')}`;
    } else {
        body = `${verb} la acción de ${ACTION_NAMES_ES[s.action ?? ''] ?? s.action}`;
    }
    if (s.free) body += ' sin gastar acción';
    if (s.actor) {
        const act = body.replace(/^realizas? /, 'realice ');
        if (s.actor.id === 'target') return `${you ? 'haces que' : 'hace que'} el ${ACTORS_ES.target} realice ${act.replace(/^realice /, '')}`;
        if (s.actor.id === 'ally') return `${you ? 'haces que' : 'hace que'} un ${ACTORS_ES.ally} realice ${act.replace(/^realice /, '')}`;
        const name = s.actor.tr ?? ACTORS_ES[s.actor.id] ?? s.actor.en;
        return `${you ? 'ordenas a tu' : 'ordena a su'} ${name} que ${act}`;
    }
    return body;
}

const CASTING_TIMES_ES: Record<string, string> = { action: 'Acción', bonus_action: 'Acción Adicional', free_action: 'Acción Gratuita', reaction: 'Reacción' };

function castClause(p: Extract<Payload, { kind: 'cast' }>, you: boolean): string {
    let s = `${you ? 'lanzas' : 'lanza'} ${p.spell.tr ?? p.spell.en}`;
    if (p.castingTime) s += ` como ${CASTING_TIMES_ES[p.castingTime] ?? p.castingTime}`;
    if (p.noSlot && p.noMaterial) s += ' sin gastar un espacio de conjuro ni requerir componentes Materiales';
    else if (p.noSlot) s += ' sin gastar un espacio de conjuro';
    else if (p.noMaterial) s += ' sin requerir componentes Materiales';
    return s;
}

function formatPayload(p: Payload, ctx: ClauseCtx): string {
    const f = formatPayloadCore(p, ctx);
    return p.duration ? withDuration(f, p.duration) : f;
}

function formatPayloadCore(p: Payload, ctx: ClauseCtx): string {
    switch (p.kind) {
        case 'literal': return clean(p.text);
        case 'narrative': return lowerFirst(p.text).replace(/\.$/, '');
        case 'text': return lowerFirst(tx(p.text)).replace(/\.$/, '');
        case 'damage': {
            if (p.timing || p.extra) return timedDamageEs(p, ctx.subject.you);
            const d = dice(p.dice);
            const type = damageType(p.types);
            if (p.text) {
                const t = p.text.tr ?? clean(p.text.text.trim());
                return d && !t.includes(d) ? `${d} ${t}`.trim() : t;
            }
            return d ? `${d} de daño${type ? ` ${type}` : ''}` : 'daño';
        }
        case 'healing': {
            const label = p.temp ? 'Puntos de Golpe Temporales' : 'Puntos de Golpe';
            const d = dice(p.dice);
            return `${p.temp ? 'gana' : 'recupera'} ${d ? `${d} ${label}` : label}`;
        }
        case 'condition': {
            const cond = listJoin(p.conditions.map(condName), p.chooseOne ? 'o' : 'y');
            const several = p.conditions.length > 1 && !p.chooseOne;
            const base = cond.toLowerCase() === 'derribado' ? 'Derribado' : `${several ? 'las condiciones' : 'la condición'} de ${cond}`;
            const loc = p.location ? `, desterrado a ${tx(p.location)}` : '';
            const extra = p.text ? ` ${tx(p.text)}` : '';
            return `${base}${loc}${extra}${conditionEnd(p.end)}`;
        }
        case 'rollModifier': return rollModifier(p, ctx);
        case 'movement': {
            if (p.text) return tx(p.text);
            const dist = `${p.distance ?? '5'} pies`;
            if (p.forced) {
                if (p.direction === 'push') return `empujado hasta ${dist} de distancia`;
                if (p.direction === 'pull') return `atraído hasta ${dist} más cerca`;
                return `movido hasta ${dist}`;
            }
            return `${ctx.subject.you && ctx.targetSelf ? 'te mueves' : 'se mueve'} hasta ${dist}${p.provokes ? '' : ' sin provocar Ataques de Oportunidad'}`;
        }
        case 'statModifier': return statModifier(p, ctx.subject.you && ctx.targetSelf);
        case 'defense': {
            const label = p.defense === 'immunity' ? 'Inmunidad' : (p.defense === 'vulnerability' ? 'Vulnerabilidad' : 'Resistencia');
            const parts: string[] = [];
            if (p.all) {
                parts.push(p.except.length > 0
                    ? `a todos los tipos de daño excepto ${listJoin(p.except.map(t => DAMAGE_NOUNS_ES[t.toLowerCase()] ?? capitalize(t)), 'y')}` : 'a todo el daño');
            }
            if (p.damageTypes) {
                const dmg = listJoin(p.damageTypes.map(t => damageType([t])).filter(Boolean), 'y');
                if (dmg) parts.push(`al daño ${dmg}`);
            }
            if (p.conditions) {
                const c = p.conditions.map(condName);
                parts.push(`a ${c.length === 1 ? `la condición de ${c[0]}` : `las condiciones de ${listJoin(c, 'y')}`}`);
            }
            const endStr = endPhrase(p.end, TURN_PHRASES);
            if (parts.length === 0) return p.text ? tx(p.text) : '';
            return `gana ${label} ${parts.join(' y ')}${endStr}`;
        }
        case 'light': return lightClauseEs(p, ctx.subject.you && ctx.targetSelf);
        case 'sense': return senseClauseEs(p);
        case 'restriction': return p.text ? tx(p.text) : restrictionClauseEs(p.blocks, ctx);
        case 'damageReduction': {
            if (p.text) return tx(p.text);
            if (p.spec) return damageReductionSpecEs(p.spec, ctx.subject.you, protects(ctx));
            const val = p.dice ? dice(p.dice) : (p.flat ?? '');
            if (val && protects(ctx)) return `reduces el daño que recibe el objetivo en ${val}`;
            const dt = listJoin((p.damageTypes ?? []).map(t => damageType([t])).filter(Boolean));
            const typeStr = dt ? ` ${dt}` : '';
            if (p.halve) return `el daño${typeStr} recibido se reduce a la mitad`;
            return val ? `${ctx.subject.you ? 'reduces' : 'reduce'} el daño${typeStr} recibido en ${val}` : '';
        }
        case 'teleport': {
            const cleanDist = formatDistanceEs(p.distance);
            const dist = /pies$/i.test(cleanDist) ? cleanDist : `${cleanDist} pies`;
            const you = ctx.subject.you;
            const custom = p.text ? ` ${tx(p.text).trim()}` : (you ? ' a un espacio desocupado que puedas ver' : ' a un espacio desocupado que pueda ver');
            if (p.target === 'target') return `el objetivo es teletransportado hasta ${dist}${custom}`;
            return you ? `te teletransportas hasta ${dist}${custom}` : `se teletransporta hasta ${dist}${custom}`;
        }
        case 'conditionCleanse': {
            if (p.all) return 'termina todas las condiciones sobre el objetivo';
            const c = p.conditions.map(condName);
            if (c.length === 1) return `termina la condición de ${c[0]} sobre el objetivo`;
            return `terminar ${countWord(p.count ?? '1').replace(/^un$/, 'una')} ${isOne(p.count ?? '1') ? 'condición' : 'condiciones'} sobre el objetivo: ${listJoin(c)}`;
        }
        case 'cast': return p.text ? tx(p.text) : castClause(p, ctx.subject.you);
        case 'action': {
            if (p.text) return tx(p.text);
            if (p.spec) return actionSpec(p.spec, ctx.subject.you);
            const verb = ctx.subject.you ? 'realizas' : 'realiza';
            if (p.actionType === 'offHandAttack') return `${verb} un Ataque con la Mano Secundaria`;
            const noMod = p.noAbilityMod ? '. No añades tu modificador de característica al daño' : '';
            if (p.actionType === 'attack') {
                if (p.light) {
                    const names = [...new Set(p.weapons.map(w => `_${w.tr ?? w.name}_`))];
                    const list = names.length === 0 ? 'un arma Ligera' : listJoin(names);
                    return `${verb} un ataque con ${list}${noMod}`;
                }
                return `${verb} un ataque adicional con arma${noMod}`;
            }
            if (p.actionType === 'general') return `${verb} una acción adicional, excepto la acción de Magia`;
            return `${verb} una acción`;
        }
        case 'transform': return `${ctx.subject.you ? 'te transformas' : 'se transforma'} en ${listJoin(p.statblocks.map(n => n.tr ?? n.en)) || 'otra forma'}`;
        case 'summon': return `${ctx.subject.you ? 'invocas' : 'invoca'} a ${listJoin(p.statblocks.map(n => n.tr ?? n.en)) || 'una criatura'}`;
        case 'choice': {
            const lines = p.options.map(o => {
                const name = o.name && (o.name.tr !== null || o.name.raw) ? `**${o.name.tr ?? o.name.raw}**: ` : '';
                const body = o.text ? tx(o.text) : (o.payloads ? formatPayloadList(o.payloads, ctx) : '');
                return `> ${name}${trailingSentence(body)}`;
            }).join('\n\n');
            return `${p.text ? tx(p.text) : 'Elige una de las siguientes opciones:'}\n\n${lines}`;
        }
        default: return '';
    }
}

const THIRD_PERSON_ES: Record<string, string> = {
    ganar: 'gana', ganas: 'gana', gana: 'gana', añadir: 'añade', añades: 'añade', añade: 'añade',
    recibir: 'recibe', recibes: 'recibe', recibe: 'recibe', reducir: 'reduce', reduces: 'reduce', reduce: 'reduce',
    moverse: 'se mueve', 'te mueves': 'se mueve', 'se mueve': 'se mueve', lanzas: 'lanza', lanza: 'lanza',
    teletransportarse: 'se teletransporta', 'te teletransportas': 'se teletransporta', 'se teletransporta': 'se teletransporta',
    crear: 'crea', creas: 'crea', crea: 'crea', terminar: 'termina', terminas: 'termina', termina: 'termina',
    duplicar: 'duplica', duplicas: 'duplica', duplica: 'duplica', cambiar: 'cambia', cambias: 'cambia', cambia: 'cambia',
    elegir: 'elige', eliges: 'elige', elige: 'elige', dar: 'da', das: 'da', da: 'da',
    otorgar: 'otorga', otorgas: 'otorga', otorga: 'otorga', realizar: 'realiza', realizas: 'realiza', realiza: 'realiza',
    causar: 'causa', causas: 'causa', causa: 'causa', dejar: 'deja', dejas: 'deja', deja: 'deja',
    infligir: 'inflige', infliges: 'inflige', inflige: 'inflige', recuperar: 'recupera', recuperas: 'recupera', recupera: 'recupera',
    gastar: 'gasta', gastas: 'gasta', gasta: 'gasta', usar: 'usa', usas: 'usa', usa: 'usa',
    ignorar: 'ignora', ignoras: 'ignora', ignora: 'ignora', suprimir: 'suprime', suprimes: 'suprime', suprime: 'suprime',
    activar: 'activa', activas: 'activa', activa: 'activa', tener: 'tiene', tienes: 'tiene', tiene: 'tiene',
    pasar: 'pasa', pasas: 'pasa', pasa: 'pasa',
};
const THIRD_PERSON_RE = new RegExp(`^(${Object.keys(THIRD_PERSON_ES).sort((a, b) => b.length - a.length).join('|')})\\b`, 'i');
const conjugateToThirdPerson = (body: string): string => body.replace(THIRD_PERSON_RE, m => THIRD_PERSON_ES[m.toLowerCase()] || m.toLowerCase());

const PREDICATE_KINDS = new Set(['condition', 'statModifier', 'defense', 'light', 'restriction']);

/** A condition whose end rule the next condition repeats: the rule is written once, after the last of them. */
const sharedEnd = (p: Payload, next: Payload | undefined): boolean =>
    p.kind === 'condition' && next?.kind === 'condition' && !!p.end && JSON.stringify(p.end) === JSON.stringify(next.end);

/** A verb in the third person: what the target does. */
const THIRD_PERSON_START = /^(?:no\s+)?(?:tiene|sufre|gana|recibe|hace|debe|puede|realiza|añade|resta|pierde|recupera|obtiene|conoce|usa|suelta|cae|queda|emite)(?!\p{L})/iu;
/** A verb in the second person: what you do. */
const SECOND_PERSON = /^(?:no\s+)?(?:te\s|lo\s)?(?:puedes|tienes|ganas|añades|infliges|recuperas|realizas|conoces|vuelves|haces|sufres|reduces|restas|emites|lanzas)(?!\p{L})/iu;
/** Verbs of one subject; when one of them already holds an "y", a comma marks the last. */
const joinVerbs = (list: string[]): string =>
    (list.length > 1 && list.slice(0, -1).some(v => / y /.test(v)) ? `${list.slice(0, -1).join(', ')}, y ${list[list.length - 1]}` : listJoin(list, 'y'));
/** A clause with a subject of its own ("el objetivo ...", "tu Velocidad aumenta"). */
const OWN_SUBJECT = /^(?:elige|ning[uú]n|un|una(?! vez)|el|la|los|las|cada|tus?|sus?|tú)(?!\p{L})/iu;
/** A clause that opens with a circumstance ("siempre que ataques ..., puedes ..."). */
const CIRCUMSTANCE = /^(?:siempre|si|cuando|una vez|al final|al inicio|mientras|durante|hasta que)(?!\p{L})/iu;

/**
 * Clauses into sentences. Verbs of one subject form a list ("Ganas X, tienes Y y puedes Z"); one circumstance clause may
 * close the sentence (", y siempre que ..."); a clause with its own subject and anything after a closed sentence start a new one.
 */
function joinClauses(clauses: string[]): string {
    const sentences: { list: string[]; tail: string }[] = [];
    for (const raw of clauses) {
        const part = raw.includes('\n\n') ? raw.trim() : raw.trim().replace(/\.$/, '');
        const last = sentences[sentences.length - 1];
        const open = last && !last.tail && !/\. |\n/.test(last.list[last.list.length - 1]);
        if (!last) sentences.push({ list: [part], tail: '' });
        else if (/^y\s/i.test(part) && open) last.tail = ` ${part}`;
        else if (!open || part.includes('\n\n')) sentences.push({ list: [part.replace(/^y\s+/i, '')], tail: '' });
        else if (OWN_SUBJECT.test(part) && !(/^tu\s/i.test(part) && last.list.length === 1)) sentences.push({ list: [part], tail: '' });
        else if (SECOND_PERSON.test(part) && !SECOND_PERSON.test(last.list[0])) {
            // "El objetivo tiene X" and "puedes hacer Y" have different subjects: a short pair may share a sentence.
            if (/^(?:las|los)\s|\sy\s/i.test(last.list.join(' '))) sentences.push({ list: [part], tail: '' });
            else last.tail = ` y ${part}`;
        } else if (CIRCUMSTANCE.test(part)) last.tail = `, y ${part}`;
        else last.list.push(part);
    }
    return sentences.map((s, i) => {
        const text = `${joinVerbs(s.list)}${s.tail}`;
        return i === 0 ? text : capitalize(text);
    }).join('. ');
}

export function formatPayloadList(list: PayloadList | null, ctx: ClauseCtx): string {
    if (!list) return '';
    const you = ctx.subject.you;
    const selfYou = ctx.targetSelf && you;
    const subjectEs = ctx.subject.es;
    const targetSubject = ctx.targetSelf ? (you ? 'tú' : subjectEs.toLowerCase()) : (ctx.multiSave ? 'cada objetivo' : 'el objetivo');
    const targetSubjectCap = ctx.targetSelf ? subjectEs : (ctx.multiSave ? 'Cada objetivo' : 'El objetivo');

    let damageStr = '';
    const predicates: string[] = [];
    const others: string[] = [];
    const actionStrs: string[] = [];
    const lateStrs: string[] = [];

    // Predicates of one clause that carry the same duration share it.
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
            predicates.push(`recibe ${f}`);
        } else if (p.kind === 'damage' && (p.timing || p.extra)) {
            if (f) others.push(f);
        } else if (p.kind === 'sense') {
            if (f) others.push(f);
        } else if (p.kind === 'light') {
            if (f) predicates.push(f);
        } else if (p.kind === 'damage') {
            if (f) damageStr = damageStr ? `${damageStr} más ${f}` : f;
        } else if (p.kind === 'movement' && p.forced) {
            const dist = `${p.distance ?? '5'} pies`;
            const tail = p.direction === 'push' ? `empujado hasta ${dist} de distancia`
                : p.direction === 'pull' ? `atraído hasta ${dist} más cerca` : `movido hasta ${dist}`;
            predicates.push(`${selfYou ? 'eres' : 'es'} ${tail}`);
        } else if (p.kind === 'condition') {
            if (f) {
                predicates.push(/^las? condici/.test(f)
                    ? `${selfYou ? 'sufres' : 'sufre'} ${f}` : `${selfYou ? 'quedas' : 'queda'} ${f}`);
            }
        } else if (p.kind === 'statModifier' && selfYou && /^ve su (CA|Velocidad|distancia de salto|alcance) /.test(f)) {
            // "tu distancia de salto se duplica durante el turno": an independent clause, after the verbs.
            lateStrs.push(f.replace(/^ve su (.+?) duplicada\b/, 'tu $1 se duplica').replace(/^ve su (.+?) reducida\b/, 'tu $1 se reduce')
                .replace(/^ve su (.+?) aumentada\b/, 'tu $1 aumenta'));
        } else if (p.kind === 'statModifier') {
            if (f) predicates.push(selfYou ? f.replace(/^su\b/i, 'tu').replace(/^gana\b/i, 'ganas') : f);
        } else if (p.kind === 'rollModifier') {
            if (f) {
                if (/^(tiene|añade|resta|vuelve|trata)\b/i.test(f)) {
                    const second = f.replace(/^tiene\b/i, 'tienes').replace(/^añade\b/i, 'añades').replace(/^resta\b/i, 'restas').replace(/^vuelve\b/i, 'vuelves').replace(/^trata\b/i, 'tratas');
                    // Structured clauses of the player read as bare verbs ("Añades 1d8 a ..."), like the authored text did.
                    if (selfYou && p.spec) others.push(second);
                    else predicates.push(selfYou ? second : f);
                } else others.push(f);
            }
        } else if (p.kind === 'action' && p.spec) {
            if (f) others.push(f);
        } else if (p.kind === 'action') {
            if (f) actionStrs.push(f);
        } else if (p.kind === 'healing') {
            if (f) predicates.push(selfYou ? f.replace(/^gana\b/, 'ganas').replace(/^recupera\b/, 'recuperas') : f);
        } else if (p.kind === 'restriction') {
            if (f) predicates.push(f);
        } else if (p.kind === 'defense') {
            if (f) predicates.push(selfYou ? f.replace(/^gana\b/i, 'ganas') : f);
        } else if (p.kind === 'teleport') {
            if (f) {
                if (/^el objetivo es\b/i.test(f)) predicates.push(f.replace(/^el objetivo es\b/i, selfYou ? 'eres' : 'es'));
                else if (selfYou && /^te teletransportas\b/i.test(f) && list.some(q => PREDICATE_KINDS.has(q.kind))) predicates.push(f);
                else others.push(f);
            }
        } else if (f) others.push(f);
    }

    // "gana un bonificador de +2 a su CA" and "realiza una acción adicional" share their subject: one list of predicates.
    if (predicates.length > 0 && !sharedDuration && !selfYou) {
        while (others.length > 0) {
            const bare = others[0].replace(/^(el\s+)?objetivo\s+/i, '');
            if ((bare === others[0] && !THIRD_PERSON_START.test(bare)) || bare.includes('\n')) break;
            predicates.push(bare);
            others.shift();
        }
    }

    const clauses: string[] = [];
    if (damageStr) clauses.push(damageStr);
    if (predicates.length > 0) {
        const joined = withDuration(joinVerbs(predicates), sharedDuration);
        const possessive = /^(su|tu)\s+/i.test(joined);
        if (damageStr) {
            clauses.push(possessive ? `y ${joined}` : `y ${targetSubject} ${joined}`);
        } else if (possessive) {
            if (ctx.targetSelf) {
                clauses.push(capitalize(joined));
            } else {
                const fixed = joined.replace(
                    /^su\s+([a-záéíóúñA-Z]+(?:\s+de\s+[a-záéíóúñ]+)?(?:\s+base)?)\s+(se reduce|se duplica|aumenta|pasa a ser)\b/i,
                    (_m: string, stat: string, verb: string) => {
                        const cleanStat = stat.replace(/\s+base\b/i, '').toLowerCase().trim();
                        const art = ['ca', 'velocidad', 'iniciativa', 'distancia de salto'].includes(cleanStat) ? 'la' : 'el';
                        const who = targetSubject === 'el objetivo' ? 'del objetivo' : `de ${targetSubject}`;
                        return `${capitalize(art)} ${stat} ${who} ${verb}`;
                    },
                );
                clauses.push(capitalize(fixed));
            }
        } else if (selfYou) {
            clauses.push(capitalize(joined));
        } else {
            clauses.push(`${targetSubjectCap} ${joined}`);
        }
    }
    for (const part of others) {
        if (!part) continue;
        let cleaned = part;
        if (predicates.length > 0) {
            cleaned = cleaned.replace(/^(el\s+)?objetivo\s+/i, '');
            if (!you) cleaned = conjugateToThirdPerson(cleaned);
        } else if (damageStr || clauses.length > 0) {
            if (/^(el\s+)?objetivo\s+/i.test(cleaned)) cleaned = cleaned.replace(/^(el\s+)?objetivo\s+/i, `${targetSubject} `);
            else if (!you && /^(te teletransportas|se teletransporta|te mueves|se mueve)\b/i.test(cleaned)) cleaned = conjugateToThirdPerson(cleaned);
        } else if (/^el\s+objetivo\s+/i.test(cleaned)) {
            cleaned = cleaned.replace(/^el\s+objetivo\s+/i, `${targetSubjectCap} `);
        }
        clauses.push(cleaned);
    }
    const youAct = (s: string) => (you && !ctx.targetSelf && clauses.length > 0 ? s.replace(/^realizas\b/, 'puedes realizar') : s);
    clauses.push(...actionStrs.map(youAct), ...lateStrs);

    return joinClauses(clauses)
        .replace(/\btirar la tirada de salvación,? y tienes? Ventaja en la tirada de salvación/g, 'tirar la tirada de salvación con Ventaja')
        .replace(/\bel\s+objetivo\s+su\s+([a-záéíóúñA-Z]+)\s+se\s+reduce\b/gi, 'su $1 se reduce')
        .replace(/\btú\s+tu\s+([a-záéíóúñA-Z]+)\s+se\s+reduce\b/gi, 'tu $1 se reduce')
        .replace(/\bel\s+objetivo\s+su\s+([a-záéíóúñA-Z]+)\s+base\s+pasa\s+a\s+ser\b/gi, 'la $1 base del objetivo pasa a ser')
        .replace(/\btú\s+tu\s+([a-záéíóúñA-Z]+)\s+base\s+pasa\s+a\s+ser\b/gi, 'tu $1 base pasa a ser')
        .replace(/\bel\s+objetivo\s+(el\s+objetivo|los\s+objetivos)\b/gi, 'el objetivo')
        .replace(/\bcada\s+objetivo\s+(el\s+objetivo|cada\s+objetivo)\b/gi, 'cada objetivo')
        .replace(/\bel\s+el\s+objetivo\b/gi, 'el objetivo')
        .replace(/\bSpeed\b/g, 'velocidad')
        .replace(/\bde\s+el\s+objetivo\b/gi, 'del objetivo');
}

// --- Subject phrase (automatic / healing blocks) -----------------------------------------------

function subjectNounPhrase(t: Target | null, range: string, defaultSubject: string): string {
    if (!t) return defaultSubject;
    if (t.text) return capitalize(tx(t.text));
    const cleanRange = stripRange(formatDistanceEs(range));
    const single = filterText(t.filter, false);
    const plural = filterText(t.filter, true);
    const art = indefiniteArticle(single);
    if (t.inherit === 'trigger') return 'El objetivo';
    if (t.inherit === 'prev_step') return '';
    const lowerRange = cleanRange.toLowerCase();
    const several = (t.type === 'multiple' || t.type === 'multi') && !!t.count;
    if (t.type === 'self' || ((lowerRange === 'self' || lowerRange === 'personal') && !several)) return defaultSubject;
    if (t.type === 'touch' || lowerRange === 'touch' || lowerRange === 'toque') {
        const clause = defaultSubject === 'Tú' ? 'que toques' : `que ${defaultSubject.toLowerCase()} toque`;
        return `${capitalize(art)} ${single} ${clause}`;
    }
    const countRaw = t.count ?? '';
    const countNum = parseInt(countRaw, 10);
    const noRange = !cleanRange || /^self$/i.test(cleanRange) || /^personal$/i.test(cleanRange);
    if (t.type === 'multiple' || t.type === 'multi' || (!isNaN(countNum) && countNum > 1)) {
        const rangePart = noRange ? '' : ` a ${cleanRange}`;
        if (!countRaw || isNaN(countNum)) return `${capitalize(plural)} que elijas${rangePart}`;
        return countNum === 1 ? `${capitalize(art)} ${single}${rangePart}` : `Hasta ${countRaw} ${plural}${rangePart}`;
    }
    if (!noRange) return `${capitalize(art)} ${single} a ${cleanRange}`;
    return `${capitalize(art)} ${single}`;
}

function isPluralSubject(subject: string): boolean {
    const s = (subject || '').trim();
    if (/^(hasta \d+|los )/i.test(s)) return true;
    if (/^(criaturas|objetivos|aliados|enemigos|muertos vivientes|bestias|humanoides)\b/i.test(s)) return true;
    return /\bque elijas\b/i.test(s) && !/^una\b/i.test(s) && !/^un\b/i.test(s);
}

const PLURAL_VERBS_ES = /(^|, | y | y no |^no )(gana|recupera|añade|resta|vuelve|trata|tiene|sufre|queda|es|ve|emite|puede|recibe|aumenta|desciende|conoce|inflige|realiza|elige|usa|pasa|está|obtiene|reduce|entra|respira|ignora|camina|pierde)\b(?!\p{L})/gu;
/** "gana 1d8 y tiene ..." for a plural subject: "ganan 1d8 y tienen ...". */
const pluralize = (body: string): string => body.replace(PLURAL_VERBS_ES, (_, lead: string, v: string) => `${lead}${v === 'es' ? 'son' : `${v}n`}`);

function isDamageBody(str: string): boolean {
    if (!str) return false;
    const s = str.trim().toLowerCase();
    return /^(\$\([^)]+\)\s*d[\w$()\[\].+_-]+|\d+d[\w$()\[\]._+\-\s]+?|\$\([^)]+\)|\d+)\s+de\s+daño/i.test(s) || /^daño\s+[a-z/]+/i.test(s);
}

// --- Blocks ----------------------------------------------------------------------------------------

function outcomeText(o: Outcome | null, ctx: ClauseCtx, label: string): string {
    if (!o) return '';
    if (o.kind === 'list') {
        const f = formatPayloadList(o.list, ctx);
        return f ? ` _${label}:_ ${capitalize(f)}.` : '';
    }
    const parts: string[] = [];
    if (o.halfDamage) parts.push('la mitad del daño');
    if (o.payloads) {
        const s = formatPayloadList(o.payloads, ctx);
        if (s) parts.push(s);
    }
    if (o.text) parts.push(tx(o.text));
    return parts.length > 0 ? ` _${label}:_ ${capitalize(parts.join(', '))}.` : '';
}

/** Block text: translation if any, else the regex translation of the trimmed English. */
const blockText = (b: Block): string => (b.narrative ? b.narrative.text.trim() : b.text ? (b.text.tr !== null ? b.text.tr.trim() : clean(b.text.text.trim())) : '');

/** The reach or range of an attack roll: "alcance de 5 pies", "Toque", with the thrown range. */
export function attackReach(b: Block): string {
    const a = b.attack!;
    const formattedRange = formatDistanceEs(b.range);
    let rangeOutput = /^alcance de toque$/i.test(formattedRange) ? 'Toque'
        : formattedRange.startsWith('alcance') ? formattedRange : `alcance de ${formattedRange}`;
    if (a.longRange) rangeOutput = rangeOutput.replace(/(\d+) pies/, `$1/${a.longRange} pies`);
    if (a.thrown) rangeOutput = `${rangeOutput} (arrojadiza, alcance ${a.thrown.normal}/${a.thrown.long} pies)`;
    return rangeOutput;
}

/** A dice expression as the text shows it (`1d12+5`, with its minimum suffix). */
export const diceLabel = (d: Parameters<typeof diceText>[0]): string => dice(d);

const durationUnits = (s: string) => s.replace(/\bup to\s+/gi, 'hasta ').replace(/\bminute(s)?\b/gi, 'minuto$1')
    .replace(/\bhour(s)?\b/gi, 'hora$1').replace(/\bround(s)?\b/gi, 'asalto$1').replace(/\bday(s)?\b/gi, 'día$1').replace(/\bturn(s)?\b/gi, 'turno$1');

/** How long an activity lasts, without its label: "1 hora" (concentration, "hasta" dropped), "10 minutos". */
export function durationSpan(d: NonNullable<MechanicIR['duration']>): string {
    if (d.kind === 'concentration') return durationUnits(d.text).replace(/^hasta\s+/i, '');
    return capitalize(durationUnits(d.text).replace(/\buntil next short or long rest\b/gi, 'hasta el siguiente Descanso Corto o Largo')
        .replace(/\buntil dispelled or triggered\b/gi, 'hasta que se disipe o se active').replace(/\buntil dispelled\b/gi, 'hasta que se disipe').replace(/\bvaries\b/gi, 'variable').replace(/\bspecial\b/gi, 'especial'));
}

function renderAttack(b: Block, text: string): string {
    const a = b.attack!;
    const raw = a.classification.toLowerCase();
    const classif = (raw === 'melee_or_ranged' || raw === 'melee or ranged') ? 'Cuerpo a Cuerpo o a Distancia'
        : (raw === 'ranged' ? 'A Distancia' : 'Cuerpo a Cuerpo');
    const formattedRange = formatDistanceEs(b.range);
    const targetDesc = formatTargetText(b.target, formattedRange, true, b.subject.es);
    const rangeOutput = attackReach(b);
    const hit = a.hit ? formatPayloadList(a.hit, b.ctx) : '';
    const hitOrMiss = a.hitOrMiss ? formatPayloadList(a.hitOrMiss, b.ctx) : '';
    const crit = a.crit ? formatPayloadList(a.crit, b.ctx) : '';
    const trailing = text ? ` ${trailingSentence(text)}` : '';
    return `_Ataque ${classif}:_ ${a.bonus}, ${rangeOutput.replace(/\.+$/, '')}${targetDesc}.`
        + `${hit ? ` _Impacto:_ ${hit}.` : ''}${hitOrMiss ? ` _Impacto o Fallo:_ ${capitalize(hitOrMiss)}.` : ''}`
        + `${outcomeText(a.miss, b.ctx, 'Fallo')}${crit ? ` _Crítico:_ ${capitalize(crit)}.` : ''}${trailing}`;
}

function renderSave(b: Block, text: string): string {
    const s = b.save!;
    const ability = ABILITY_NAMES_ES[s.ability] || capitalize(s.ability);
    const targetDesc = formatTargetText(b.target, formatDistanceEs(b.range), false, b.subject.es);
    const always = s.failureOrSuccess ? formatPayloadList(s.failureOrSuccess, b.ctx) : '';
    const fail = s.failure ? formatPayloadList(s.failure, b.ctx) : '';
    const trailing = text ? ` ${trailingSentence(text)}` : '';
    return `_Salvada de ${ability}:_ CD ${s.dc.replace(/\bplus the damage taken\b/i, 'más el daño recibido')}${targetDesc}.${always ? ` _Fallo o Éxito:_ ${capitalize(always)}.` : ''}`
        + `${fail ? ` _Fallo:_ ${capitalize(fail)}.` : ''}${outcomeText(s.success, b.ctx, 'Éxito')}${trailing}`.replace(/\.\./g, '.');
}

function renderHealing(b: Block, text: string): string {
    const h = b.healing!;
    const defaultSubject = b.subject.es;
    const subject = subjectNounPhrase(b.target, b.range, defaultSubject);
    const label = h.temp ? 'Puntos de Golpe Temporales' : 'Puntos de Golpe';
    const isSelf = subject === 'Tú';
    const plural = isPluralSubject(subject);
    const verb = isSelf ? (h.temp ? 'ganas' : 'recuperas')
        : (plural ? (h.temp ? 'ganan' : 'recuperan') : (h.temp ? 'gana' : 'recupera'));
    const d = dice(h.dice);
    let heal = d ? `${d} ${label}` : label;
    if (h.pool) heal += ', divididos entre los objetivos';
    if (h.perCharge) heal += ` por cada carga gastada${h.maxCharges ? ` (hasta ${h.maxCharges})` : ''}`;
    const texts = h.payloads.map(p => {
        const t = formatPayload(p, b.ctx);
        if (p.kind !== 'conditionCleanse') return t;
        return `${defaultSubject === 'Tú' ? 'puedes' : `${defaultSubject.toLowerCase()} puede`} ${t}`;
    }).filter(Boolean);
    const lead = isSelf ? capitalize(verb) : `${subject} ${verb}`;
    let main = `${lead} ${heal}${texts.length > 0 ? `, y ${texts.join(', y ')}` : ''}.`;
    if (text) main += ` ${capitalize(text.replace(/\.$/, ''))}.`;
    return main;
}

const NARRATIVE_ES = /^(otorgas|creas|lanzas|tocas|realizas|imbuyes|haces|eliges|manifiestas|fijas|señalas|purificas|invocas|te teletransportas|puedes|reparas|restauras|transformas|detectas|percibes|adivinas|comprendes|aprendes|despiertas|proteges|bendices|maldices|sientes|cuando|mientras|si|una vez|al inicio|al final|en cada|durante|hasta que|a menos que|para la duración|el objetivo|cada objetivo|los objetivos|tú|tus|su|sus|una criatura|un objeto|esta criatura)\b/i;

function renderAutomatic(b: Block, text: string): string {
    const t = b.target;
    const payloads = b.automatic!.payloads;
    const fromPayloads = !!payloads && !text;
    const payloadText = payloads ? formatPayloadList(payloads, b.ctx) : '';
    const rawBody = payloadText && text ? `${payloadText}. ${capitalize(text)}` : (payloadText || text);
    const defaultSubject = b.subject.es;
    const subject = subjectNounPhrase(t, b.range, defaultSubject);
    const isPlural = isPluralSubject(subject);
    const isSelf = subject === 'Tú';
    let body = rawBody;

    const only = payloads?.length === 1 && !text ? payloads[0] : null;

    if (only?.kind === 'rollModifier' && only.yoursAgainstTarget) {
        body = `Tienes Ventaja en las tiradas de ataque contra ${lowerFirst(subject)}${endPhrase(only.end, TURN_PHRASES)}`;
    } else if (t?.aoe) {
        const rawShape = t.aoe.shape.toLowerCase();
        const phrase = aoePhrase(rawShape, t.aoe.size);
        const centered = ['sphere', 'line', 'emanation'].includes(rawShape) ? 'centrada' : 'centrado';
        const rangeVal = stripRange(formatDistanceEs(b.range)).replace(/^\s+/, '');
        const rangePart = rangeVal && !/^personal$/i.test(rangeVal) && !/^self$/i.test(rangeVal) ? ` ${centered} en un punto a ${rangeVal}` : '';
        const lower = rawBody.toLowerCase().trim();
        body = ['emite ', 'llena ', 'se llena ', 'emana ', 'se extiende '].some(v => lower.startsWith(v))
            ? `${capitalize(phrase)}${rangePart} ${lowerFirst(rawBody)}`
            : `Dentro de ${phrase}${rangePart}, ${lowerFirst(rawBody)}`;
    } else if (t?.inherit === 'trigger') {
        const lower = rawBody.toLowerCase();
        if (lower.startsWith('el objetivo') || lower.startsWith('el atacante') || lower.startsWith('el siguiente') || /^(reduces|ganas|haces|la velocidad base del objetivo)\b/.test(lower)) body = rawBody;
        else if (isDamageBody(rawBody)) body = `El objetivo recibe ${lowerFirst(rawBody)}`;
        else body = `El objetivo ${lowerFirst(conjugateToThirdPerson(rawBody))}`;
    } else if (t?.inherit === 'prev_step') {
        body = isDamageBody(rawBody) ? `El objetivo recibe ${lowerFirst(rawBody)}` : rawBody;
    } else if (fromPayloads) {
        let lowerBody = lowerFirst(rawBody);
        if (!isSelf && subject && /^el\s+objetivo\s+/i.test(lowerBody)) lowerBody = lowerBody.replace(/^el\s+objetivo\s+/i, '');
        const basePhrase = (re: RegExp, own: string, other: string) => {
            if (!re.test(lowerBody)) return null;
            const val = lowerBody.replace(/^.*?\bpasa\s+a\s+ser\s*/i, '');
            return isSelf ? `Tu ${own} base pasa a ser ${val}` : `${subject} pasa a tener ${other} base de ${val}`;
        };
        const baseSet = basePhrase(/(?:su|tu|la|el)?\s*ca\s+base\b/i, 'CA', 'una CA')
            ?? basePhrase(/(?:su|tu|la|el)?\s*velocidad\s+base\b/i, 'velocidad', 'una velocidad');
        if (baseSet !== null) body = baseSet;
        else if (isDamageBody(rawBody)) body = isSelf ? `Infliges ${lowerBody}` : `${subject} ${isPlural ? 'reciben' : 'recibe'} ${lowerBody}`;
        else if (isSelf || /^(hasta|cuando|mientras|si\b|una vez|al inicio|al final|en cada|durante|para la duración|cualquier criatura|ordenas|puedes|tú|tus?)(?!\p{L})/iu.test(lowerBody)) body = capitalize(lowerBody);
        else body = new RegExp(`^${subject}\\b`, 'i').test(rawBody.trim()) ? capitalize(rawBody.trim()) : `${subject} ${isPlural ? pluralize(lowerBody) : lowerBody}`;
    } else {
        const raw = (rawBody || '').trim();
        const lowerBody = lowerFirst(raw);
        if (b.narrative) body = b.narrative.text.trim();
        else if (b.textExact !== null && !isSelf && subject && /^el objetivo\s/i.test(b.textExact.trim())) {
            const predicate = b.textExact.trim().replace(/^el objetivo\s+/i, '');
            body = `${subject} ${isPlural ? pluralize(predicate) : predicate}`;
        } else if (b.textExact !== null) body = b.textExact.trim();
        else if (NARRATIVE_ES.test(lowerBody) || isSelf) body = clean(raw);
        else body = `${subject} ${conjugateToThirdPerson(clean(lowerBody))}`;
    }

    if (body) body = capitalize(body);
    let cleanBody = body.trim();
    if (cleanBody && !/[.!?]$/.test(cleanBody)) cleanBody = `${cleanBody}.`;

    const range = stripRange(formatDistanceEs(b.explicitRange || b.inheritedRange));
    // The trigger of a reaction or rider often states the same distance: once is enough.
    const lowerClean = `${b.trigger ? `${formatTrigger(b.trigger)} ` : ''}${cleanBody}`.toLowerCase();
    const hasRange = range && (lowerClean.includes(`a ${range.toLowerCase()}`) 
        || (range.toLowerCase() === 'toque' && lowerClean.includes('que toques')));
    const rangeText = range && !/^personal$/i.test(range) && !/^self$/i.test(range) && !hasRange ? ` _Alcance:_ ${capitalize(range)}.` : '';
    return `${cleanBody}${rangeText}`.trim();
}

function renderAura(b: Block, text: string): string {
    const a = b.aura!;
    const rawShape = a.shape.toLowerCase();
    const phrase = aoePhrase(rawShape, a.size);
    const centered = ['sphere', 'line', 'emanation'].includes(rawShape) ? 'centrada' : 'centrado';
    let location = '';
    if (rawShape === 'emanation' || /^self$/i.test(a.range) || /^personal$/i.test(a.range)) {
        location = isDirected(rawShape) ? 'que se origina en ti' : `${centered} en ti`;
    } else if (a.range) {
        location = `${centered} en un punto a ${formatDistanceEs(a.range).replace(/^(alcance|reach|range)\s*(de\s*)?/i, '')}`;
    }
    const auraText = text.trim();
    let body = `Aparece ${phrase}${auraText ? ` de ${clean(auraText)}` : ''} ${location}`.trim();
    const extras: string[] = [];
    if (a.difficultTerrain) extras.push('crea Terreno Difícil');
    if (a.obscured) extras.push('proporciona Ocultación Total');
    if (extras.length > 0) body += ` y ${extras.join(' y ')}`;
    let move = '';
    if (a.move) {
        const noun = a.move.action === 'bonus_action' ? 'una Acción Adicional' : 'una Acción';
        move = ` Puedes usar ${noun} para mover el área${a.move.distance ? ` hasta ${a.move.distance} pies` : ''}.`;
    }
    return `${body}.${move}`.replace(/\.\./g, '.');
}

/** The label between a reaction's trigger and its effect; none when the effect opens with its own label. */
const effectLabel = (body: string): string => (body.startsWith('_') ? '' : ' _Efecto:_');

export const renderBlock = (b: Block): string => euphony(blockOf(b));

function blockOf(b: Block): string {
    const text = blockText(b);
    let main: string;
    if (b.attack) main = renderAttack(b, text);
    else if (b.save) main = renderSave(b, text);
    else if (b.healing) main = renderHealing(b, text);
    else if (b.automatic) main = renderAutomatic(b, text);
    else if (b.aura) main = renderAura(b, text);
    else main = clean(text) || '';

    const repeat = formatRepeat(b.repeat, b.pattern);
    const reliable = b.reliable ? ' (no gasta el recurso en caso de fallo)' : '';
    let result = main.trim();
    if (result && !/[.!?]$/.test(result)) result = `${result}${reliable}.`;
    else if (reliable) result = result.replace(/\.$/, `${reliable}.`);
    if (repeat) result = `${result}${repeat}`;

    const trigger = formatTrigger(b.trigger);
    if (!trigger) return result;
    const body = result.replace(/\.$/, '');
    if (b.reaction) return `_Desencadenante:_ ${capitalize(trigger)}.${effectLabel(body)} ${body}.`;
    const capTrig = trigger.replace(/[.,:;]+$/, '').trim();
    const cap = capTrig.charAt(0).toUpperCase() + capTrig.slice(1);
    const trimmed = result.trim();
    if (/^_Salvada de /i.test(trimmed) || /^Elige/i.test(trimmed) || /^[0-9]/.test(trimmed)) return `_Condición:_ ${cap}. ${trimmed}`;
    const lower = /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(trimmed) ? lowerFirst(trimmed) : trimmed;
    return `${cap}, ${lower}`;
}

// --- Activity -----------------------------------------------------------------------------------

function upcastLabel(u: UpcastLabel): string {
    if (u.kind === 'custom') {
        if (u.tr) return u.tr;
        return clean(u.label.replace(/\+1 hour duration/gi, '+1 hora de duración').replace(/duration/gi, 'duración'));
    }
    const out = u.parts.map(p => {
        switch (p.kind) {
            case 'targetCount': {
                const noun = p.add === 1 ? 'objetivo' : 'objetivos';
                const f = p.filter !== null ? ` ${filterText(p.filter, p.add !== 1)}` : '';
                return `${p.prefix}${f || ` ${noun}`}`;
            }
            case 'aoeSize': {
                const key = p.shape.toLowerCase();
                const suffix = key === 'line' || key === 'wall' ? 'longitud' : (key === 'cube' || key === 'square' ? 'tamaño' : 'radio');
                return `${p.prefix} pies de ${suffix} de ${SHAPES_ES[key] || key}`;
            }
            case 'healing': return `${p.prefix}${p.sides} ${p.temp ? 'Puntos de Golpe Temporales' : p.sides ? 'de curación' : 'Puntos de Golpe'}`;
            case 'damage': {
                const t = listJoin(p.types.map(x => damageType([x])).filter(Boolean));
                return `${p.prefix}${p.sides} de daño${t ? ` ${t}` : ''}`;
            }
            default: return p.prefix;
        }
    });
    return out.length <= 1 ? (out[0] ?? '') : `${out.slice(0, -1).join(', ')} y ${out[out.length - 1]}`;
}

function durationText(d: NonNullable<MechanicIR['duration']>): string {
    return d.kind === 'concentration' ? ` _Concentración:_ Hasta ${durationSpan(d)}.` : ` _Duración:_ ${durationSpan(d)}.`;
}

const titleOf = (b: Block): string => (b.name ? (b.name.tr || clean(b.name.raw)) : '');
const preambleOf = (t: Text | null): string => (t ? (t.tr || clean(t.text.trim())) : '');

/** Options that all end with the same range state it once, before the list. */
function hoistRange(texts: string[]): { texts: string[]; range: string | null } {
    const ranges = texts.map(t => t.match(/ _Alcance:_ ([^._]+)\.$/)?.[1] ?? null);
    if (texts.length < 2 || ranges[0] === null || ranges.some(r => r !== ranges[0])) return { texts, range: null };
    return { texts: texts.map(t => t.replace(/ _Alcance:_ [^._]+\.$/, '')), range: ranges[0] };
}

export const renderMechanic = (ir: MechanicIR): string => euphony(mechanicOf(ir));

function mechanicOf(ir: MechanicIR): string {
    phrases = ir.phrases ?? {};
    const extras = ir.extras.length === 0 ? ''
        : '\n\n' + ir.extras.map(e => `> ${`${e.name ? `_${e.name}:_ ` : ''}${clean(e.body)}`.trim()}`).join('\n\n');
    const ending = `${ir.duration ? durationText(ir.duration) : ''}${ir.ritual ? ' _Ritual_.' : ''}`
        + `${ir.upcast ? ` _Superior:_ ${upcastLabel(ir.upcast)}.` : ''}`;
    const head = `**${ir.name}.**`;
    const body = ir.body;

    if (body.kind === 'fallback') return `${head} ${clean(body.text).split('\n')[0].trim()}${ending}${extras}`;
    if (body.kind === 'single') return `${head} ${renderBlock(body.block)}${ending}${extras}`;

    if (body.kind === 'choice') {
        const topTrigger = formatTrigger(body.trigger);
        let triggerPart = '';
        if (topTrigger) triggerPart = body.reaction ? ` _Desencadenante:_ ${capitalize(topTrigger)}. _Efecto:_` : ` _Condición:_ ${capitalize(topTrigger)}.`;
        const aura = body.blocks[0]?.pattern === 'aura';
        const auraPreamble = aura ? renderBlock(body.blocks[0]) : '';
        const choices = aura ? body.blocks.slice(1) : body.blocks;
        const preamble = body.text ? preambleOf(body.text) : (body.prompt ? choicePromptEs(body.prompt) : (aura ? '' : 'Elige una de las siguientes opciones:'));
        const { texts, range } = hoistRange(choices.map(renderBlock));
        const lines = choices.map((b, i) => {
            const t = titleOf(b);
            return `> ${t ? `**${t}**: ` : ''}${texts[i]}`;
        }).join('\n\n');
        const suffix = `${range && !preamble.includes(range) ? ` _Alcance:_ ${range}.` : ''}${ending}`;
        // "Choose one of the following:" leads straight into the options, so the duration and upcast go before it.
        const promptLast = /:$/.test(preamble);
        const lead = aura ? `${auraPreamble}${promptLast ? suffix : ''}${preamble ? ` ${preamble}` : ''}` : preamble;
        const beforeTrigger = promptLast && !aura ? suffix : '';
        return `${head}${beforeTrigger}${triggerPart} ${lead}${promptLast ? '' : `${suffix}${extras}`}\n\n${lines}${promptLast ? extras : ''}`;
    }

    const blocks = body.blocks;
    const parts = blocks.map(b => {
        const content = renderBlock(b);
        if (!content) return '';
        const t = titleOf(b);
        return `${t && b.index > 0 ? `**${t}.** ` : ''}${content}`;
    }).filter(Boolean);
    const topTrigger = formatTrigger(body.trigger);
    const lead = !topTrigger ? '' : body.reaction ? ` _Desencadenante:_ ${capitalize(topTrigger)}.${effectLabel(parts[0] ?? '')}` : ` _Condición:_ ${capitalize(topTrigger)}.`;
    return `${head}${lead} ${parts.join(' ')}${ending}${extras}`;
}
