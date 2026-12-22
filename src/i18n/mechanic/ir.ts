/**
 * Intermediate representation of an activity's mechanic text.
 *
 * Produced by `describeMechanic` (all interpretation: expression evaluation, upcast,
 * payload ordering and merging, target/trigger resolution), consumed by the per-language
 * renderers (grammar only). Values are resolved (numbers, dice, evaluated strings);
 * nothing in here is a template or a sentence.
 */

/** A free-text field. `key` is its stable key (`<topNodeId>/<activityId>:<json path>`, empty when the data was not
 *  stamped by the compiler); `raw` the authored template; `text` the evaluated authored (English) value; `tr` the
 *  evaluated translation, present only when the describer was given a translation table with an entry for `key`. */
export interface Text { key: string; raw: string; text: string; tr: string | null }

/** A title. `tr` is a translation looked up by label/text key (null when none). */
export interface TitleRef { raw: string; tr: string | null }

/** Dice expression: `text` is e.g. `2d8+3`; `min` the evaluated minimum, shown as a suffix. */
export interface Dice { text: string; min: string | number | null }

export interface Subject {
    /** True when the acting creature is the player. */
    you: boolean;
    /** Noun phrase of the acting creature per language ("You" / "The beast"). */
    en: string;
    es: string;
}

/** How a payload ends: a known code (`end_of_your_next_turn`) or authored text. */
export type EndRule =
    | { kind: 'code'; code: string; evaluated: string; dc: string }
    | { kind: 'text'; text: Text };

/** Context shared by every payload list of one block. */
export interface ClauseCtx {
    isSave: boolean;
    /** Target is the acting creature itself (type/range `self`, no area). */
    targetSelf: boolean;
    /** Save against several creatures (area, multiple, count > 1). */
    multiSave: boolean;
    hasTrigger: boolean;
    subject: Subject;
}

/** A named game object (spell, statblock, companion) by id: English display name and its translation, when there is one. */
export interface NameRef { id: string; en: string; tr: string | null }

export interface Weapon { name: string; tr: string | null }

export interface ChoiceOption { name: TitleRef | null; text: Text | null; payloads: Payload[] | null }

/** How long a payload's effect lasts (`duration` on any payload): an end/start-of-turn code, a fixed span, or a state. */
export type DurationIR =
    | { kind: 'code'; code: string }
    | { kind: 'for'; amount: string; unit: string }
    | { kind: 'while'; state: string };

/** Structured standard-action / named-attack clause of an `action` payload. */
export interface ActionSpec {
    /** Standard action id (`dash`, `unarmedStrike`, ...). */
    action: string | null;
    /** One of these actions. */
    options: string[] | null;
    /** All of these actions. */
    all: string[] | null;
    /** Evaluated count ("two Rend attacks"), null when absent. */
    count: string | null;
    /** Who takes the action: null = the acting creature; otherwise `target`, `ally` or a companion (`en`/`tr`: display names). */
    actor: { id: string; en: string; tr: string | null } | null;
    /** Display name of a named attack. */
    attackName: string | null;
    free: boolean;
}

/** One roll a `rollModifier` applies to: attack/save/check/initiative/d20Test/damage, with optional ability and skill ids. */
export interface RollSel { kind: string; ability: string[]; skill: string[] }

/** Structured `rollModifier` (mode/rolls/who/scope), as opposed to the legacy `modifierType`/`targetRolls`. */
export interface RollModSpec {
    mode: string;
    dice: Dice | null;
    rolls: RollSel[];
    /** `bearer` (the creature makes the rolls) or `attackersAgainst`. */
    who: string;
    scope: string | null;
    attackTarget: string | null;
}

/** Structured `damageReduction`: `amount` is dice, a flat value or `half`. */
export interface ReductionSpec {
    amount: Dice | 'half' | null;
    source: string;
    cancelsCriticalHit: boolean;
    roundDown: boolean;
    setHp: string | null;
}

