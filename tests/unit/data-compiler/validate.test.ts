import { mkdirSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { compileData, hasErrors, type Diagnostic } from '../../../tools/data-compiler/index.js';
import { checkEffectTarget, checkQuery } from '../../../tools/data-compiler/query.js';
import { checkExpression, extractExpressions } from '../../../tools/data-compiler/template.js';

const REPO = resolve(__dirname, '../../..');
const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop() as string, { recursive: true, force: true }); });

/** A scratch repo root: real schemas plus the given data files. */
function scratch(files: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), 'aspida-data-'));
    dirs.push(root);
    cpSync(join(REPO, 'data', 'schema'), join(root, 'data', 'schema'), { recursive: true });
    mkdirSync(join(root, 'locales', 'en'), { recursive: true });
    cpSync(join(REPO, 'locales', 'en', 'terms.json'), join(root, 'locales', 'en', 'terms.json'));
    for (const [rel, text] of Object.entries(files)) {
        const abs = join(root, 'data', rel);
        mkdirSync(join(abs, '..'), { recursive: true });
        writeFileSync(abs, text);
    }
    return root;
}
const run = (files: Record<string, string>): Diagnostic[] => compileData({ root: scratch(files) }).diagnostics;
const errorsOf = (ds: Diagnostic[], code: string): Diagnostic[] => ds.filter(d => d.severity === 'error' && d.code === code);

describe('real data', () => {
    it('has no unlisted errors (known issues are warnings)', () => {
        expect(hasErrors(compileData())).toBe(false);
    });
});

