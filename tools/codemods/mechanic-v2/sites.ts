/**
 * Finds every free-text site inside `mechanic:` blocks of the YAML data (read-only).
 * Uses the loader of the data compiler, so each file is a `yaml` Document (comments/formatting are
 * untouched; the `docPath` of a site is what a later write mode would edit through `doc.setIn`).
 */
import { loadAll, lineAt } from '../../data-compiler/load.js';

export type Path = Array<string | number>;
export type Obj = Record<string, unknown>;

export type SiteKind =
    | 'payload-text' | 'mechanic-text' | 'typed-payload-text' | 'aura-text' | 'trigger-text'
    | 'target-filter' | 'upcast-label' | 'end-text' | 'savefilter-text' | 'target-text' | 'other-text';

export interface Site {
    file: string;
    line: number;
    activityId: string;
    /** Id of the top-level node of the file (scopes ids that repeat across statblocks). */
    topId: string;
    /** Path inside the activity, starting at `mechanic`. */
    path: Path;
    /** Path inside the YAML document. */
    docPath: Path;
    kind: SiteKind;
    original: string;
    /** The object that owns the text (payload, block, trigger...). */
    owner: Obj;
    /** The enclosing mechanic block (for block-level sites it equals `owner`). */
    block: Obj;
    /** Spell display names by id (data/spells), for `cast` proposals. */
    isSpellFile: boolean;
}

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** `mechanic.blocks[0].hit[1].text` */
export function pathString(p: Path): string {
    return p.map((s, i) => (typeof s === 'number' ? `[${s}]` : i === 0 ? s : `.${s}`)).join('');
}

const PAYLOAD_KEYS = ['payloads', 'hit', 'miss', 'crit', 'hitOrMiss', 'failure', 'failureOrSuccess', 'success'];

export interface Collected {
    sites: Site[];
    /** spell display name -> spell id */
    spellIds: Map<string, string>;
}

export function collectSites(root: string): Collected {
    const sites: Site[] = [];
    const spellIds = new Map<string, string>();
    for (const f of loadAll(root)) {
        if (!f.node) continue;
        const topId = String(f.node.id);
        const isSpellFile = f.file.startsWith('data/spells/');
        if (isSpellFile && f.node.type === 'Activity' && typeof f.node.name === 'string') spellIds.set(f.node.name, String(f.node.id));
        
        const add = (
            activityId: string, path: Path, docPath: Path, kind: SiteKind, original: string, owner: Obj, block: Obj,
        ): void => {
            sites.push({ file: f.file, topId, line: lineAt(f, docPath), activityId, path, docPath, kind, original, owner, block, isSpellFile });
        };

        const visitText = (aid: string, ap: Path, dp: Path, o: Obj, block: Obj, kind: SiteKind): void => {
            if (typeof o.text === 'string') add(aid, [...ap, 'text'], [...dp, 'text'], kind, o.text, o, block);
        };

        const visitTarget = (aid: string, ap: Path, dp: Path, t: Obj, block: Obj): void => {
            visitText(aid, ap, dp, t, block, 'target-text');
            if (typeof t.filter === 'string') add(aid, [...ap, 'filter'], [...dp, 'filter'], 'target-filter', t.filter, t, block);
            else if (Array.isArray(t.filter)) {
                t.filter.forEach((s, i) => {
                    if (typeof s === 'string') add(aid, [...ap, 'filter', i], [...dp, 'filter', i], 'target-filter', s, t, block);
                });
            }
        };

        const visitTrigger = (aid: string, ap: Path, dp: Path, t: unknown, block: Obj): void => {
            if (!isObj(t)) return;
            visitText(aid, ap, dp, t, block, 'trigger-text');
            if (isObj(t.saveFilter)) visitText(aid, [...ap, 'saveFilter'], [...dp, 'saveFilter'], t.saveFilter, block, 'savefilter-text');
        };

        const visitPayload = (aid: string, ap: Path, dp: Path, p: unknown, block: Obj): void => {
            if (!isObj(p)) return;
            const kind: SiteKind = p.type === 'text' ? 'payload-text' : 'typed-payload-text';
            visitText(aid, ap, dp, p, block, kind);
            if (isObj(p.healing)) visitText(aid, [...ap, 'healing'], [...dp, 'healing'], p.healing, block, 'typed-payload-text');
            if (isObj(p.end)) visitText(aid, [...ap, 'end'], [...dp, 'end'], p.end, block, 'end-text');
            if (isObj(p.saveFilter)) visitText(aid, [...ap, 'saveFilter'], [...dp, 'saveFilter'], p.saveFilter, block, 'savefilter-text');
            // SaveSuccessOutcome nests a payload list
            if (p.payloads !== undefined) visitPayloadList(aid, [...ap, 'payloads'], [...dp, 'payloads'], p.payloads, block);
            if (Array.isArray(p.options)) {
                p.options.forEach((o, i) => {
                    if (!isObj(o)) return;
                    visitText(aid, [...ap, 'options', i], [...dp, 'options', i], o, block, 'typed-payload-text');
                    if (o.payloads !== undefined) visitPayloadList(aid, [...ap, 'options', i, 'payloads'], [...dp, 'options', i, 'payloads'], o.payloads, block);
                });
            }
        };

        const visitPayloadList = (aid: string, ap: Path, dp: Path, v: unknown, block: Obj): void => {
            if (Array.isArray(v)) v.forEach((p, i) => visitPayload(aid, [...ap, i], [...dp, i], p, block));
            else visitPayload(aid, ap, dp, v, block);
        };

        const visitBlock = (aid: string, ap: Path, dp: Path, b: Obj): void => {
            visitText(aid, ap, dp, b, b, b.pattern === 'aura' ? 'aura-text' : 'mechanic-text');
            visitTrigger(aid, [...ap, 'trigger'], [...dp, 'trigger'], b.trigger, b);
            if (isObj(b.target)) visitTarget(aid, [...ap, 'target'], [...dp, 'target'], b.target, b);
            if (isObj(b.upcast) && isObj(b.upcast.display) && typeof b.upcast.display.label === 'string') {
                add(aid, [...ap, 'upcast', 'display', 'label'], [...dp, 'upcast', 'display', 'label'], 'upcast-label', b.upcast.display.label, b.upcast.display, b);
            }
            if (isObj(b.healing)) visitText(aid, [...ap, 'healing'], [...dp, 'healing'], b.healing, b, 'typed-payload-text');
            for (const k of PAYLOAD_KEYS) if (b[k] !== undefined) visitPayloadList(aid, [...ap, k], [...dp, k], b[k], b);
            if (Array.isArray(b.blocks)) {
                b.blocks.forEach((c, i) => { if (isObj(c)) visitBlock(aid, [...ap, 'blocks', i], [...dp, 'blocks', i], c); });
            }
        };

        // Any map holding a `mechanic` key is an activity or statblock entry.
        const find = (v: unknown, dp: Path, ap: Path, aid: string): void => {
            if (Array.isArray(v)) { v.forEach((x, i) => find(x, [...dp, i], ap, aid)); return; }
            if (!isObj(v)) return;
            const id = typeof v.id === 'string' ? v.id : aid;
            if (isObj(v.mechanic)) visitBlock(id, ['mechanic'], [...dp, 'mechanic'], v.mechanic);
            for (const [k, c] of Object.entries(v)) if (k !== 'mechanic') find(c, [...dp, k], ap, id);
        };
        find(f.node, [], [], topId);
    }
    return { sites, spellIds };
}
