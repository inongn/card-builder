import fs from 'node:fs';
import path from 'node:path';
import Ajv, { type ValidateFunction } from 'ajv';
import { lineAt } from './load.js';
import { checkEffectTarget, checkQuery } from './query.js';
import { parseActivityResource } from './resources.js';
import { extractExpressions } from './template.js';
import {
    EFFECT_OPERATIONS, KNOWN_TYPES,
    type ActivityResourceEntry, type Diagnostic, type LoadedFile, type Severity,
} from './types.js';

type Path = Array<string | number>;
type Obj = Record<string, unknown>;

const KNOWN = new Set<string>(KNOWN_TYPES);
const OPERATIONS = new Set<string>(EFFECT_OPERATIONS);
const STATBLOCK_GROUPS = ['companions', 'wildshapes'];
const STATBLOCK_SECTIONS = ['actions', 'bonusActions', 'reactions'] as const;

/** An effect target that is the block list of one activity. */
const BLOCKS_TARGET = /^activities\[id=([^\]]+)\]\.mechanic\.blocks$/;

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

interface Schemas {
    mechanic: ValidateFunction;
    statblockEntry: ValidateFunction;
}

export function loadSchemas(root: string): Schemas {
    const dir = path.join(root, 'data', 'schema');
    const read = (n: string): object => JSON.parse(fs.readFileSync(path.join(dir, `${n}.schema.json`), 'utf8')) as object;
    const ajv = new Ajv({ allErrors: true });
    ajv.addSchema(read('primitives'));
    const mechanic = ajv.compile(read('activityMechanic'));
    const statblockEntry = ajv.compile(read('statblockEntry'));
    return { mechanic, statblockEntry };
}

function pointerToPath(p: string): Path {
    return p.split('/').slice(1).map(s => s.replace(/~1/g, '/').replace(/~0/g, '~')).map(s => (/^\d+$/.test(s) ? Number(s) : s));
}

export interface ValidateOutput {
    diagnostics: Diagnostic[];
    activityResources: ActivityResourceEntry[];
}