describe('diagnostics', () => {
    it('rejects a push into the blocks of an activity that has none (it would hide the base text)', () => {
        const activity = (id: string, mechanic: string) => `id: ${id}\ntype: Activity\nsummary: s\nmechanic: ${mechanic}\n`;
        const effect = (id: string, on: string) => `id: ${id}\ntype: Effect\ntarget: activities[id=${on}].mechanic.blocks\noperation: push\nvalue: [{pattern: automatic, text: t}]\n`;
        const ds = run({
            'a.yml': activity('single', '{pattern: automatic, text: t}'),
            'b.yml': activity('several', '{mode: succession, blocks: [{pattern: automatic, text: t}]}'),
            'c.yml': effect('bad', 'single'),
            'd.yml': effect('good', 'several'),
        });
        expect(errorsOf(ds, 'push-into-missing-blocks').map(d => d.nodeId)).toEqual(['bad']);
    });

    it('rejects a `description` on an Activity (top level and nested), not on other nodes', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Activity\nsummary: s\ndescription: d\n',
            'b.yml': 'id: b\ntype: Folder\nsummary: fine\nchildren:\n  - id: c\n    type: Activity\n    description: nested\n',
        });
        const e = errorsOf(ds, 'activity-description');
        expect(e.map(d => d.nodeId).sort()).toEqual(['a', 'c']);
        expect(e[0].line).toBeGreaterThan(0);
    });

    it('rejects a `description` on a Folder (top level and nested), not on a Trait', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\ndescription: d\n',
            'b.yml': 'id: b\ntype: Folder\nsummary: s\nchildren:\n  - id: c\n    type: Folder\n    description: nested\n  - id: t\n    type: Trait\n    description: body\n',
        });
        const e = errorsOf(ds, 'folder-description');
        expect(e.map(d => d.nodeId).sort()).toEqual(['a', 'c']);
    });

    it('rejects a minLevel that is not a positive integer', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Folder\nchildren:\n  - {id: b, type: Attribute, minLevel: 0}\n  - {id: c, type: Attribute, minLevel: x}\n  - {id: d, type: Attribute, minLevel: 3}\n' });
        expect(errorsOf(ds, 'bad-min-level').map(d => d.nodeId)).toEqual(['b', 'c']);
    });

    it('checks the statblock group and subject, and the boolean node flags', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n'
                + '  - {id: s1, type: Statblock, group: companions, subject: familiar}\n'
                + '  - {id: s2, type: Statblock, group: pets}\n'
                + '  - {id: s3, type: Statblock, subject: dragon}\n'
                + '  - {id: r1, type: Resource, hitDie: yes please}\n'
                + '  - {id: x1, type: Activity, summary: s, coreAction: sure}\n',
        });
        expect(errorsOf(ds, 'bad-statblock-group').map(d => d.nodeId)).toEqual(['s2']);
        expect(errorsOf(ds, 'bad-statblock-subject').map(d => d.nodeId)).toEqual(['s3']);
        expect(errorsOf(ds, 'bad-flag').map(d => d.nodeId)).toEqual(['r1', 'x1']);
    });

    it('checks spellLevel against the tags and the slot resource', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Activity\nsummary: s\nspellLevel: 3\nresource: level3SpellSlot\ntags: [level3Spell]\n',
            'b.yml': 'id: b\ntype: Activity\nsummary: s\nspellLevel: 2\ntags: [level3Spell]\n',
            'c.yml': 'id: c\ntype: Activity\nsummary: s\ntags: [cantrip]\n',
            'd.yml': 'id: d\ntype: Activity\nsummary: s\nspellLevel: 1\nresource: level2SpellSlot\ntags: [level1Spell]\n',
            'e.yml': 'id: e\ntype: Activity\nsummary: s\nspellLevel: 12\n',
        });
        expect(errorsOf(ds, 'spell-level-mismatch').map(d => d.nodeId).sort()).toEqual(['b', 'd']);
        expect(errorsOf(ds, 'spell-level-missing').map(d => d.nodeId)).toEqual(['c']);
        expect(errorsOf(ds, 'bad-spell-level').map(d => d.nodeId)).toEqual(['e']);
    });

    it('requires a stat on a Skill or Save without a bonus', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - {id: s1, type: Skill, stat: dex}\n  - {id: s2, type: Skill}\n  - {id: s3, type: Save, bonus: 2}\n  - {id: s4, type: Save}\n',
        });
        expect(errorsOf(ds, 'check-no-stat').map(d => d.nodeId)).toEqual(['s2', 's4']);
    });

    it('reports YAML parse failures with file:line', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Folder\nchildren: [\n' });
        const e = errorsOf(ds, 'yaml-parse');
        expect(e).toHaveLength(1);
        expect(e[0].file).toBe('data/a.yml');
        expect(e[0].line).toBeGreaterThan(0);
    });

    it('reports duplicate top-level ids and falls back to the file basename', () => {
        const ds = run({ 'a/x.yml': 'type: Folder\n', 'b/x.yml': 'type: Folder\n' });
        expect(errorsOf(ds, 'duplicate-top-level-id')).toHaveLength(1);
    });

    it('rejects unknown node types (nested too), with the right line', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Folder\nchildren:\n  - id: b\n    type: Bogus\n' });
        const e = errorsOf(ds, 'unknown-type');
        expect(e).toHaveLength(1);
        expect(e[0]).toMatchObject({ file: 'data/a.yml', line: 4, nodeId: 'b' });
    });

    it('does not mistake mechanic block types for node types', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Activity\nmechanic:\n  type: text\n  text: hi\n' });
        expect(errorsOf(ds, 'unknown-type')).toEqual([]);
    });

    it('E1: same id with different types in one file is allowed', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - id: rage\n    type: Activity\n  - id: rage\n    type: Resource\n  - id: rage\n    type: Form\n',
        });
        expect(errorsOf(ds, 'duplicate-node')).toEqual([]);
    });

    it('E1: same id and same type in one file is an error', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - id: rage\n    type: Effect\n    target: a.b\n    operation: set\n  - id: rage\n    type: Effect\n    target: a.b\n    operation: set\n',
        });
        const e = errorsOf(ds, 'duplicate-node');
        expect(e).toHaveLength(1);
        expect(e[0].line).toBe(8);
    });

    it('E1: the same (type, id) in different files is fine', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - id: x\n    type: Resource\n',
            'b.yml': 'id: b\ntype: Folder\nchildren:\n  - id: x\n    type: Resource\n',
        });
        expect(errorsOf(ds, 'duplicate-node')).toEqual([]);
    });

    it('validates Effect operations and targets', () => {
        const ds = run({
            'a.yml': [
                'id: a', 'type: Folder', 'children:',
                '  - { type: Effect, target: attributes.ac, operation: bump }',
                '  - { type: Effect, target: "activities[x.y].z[", operation: set }',
                '  - { type: Effect, target: "activities[(x].extra", operation: set }',
                '  - { type: Effect, target: "$(local.t)", operation: set }',
                '  - { type: Effect, target: "activities[rage].description[\\"foo bar\\"]", operation: replace }',
            ].join('\n'),
        });
        expect(errorsOf(ds, 'bad-operation')).toHaveLength(1);
        expect(errorsOf(ds, 'bad-effect-target').length).toBeGreaterThanOrEqual(1);
        // dynamic and substring-suffixed targets are fine
        expect(errorsOf(ds, 'bad-effect-target').every(d => d.line !== 7 && d.line !== 8)).toBe(true);
    });

    it('validates Reference targets', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - { type: Reference, target: b }\n  - { type: Reference, target: nope }\n  - { type: Reference, target: "$(local.x)" }\n',
            'b.yml': 'type: Trait\n',
        });
        const e = errorsOf(ds, 'unknown-reference');
        expect(e).toHaveLength(1);
        expect(e[0].line).toBe(5);
    });

    it('validates Slot queries', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Folder\nchildren:\n  - { type: Slot, id: s1, target: "a AND (b OR c)" }\n  - { type: Slot, id: s2, target: "a AND (b" }\n  - { type: Slot, id: s3, tags: "$(local.q)" }\n',
        });
        const e = errorsOf(ds, 'bad-query');
        expect(e).toHaveLength(1);
        expect(e[0].nodeId).toBe('s2');
    });

    it('validates $(...) expressions', () => {
        const ds = run({
            'a.yml': 'id: a\ntype: Trait\ndescription: "ok $(meta.level + 1) and bad $(meta.level +) and $(1 + $(2))"\n',
        });
        const e = errorsOf(ds, 'bad-expression');
        expect(e).toHaveLength(1);
        expect(e[0].line).toBe(3);
    });

    it('validates Activity mechanic against the schema', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Activity\nmechanic:\n  type: nonsense\n' });
        expect(errorsOf(ds, 'mechanic-schema').length).toBe(1);
    });

    it('validates statblock entries with a mechanic and duplicate entry ids', () => {
        const entry = '    - { id: bite, name: Bite, mechanic: { type: bogus } }';
        const ds = run({ 'a.yml': `id: sb\ntype: Statblock\nactions:\n${entry}\n` });
        expect(errorsOf(ds, 'statblock-entry')).toHaveLength(1);
    });

    it('warns (not errors) on unknown Activity resource forms', () => {
        const ds = run({ 'a.yml': 'id: a\ntype: Activity\nresource: no such thing\n' });
        expect(ds.filter(d => d.code === 'unknown-resource' && d.severity === 'warning')).toHaveLength(1);
    });
});

