/**
 * The play screen's model of an activity: a first row (what the action rolls and deals) and short lines under it.
 *
 * Built from the mechanic IR by `buildPlayAction`, never from rendered prose. Each language supplies its words through
 * `PlayWords`; free text the data has no structure for stays prose (`kind: 'prose'`, Markdown from the renderer).
 */

export type RollRole = 'attack' | 'damage' | 'heal' | 'other';

export type Segment =
    /** Plain words. */
    | { kind: 'text'; text: string }
    /** An outcome or clause label, shown in italics with its colon ("Failure:"). */
    | { kind: 'label'; text: string }
    /** A rollable formula: `formula` is what the roller gets, `text` what the chip shows (with its minimum). */
    | { kind: 'roll'; formula: string; text: string; role: RollRole }
    /** A saving throw: ability and DC ("DEX DC 15"). */
    | { kind: 'dc'; text: string }
    /** A short marker ("On hit", "×3"). */
    | { kind: 'tag'; text: string }
    /** Markdown the renderer wrote, for free text and clauses with no short form. */
    | { kind: 'prose'; markdown: string };

export type Line = Segment[];

/** One option of a choice that does not lead the action: its name, its own first-row segments and lines. */
export interface PlayOption {
    name: string;
    head: Segment[];
    lines: Line[];
}

export interface PlayAction {
    /** What follows the name on the first row: how it lands, its damage with type, a count. The cost is the screen's. */
    head: Segment[];
    /** Lines under the first row: reach and duration, trigger, outcomes, later steps, repeat, upcast. */
    lines: Line[];
    /** The other options of a choice, shown as sub-rows. */
    options: PlayOption[];
}

export const EMPTY_PLAY_ACTION: PlayAction = { head: [], lines: [], options: [] };

/** A compact text form of a play action, for tests and the golden corpus: `[roll]`, `{DC}`, `<tag>`, `_label_`. */
export function playActionText(a: PlayAction): string[] {
    const seg = (s: Segment): string => {
        switch (s.kind) {
            case 'roll': return `[${s.text}]`;
            case 'dc': return `{${s.text}}`;
            case 'tag': return `<${s.text}>`;
            case 'label': return `_${s.text}_`;
            case 'prose': return s.markdown;
            default: return s.text;
        }
    };
    const line = (l: Line) => l.map(seg).join(' ');
    const out = [`# ${line(a.head)}`.trimEnd(), ...a.lines.map(l => `  ${line(l)}`)];
    for (const o of a.options) {
        out.push(`> ${o.name}: ${line(o.head)}`.trimEnd());
        for (const l of o.lines) out.push(`>   ${line(l)}`);
    }
    return out;
}