export function validate(files: readonly LoadedFile[], root: string): ValidateOutput {
    const diagnostics: Diagnostic[] = [];
    const activityResources: ActivityResourceEntry[] = [];
    const schemas = loadSchemas(root);
    const termsPath = path.join(root, 'locales', 'en', 'terms.json');
    const subjects = new Set<string>(fs.existsSync(termsPath) ? Object.keys((JSON.parse(fs.readFileSync(termsPath, 'utf8')) as { statblockSubjects?: object }).statblockSubjects ?? {}) : []);

    const report = (severity: Severity, code: string, f: LoadedFile, p: Path, nodeId: string, message: string): void => {
        diagnostics.push({ severity, code, file: f.file, line: lineAt(f, p), nodeId, message });
    };

    // ---- Pass 1: library-wide indexes (top-level ids, Resource ids) -----------------------
    const topLevel = new Map<string, LoadedFile>();
    const resourceIds = new Set<string>();
    const withoutBlocks = new Set<string>(); // activities whose mechanic is a single block (no `blocks` list)
    const indexNodes = (node: Obj, cb: (n: Obj) => void): void => {
        cb(node);
        if (Array.isArray(node.children)) for (const c of node.children) if (isObj(c)) indexNodes(c, cb);
    };
    for (const f of files) {
        if (!f.node) continue;
        const id = String(f.node.id);
        const prior = topLevel.get(id);
        if (prior) {
            report('error', 'duplicate-top-level-id', f, [], id, `duplicate top-level id "${id}" (also defined in ${prior.file})`);
        } else {
            topLevel.set(id, f);
        }
        indexNodes(f.node, n => {
            if (typeof n.id !== 'string') return;
            if (n.type === 'Resource') resourceIds.add(n.id);
            if (n.type === 'Activity' && isObj(n.mechanic) && n.mechanic.pattern && !Array.isArray(n.mechanic.blocks)) withoutBlocks.add(n.id);
        });
    }

    // ---- Pass 2: per-file checks ----------------------------------------------------------
    for (const f of files) {
        for (const e of f.doc.errors) {
            diagnostics.push({
                severity: 'error', code: 'yaml-parse', file: f.file,
                line: e.linePos?.[0]?.line ?? 0, nodeId: '', message: `YAML parse error: ${e.message.split('\n')[0]}`,
            });
        }
        for (const w of f.doc.warnings) {
            diagnostics.push({
                severity: 'warning', code: 'yaml-warning', file: f.file,
                line: w.linePos?.[0]?.line ?? 0, nodeId: '', message: `YAML warning: ${w.message.split('\n')[0]}`,
            });
        }
        if (!f.parsedOk) continue;
        if (!f.node) {
            report('warning', 'no-node', f, [], '', 'file does not contain a mapping; nothing is emitted for it');
            continue;
        }

        // Expressions: every string anywhere in the top-level node.
        const scanStrings = (v: unknown, p: Path, nodeId: string): void => {
            if (typeof v === 'string') {
                if (!v.includes('$(')) return;
                for (const ex of extractExpressions(v)) {
                    if (ex.error) report('error', 'bad-expression', f, p, nodeId, `invalid expression $(${ex.body.length > 60 ? ex.body.slice(0, 60) + '...' : ex.body}): ${ex.error}`);
                }
                return;
            }
            if (Array.isArray(v)) { v.forEach((x, i) => scanStrings(x, [...p, i], nodeId)); return; }
            if (isObj(v)) {
                const id = typeof v.id === 'string' ? v.id : nodeId;
                for (const k of Object.keys(v)) scanStrings(v[k], [...p, k], id);
            }
        };
        scanStrings(f.node, [], String(f.node.id));

        // Node tree: top-level node plus `children` recursively.
        const seen = new Map<string, Path>(); // `${type}:${id}` -> first path, per top-level file (E1)
        const visit = (node: Obj, p: Path): void => {
            const nodeId = typeof node.id === 'string' ? node.id : '';
            const type = node.type;
            if (typeof type !== 'string') {
                report('warning', 'missing-type', f, p, nodeId, 'node has no `type`');
            } else if (!KNOWN.has(type)) {
                report('error', 'unknown-type', f, p, nodeId, `unknown node type "${type}"`);
            }

            // E1: identity is (type, id). Same id with different types is allowed; same both is not.
            if (typeof type === 'string' && nodeId !== '' && !nodeId.includes('$(')) {
                const key = `${type}:${nodeId}`;
                const first = seen.get(key);
                if (first) {
                    report('error', 'duplicate-node', f, p, nodeId, `duplicate ${type} id "${nodeId}" in this file (first at line ${lineAt(f, first)})`);
                } else {
                    seen.set(key, p);
                }
            }

            if (node.minLevel !== undefined && !(Number.isInteger(node.minLevel) && (node.minLevel as number) >= 1)) {
                report('error', 'bad-min-level', f, [...p, 'minLevel'], nodeId, `minLevel must be a positive integer, got ${JSON.stringify(node.minLevel)}`);
            }

            switch (type) {
                case 'Effect': checkEffect(node, p, nodeId); break;
                case 'Reference': checkReference(node, p, nodeId); break;
                case 'Slot': checkSlot(node, p, nodeId); break;
                case 'Activity': checkActivity(node, p, nodeId); break;
                case 'Folder':
                    // The builder list shows a Folder's `summary`; `description` is only read for Traits.
                    if (node.description !== undefined) report('error', 'folder-description', f, [...p, 'description'], nodeId, 'Folder has a `description`, which is not used: write a one-sentence `summary`');
                    break;
                case 'Statblock': checkStatblock(node, p, nodeId); break;
                case 'Resource': checkFlag(node, 'hitDie', p, nodeId); break;
                case 'Skill':
                case 'Save':
                    // The engine derives the `bonus` of a Skill/Save without one from its `stat` and `proficiency`.
                    if (node.bonus === undefined && typeof node.stat !== 'string') {
                        report('error', 'check-no-stat', f, p, nodeId, `${type} has neither a \`bonus\` nor a \`stat\` to derive it from`);
                    }
                    break;
                default: break;
            }

            if (Array.isArray(node.children)) {
                node.children.forEach((c, i) => {
                    if (isObj(c)) visit(c, [...p, 'children', i]);
                    else report('error', 'bad-child', f, [...p, 'children', i], nodeId, 'child is not a mapping');
                });
            }
        };

        const checkEffect = (n: Obj, p: Path, nodeId: string): void => {
            const op = n.operation;
            if (typeof op !== 'string' || !OPERATIONS.has(op)) {
                report('error', 'bad-operation', f, [...p, 'operation'], nodeId, `unknown Effect operation ${JSON.stringify(op)}`);
            }
            const t = n.target;
            if (typeof t === 'string') {
                if (!t.includes('$(')) {
                    const err = checkEffectTarget(t);
                    if (err) report('error', 'bad-effect-target', f, [...p, 'target'], nodeId, `Effect target "${t}": ${err}`);
                    const into = t.match(BLOCKS_TARGET);
                    if (into && op === 'push' && withoutBlocks.has(into[1])) {
                        report('error', 'push-into-missing-blocks', f, [...p, 'target'], nodeId, `Effect target "${t}": activity "${into[1]}" has no \`blocks\`, so the push would hide its base text; push to its \`payloads\` instead`);
                    }
                }
            } else {
                report('error', 'bad-effect-target', f, [...p, 'target'], nodeId, `Effect target must be a string, got ${t === undefined ? 'nothing' : JSON.stringify(t)}`);
            }
        };

        const checkReference = (n: Obj, p: Path, nodeId: string): void => {
            const key = (['reference', 'target', 'value'] as const).find(k => n[k] !== undefined && n[k] !== null && n[k] !== '');
            if (!key) { report('error', 'unknown-reference', f, p, nodeId, 'Reference has no reference/target/value'); return; }
            const raw = n[key];
            const list = Array.isArray(raw) ? raw : [raw];
            list.forEach((id, i) => {
                const at = Array.isArray(raw) ? [...p, key, i] : [...p, key];
                if (typeof id !== 'string') { report('error', 'unknown-reference', f, at, nodeId, `Reference target must be a string, got ${JSON.stringify(id)}`); return; }
                if (id.includes('$(')) return; // dynamic, resolved at runtime
                if (!topLevel.has(id)) report('error', 'unknown-reference', f, at, nodeId, `Reference target "${id}" does not exist`);
            });
        };

        const checkSlot = (n: Obj, p: Path, nodeId: string): void => {
            for (const key of ['target', 'tags'] as const) {
                const v = n[key];
                if (v === undefined || v === null) continue;
                const strs = Array.isArray(v) ? v : [v];
                if (!strs.every(s => typeof s === 'string')) {
                    report('error', 'bad-query', f, [...p, key], nodeId, `Slot ${key} must be a string or list of strings`);
                    continue;
                }
                const joined = (strs as string[]).join(' OR ');
                if (joined.includes('$(')) continue; // dynamic
                const err = checkQuery(joined);
                if (err) report('error', 'bad-query', f, [...p, key], nodeId, `Slot ${key} "${joined}": ${err}`);
            }
        };

        // `spellLevel` is the spell's level (0 = cantrip); the `cantrip` / `levelNSpell` tags and the slot resource must agree with it.
        const checkSpellLevel = (n: Obj, p: Path, nodeId: string): void => {
            const tags = Array.isArray(n.tags) ? n.tags.map(String) : [];
            const tagLevels = tags.flatMap(t => (t === 'cantrip' ? [0] : /^level(\d)Spell$/.test(t) ? [Number(t[5])] : []));
            const level = n.spellLevel;
            if (level === undefined) {
                if (tagLevels.length > 0) report('error', 'spell-level-missing', f, p, nodeId, `spell tagged ${tags.filter(t => t === 'cantrip' || /^level\dSpell$/.test(t)).join(', ')} has no spellLevel`);
                return;
            }
            if (!(Number.isInteger(level) && (level as number) >= 0 && (level as number) <= 9)) {
                report('error', 'bad-spell-level', f, [...p, 'spellLevel'], nodeId, `spellLevel must be an integer from 0 (cantrip) to 9, got ${JSON.stringify(level)}`);
                return;
            }
            if (tagLevels.length !== 1 || tagLevels[0] !== level) {
                report('error', 'spell-level-mismatch', f, [...p, 'spellLevel'], nodeId, `spellLevel ${String(level)} does not match the tags (${tagLevels.length === 0 ? 'none of cantrip / levelNSpell' : tagLevels.join(', ')})`);
            }
            const slot = typeof n.resource === 'string' ? /^level(\d)SpellSlot$/.exec(n.resource) : null;
            if (slot && Number(slot[1]) !== level) {
                report('error', 'spell-level-mismatch', f, [...p, 'spellLevel'], nodeId, `spellLevel ${String(level)} does not match the slot resource ${String(n.resource)}`);
            }
        };

        const checkActivity = (n: Obj, p: Path, nodeId: string): void => {
            checkFlag(n, 'coreAction', p, nodeId);
            checkSpellLevel(n, p, nodeId);
            if (n.collects !== undefined && typeof n.collects !== 'string') report('error', 'bad-collects', f, [...p, 'collects'], nodeId, `collects must be a Resource field name (e.g. sr), got ${JSON.stringify(n.collects)}`);
            if (n.mechanic !== undefined) {
                if (!schemas.mechanic(n.mechanic)) {
                    const errs = schemas.mechanic.errors ?? [];
                    // anyOf reports every branch; the deepest errors point at the payload that is actually wrong.
                    // A payload is tried against every type: the `type` constant mismatches of the other types are noise.
                    const relevant = errs.filter(e => e.keyword !== 'const' && e.keyword !== 'anyOf');
                    const ranked = [...(relevant.length > 0 ? relevant : errs)].sort((x, y) => y.instancePath.length - x.instancePath.length);
                    const first = ranked[0];
                    const detail = ranked.slice(0, 3).map(e => `${e.instancePath || '/'} ${e.message ?? ''}`).join('; ');
                    report('error', 'mechanic-schema', f, [...p, 'mechanic', ...pointerToPath(first?.instancePath ?? '')], nodeId, `mechanic fails activityMechanic schema: ${detail}`);
                }
            }
            // An Activity shows its `summary` (narrative) or its mechanic block; `description` is not read for activities.
            if (n.description !== undefined) {
                report('error', 'activity-description', f, [...p, 'description'], nodeId, 'Activity has a `description`, which is not used: write a `summary` (narrative) or a mechanic block');
            }
            const raw = n.resource;
            const parsed = parseActivityResource(raw, resourceIds);
            activityResources.push({ file: f.file, line: lineAt(f, [...p, 'resource']) || lineAt(f, p), nodeId, raw, parsed });
            const dynamic = (Array.isArray(raw) ? raw : [raw]).some(x => typeof x === 'string' && x.includes('$('));
            if (!parsed && !dynamic) {
                report('warning', 'unknown-resource', f, [...p, 'resource'], nodeId, `Activity resource ${JSON.stringify(raw)} is neither a Resource id, a spell slot, a "<n> <resource>" cost nor "limited"`);
            }
        };

        const checkFlag = (n: Obj, key: string, p: Path, nodeId: string): void => {
            if (n[key] !== undefined && typeof n[key] !== 'boolean') report('error', 'bad-flag', f, [...p, key], nodeId, `${key} must be true or false, got ${JSON.stringify(n[key])}`);
        };

        const checkStatblock = (n: Obj, p: Path, nodeId: string): void => {
            if (n.group !== undefined && !STATBLOCK_GROUPS.includes(String(n.group))) {
                report('error', 'bad-statblock-group', f, [...p, 'group'], nodeId, `statblock group must be one of ${STATBLOCK_GROUPS.join(', ')}, got ${JSON.stringify(n.group)}`);
            }
            if (n.subject !== undefined && !(typeof n.subject === 'string' && subjects.has(n.subject))) {
                report('error', 'bad-statblock-subject', f, [...p, 'subject'], nodeId, `statblock subject must be a key of statblockSubjects in locales/en/terms.json (${[...subjects].join(', ')}), got ${JSON.stringify(n.subject)}`);
            }
            for (const section of STATBLOCK_SECTIONS) {
                const entries = n[section];
                if (entries === undefined) continue;
                if (!Array.isArray(entries)) { report('error', 'statblock-entry', f, [...p, section], nodeId, `${section} must be a list`); continue; }
                const ids = new Set<string>();
                entries.forEach((entry: unknown, i) => {
                    // Legacy prose entries (no mechanic) are not covered by the schema yet.
                    if (!isObj(entry) || entry.mechanic === undefined) return;
                    const at: Path = [...p, section, i];
                    const label = typeof entry.name === 'string' ? entry.name : String(i);
                    if (!schemas.statblockEntry(entry)) {
                        const errs = schemas.statblockEntry.errors ?? [];
                        const detail = errs.slice(0, 3).map(e => `${e.instancePath || '/'} ${e.message ?? ''}`).join('; ');
                        report('error', 'statblock-entry', f, [...at, ...pointerToPath(errs[0]?.instancePath ?? '')], nodeId, `${section} "${label}" fails statblockEntry schema: ${detail}`);
                        return;
                    }
                    const eid = String(entry.id);
                    if (ids.has(eid)) report('error', 'statblock-duplicate-entry', f, [...at, 'id'], nodeId, `duplicate id "${eid}" within ${section}`);
                    ids.add(eid);
                });
            }
        };

        visit(f.node, []);
    }

    return { diagnostics, activityResources };
}