/** Structured `damage.timing` ("at the end of its next turn", "once per turn, deal an extra ..."). */
export interface DamageTimingIR {
    at: string;
    of: string | null;
    recurring: boolean;
    next: boolean;
    oncePerTurn: boolean;
}

export type Payload = PayloadCore & { duration?: DurationIR | null };

type PayloadCore =
    | { kind: 'literal'; text: string }
    | { kind: 'text'; text: Text }
    /** The activity's own summary (already localized by the describer's scope). */
    | { kind: 'narrative'; source: 'summary'; text: string }
    | { kind: 'damage'; dice: Dice | null; types: string[]; text: Text | null; timing: DamageTimingIR | null; extra: boolean }
    | { kind: 'healing'; dice: Dice | null; temp: boolean }
    | { kind: 'condition'; conditions: string[]; chooseOne: boolean; end: EndRule | null; location: Text | null; text: Text | null }
    | {
        kind: 'rollModifier'; text: Text | null; modifier: string; rolls: { raw: string; ev: string }[];
        hasTargetRolls: boolean; end: EndRule | null; saveAbilities: string[] | null; saveText: Text | null;
        dice: Dice | null; spec: RollModSpec | null;
        /** You make the rolls, against the target ("You have Advantage on attack rolls against one creature ..."). */
        yoursAgainstTarget: boolean;
        /** For Advantage against the target: only the next attack roll (yours for Vex, anybody's for Guiding Bolt). */
        nextOnly: boolean;
    }
    | { kind: 'movement'; text: Text | null; direction: string; distance: string | null; forced: boolean; provokes: boolean }
    | {
        kind: 'statModifier'; stat: string; value: string; operation: string | null; hover: boolean;
        text: Text | null; end: EndRule | null; factor: number | null; op: string | null;
        /** `set` to `value` plus this ability's modifier (Mage Armor: 13 + Dexterity modifier); the ability id. */
        abilityMod: string | null;
    }
    | {
        kind: 'defense'; defense: string; damageTypes: string[] | null; conditions: string[] | null; end: EndRule | null; text: Text | null;
        all: boolean; except: string[];
    }
    | { kind: 'light'; bright: string | null; dim: string | null }
    | { kind: 'sense'; sense: string; count: string | null; range: string | null }
    | {
        kind: 'damageReduction'; text: Text | null; dice: Dice | null; flat: string | null; damageTypes: string[] | null;
        halve: boolean; spec: ReductionSpec | null;
    }
    | { kind: 'restriction'; blocks: string[]; text: Text | null }
    | { kind: 'teleport'; text: Text | null; distance: string; target: string | null }
    | { kind: 'conditionCleanse'; all: boolean; conditions: string[]; count: string | null }
    | {
        kind: 'action'; text: Text | null; actionType: string | null; light: boolean; noAbilityMod: boolean;
        weapons: Weapon[]; spec: ActionSpec | null;
    }
    | {
        kind: 'cast'; spell: NameRef; noSlot: boolean; noMaterial: boolean;
        castingTime: string | null; text: Text | null;
    }
    | { kind: 'transform' | 'summon'; statblocks: NameRef[] }
    | { kind: 'choice'; text: Text | null; options: ChoiceOption[] }
    | { kind: 'other'; type: string };

/** Ordered, merged payloads of one clause. */
export type PayloadList = Payload[];

/** `halfDamage / payloads / text` outcome, or a bare payload list. */
export type Outcome =
    | { kind: 'list'; list: PayloadList }
    | { kind: 'structured'; halfDamage: boolean; payloads: PayloadList | null; text: Text | null };

export interface Target {
    text: Text | null;
    /** Evaluated filter terms; null when the target has no filter. */
    filter: string[] | null;
    aoe: { shape: string; size: string } | null;
    inherit: string | null;
    /** Lower-cased evaluated `type`. */
    type: string;
    /** Evaluated count, null when absent. */
    count: string | null;
    /** The trigger events are `be_hit`/`take_damage` (the target is the attacker). */
    attackerTrigger: boolean;
}