describe('query grammar', () => {
    it.each([
        'a', 'a AND b', 'a OR b', 'a, b', 'NOT a', 'a NOT b', 'a b', '(a OR b) AND c', 'level>=3', 'school=evocation',
        "name='x'", 'movement.fly', 'a AND NOT (b OR c)',
    ])('accepts %s', q => expect(checkQuery(q)).toBeNull());

    it.each(['', '   ', '(a', 'a)', '()', 'a AND', 'OR a', 'a OR', 'a!=b', 'a=', '>=3'])('rejects "%s"', q => {
        expect(checkQuery(q)).not.toBeNull();
    });

    it.each([
        'attributes.ac', 'activities[rage].description', 'activities[a OR b].mechanic.hit.0', 'actions[id=bite].damage',
        'activities[rage].description["a substring"]',
    ])('accepts effect target %s', t => expect(checkEffectTarget(t)).toBeNull());

    it.each(['', 'a..b', 'activities[].x', 'activities[(a].x', 'a b.c', 'a.[x]'])('rejects effect target "%s"', t => {
        expect(checkEffectTarget(t)).not.toBeNull();
    });
});

describe('template scan', () => {
    it('uses the evaluator balanced-paren scan', () => {
        expect(extractExpressions('x $(Math.max(1, 2)) y').map(e => e.body)).toEqual(['Math.max(1, 2)']);
        expect(extractExpressions('$(a + $(b))').map(e => e.body)).toEqual(['a + 0', 'b']);
        expect(extractExpressions('$(unbalanced')[0].error).toBeDefined();
    });
    it('requires a single expression', () => {
        expect(checkExpression('a + b')).toBeNull();
        expect(checkExpression('a) + (b')).not.toBeNull();
        expect(checkExpression('a;b')).not.toBeNull();
        expect(checkExpression('')).not.toBeNull();
    });
});
