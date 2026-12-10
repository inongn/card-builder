import type { Block, ClauseCtx, Dice, Duration, Payload, PayloadList, Text, Trigger, UpcastLabel } from '../ir';
import type { Segment } from './model';

export type LabelKey = 'hit' | 'hitOrMiss' | 'miss' | 'crit' | 'failure' | 'success' | 'failureOrSuccess' | 'trigger' | 'repeat' | 'move' | 'upcast';

/**
 * One language's words for the play model. The short forms are pure functions of IR fields; `prose` is the language's
 * renderer, used only where the data is free text or a clause has no short form.
 */
export interface PlayWords {
    labels: Record<LabelKey, string>;
    /** "DEX DC 15". */
    dc(ability: string, dc: string): string;
    /** A dice expression as the chip shows it (with its minimum). */
    dice(d: Dice): string;
    /** "Fire"; `types` joined with "or". */
    damageTypes(types: string[]): string;
    /** "HP" / "Temp HP" after a healing roll. */
    heal(temp: boolean): string;
    /** "On hit" / "On melee hit". */
    onHit(classification: string | null): string;
    /** "×3": rays, darts, beams. */
    times(n: string): string;
    /** A range in short units ("60 ft", "Touch"); `''` for self. */
    distance(range: string): string;
    /** A thrown weapon's reach: "5 ft or 20/60 ft". */
    thrown(reach: string, normal: number, long: number): string;
    /** "15-ft Cone", "20-ft-radius Sphere". */
    area(shape: string, size: string): string;
    /** "20-ft-radius Sphere within 150 ft", "Up to 3 creatures within 60 ft". */
    within(what: string, distance: string): string;
    /** Area placed on the triggering target. */
    areaOnTarget(area: string): string;
    /** "15-ft Cone or 30-ft Line". */
    either(list: string[]): string;
    /** "Up to 3 creatures" / "Creatures of your choice" (`count` null). */
    targets(count: string | null, filter: string[] | null): string;
    /** A one-creature target with a filter ("Humanoid"); `''` without one. */
    targetKind(filter: string[] | null): string;
    difficultTerrain: string;
    heavilyObscured: string;
    /** "Action", "Bonus Action". */
    action(action: string): string;
    /** The move clause of an area: "Action, up to 60 ft". */
    moveArea(action: string, distance: string): string;
    halfDamage: string;
    reliable: string;
    pool: string;
    ritual: string;
    /** "Conc. 10 min", "8 hr". */
    duration(d: Duration): string;
    /** The short phrase of an area event ("enters"), or null when the event has none. */
    areaEvent(event: string): string | null;
    /** Area events joined into one line ("On cast, enters, or starts its turn there"). */
    areaEvents(phrases: string[]): string;
    /** A payload's short form ("Prone", "AC +2", "Speed +10 ft"), or null when it has none. */
    effect(p: Payload, ctx: ClauseCtx): Segment[] | null;
    /** A block's title (a choice option's name). */
    title(b: Block): string;
    /** A free-text field in this language. */
    text(t: Text): string;
    prose: {
        /** Prepares the renderer for one IR (Spanish phrase table). */
        begin(phrases: Record<string, string> | undefined): void;
        block(b: Block): string;
        blockText(b: Block): string;
        payloads(list: PayloadList, ctx: ClauseCtx): string;
        trigger(t: Trigger): string;
        upcast(u: UpcastLabel): string;
        /** An extra paragraph's body in this language. */
        extra(body: string): string;
    };
}