export type Trigger =
    | { kind: 'text'; text: Text }
    | {
        kind: 'events'; events: string[];
        attackFilter: { classification?: string; type?: string } | null;
        spellFilter: { school?: string | string[]; name?: string; nameRef?: NameRef; level?: string } | null;
        saveFilter: { ability?: string | string[]; text: Text | null } | null;
        weaponFilter: { weaponType?: string; classification?: string } | null;
        checkFilter: { ability?: string | string[]; skill?: string | string[] } | null;
        damageFilter: { damageType?: string | string[]; classification?: string } | null;
        /** Schema v2 trigger modifiers. */
        actionFilter: string | null;
        /** Who performs the event (`you` by default, `creature`, `ally`, `enemy`); null = the event's default. */
        subject: string | null;
        whileState: string | null;
        frequency: string | null;
        range: string | null;
    };

/** Structured prompt of a choice mechanic (instead of a free-text preamble). */
export type ChoicePromptIR = { kind: 'chooseOne' } | { kind: 'transformation' } | { kind: 'rollTable'; dice: string };

export interface Block {
    pattern: string | undefined;
    /** Position inside the activity's succession (0 for choices). */
    index: number;
    name: TitleRef | null;
    text: Text | null;
    /** Narrative clause: the activity's localized summary stands for the block text. */
    narrative: { source: 'summary'; text: string } | null;
    /** Evaluated translation of `block.text` when the authored text has no surrounding whitespace, translated mode only. */
    textExact: string | null;
    trigger: Trigger | null;
    /** Evaluated `target.range || activity.range`. */
    range: string;
    /** Range stated on the block itself / inherited from the activity on the first block. */
    explicitRange: string;
    inheritedRange: string;
    target: Target | null;
    ctx: ClauseCtx;
    repeat: string | null;
    reliable: boolean;
    reaction: boolean;
    subject: Subject;
    attack?: {
        classification: string; bonus: string; thrown: { normal: number; long: number } | null; longRange: number | null; hit: PayloadList | null; hitOrMiss: PayloadList | null;
        miss: Outcome | null; crit: PayloadList | null;
    };
    save?: {
        ability: string; dc: string; failureOrSuccess: PayloadList | null; failure: PayloadList | null;
        success: Outcome | null;
    };
    healing?: { dice: Dice | null; temp: boolean; pool: boolean; perCharge: boolean; maxCharges: string | null; payloads: Payload[] };
    automatic?: { payloads: PayloadList | null };
    aura?: {
        shape: string; size: string; range: string; difficultTerrain: boolean; obscured: boolean;
        move: { action: string; distance: string } | null;
    };
}

export type UpcastPart =
    | { kind: 'targetCount'; prefix: string; add: number; filter: string[] | null; filterJoined: string }
    | { kind: 'aoeSize'; prefix: string; shape: string }
    | { kind: 'healing'; prefix: string; sides: string; temp: boolean }
    | { kind: 'damage'; prefix: string; sides: string; types: string[] }
    | { kind: 'generic'; prefix: string };

export type UpcastLabel =
    | { kind: 'custom'; label: string; tr: string | null }
    | { kind: 'parts'; parts: UpcastPart[] };

export interface Extra { name: string; body: string }

export interface Duration { kind: 'concentration' | 'plain'; text: string }

export type Body =
    | { kind: 'fallback'; text: string }
    | { kind: 'single'; block: Block }
    | { kind: 'succession'; blocks: Block[]; trigger: Trigger | null; text: Text | null; reaction: boolean }
    | { kind: 'choice'; blocks: Block[]; trigger: Trigger | null; text: Text | null; prompt: ChoicePromptIR | null; reaction: boolean };

export interface MechanicIR {
    name: string;
    duration: Duration | null;
    ritual: boolean;
    upcast: UpcastLabel | null;
    extras: Extra[];
    body: Body;
    /** `locales/<lang>/mechanic.json` `phrases`: exact English string -> translation, for fragments with no template key. */
    phrases?: Record<string, string>;
}

/** Translation table (the ES `data.json`): per-id entries plus `$mechanic.{texts,labels}`. */
export type Translations = Record<string, unknown>;
