// Corpus definitions. Each corpus lists lazy entries { file, compute(baseline?) } where `file`
// is the path under tests/golden/ and compute() returns plain JSON. Everything producer
// specific goes through the producer contract (see producer.mjs); this file is
// producer-independent and must keep working unchanged for a future producer.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const GOLDEN_DIR = path.resolve(HERE, '../../tests/golden');

export const MAX_LEVEL = 8; // data/base.yml: input `level`, max: 8
export const CORPUS_NAMES = ['engine', 'formatter', 'builder', 'codec'];

const clone = (x) => JSON.parse(JSON.stringify(x));

export function withLevel(recipe, level) {
    const r = clone(recipe);
    const input = r.inputs.find(i => i.path.length === 1 && i.path[0].id === 'level');
    if (input) input.value = level;
    else r.inputs.push({ path: [{ id: 'level' }], value: level });
    return r;
}

export function recipeLevel(recipe) {
    const input = recipe.inputs.find(i => i.path.length === 1 && i.path[0].id === 'level');
    return input ? input.value : null;
}

function loadFuzz() {
    const f = path.join(GOLDEN_DIR, 'fuzz-recipes.json');
    if (!fs.existsSync(f)) throw new Error(`missing ${f}; run node tools/golden/makeFuzzRecipes.mjs`);
    return JSON.parse(fs.readFileSync(f, 'utf8')).recipes;
}

// A full caster used as formatting context for the debug-all-activities list.
const CONTEXT_SAMPLE_ID = 'sample_wizard_abjurer';

export async function buildCorpora(P, ctx) {
    const samples = await P.listSamples();
    const fuzz = loadFuzz();
    const byId = new Map(samples.map(s => [s.id, s]));

    const engine = [];
    for (const s of samples) {
        engine.push({
            file: `engine/samples/${s.id}.json.gz`,
            compute: async () => {
                const levels = {};
                for (let lv = 1; lv <= MAX_LEVEL; lv++) levels[lv] = await P.engineSnapshot(ctx, withLevel(s.recipe, lv));
                return { id: s.id, levels };
            }
        });
    }
    for (const fz of fuzz) {
        engine.push({
            file: `engine/fuzz/${fz.id}.json.gz`,
            compute: async () => ({
                id: fz.id,
                level: recipeLevel(fz.recipe),
                snapshot: await P.engineSnapshot(ctx, fz.recipe)
            })
        });
    }
    engine.push({
        file: 'engine/debug-all-activities.json.gz',
        // `$k`: compiler-stamped text keys, not part of the engine corpus
        compute: async () => JSON.parse(JSON.stringify(P.debugAllActivities(ctx), (k, v) => (k === '$k' ? undefined : v)))
    });

    const formatter = samples.map(s => ({
        file: `formatter/samples/${s.id}.json.gz`,
        compute: async () => ({ id: s.id, ...(await P.formatterSnapshot(ctx, withLevel(s.recipe, MAX_LEVEL))) })
    }));
    formatter.push({
        file: 'formatter/debug-all-activities.json.gz',
        compute: async () => P.debugFormatterSnapshot(ctx, withLevel(byId.get(CONTEXT_SAMPLE_ID).recipe, MAX_LEVEL))
    });

    const builder = samples.map(s => ({
        file: `builder/samples/${s.id}.json.gz`,
        compute: async () => ({ id: s.id, ...(await P.builderSnapshot(ctx, withLevel(s.recipe, MAX_LEVEL))) })
    }));

    for (const fz of fuzz) {
        builder.push({
            file: `builder/fuzz/${fz.id}.json.gz`,
            compute: async () => ({ id: fz.id, level: recipeLevel(fz.recipe), ...(await P.builderSnapshot(ctx, fz.recipe)) })
        });
    }

    const codecInputs = [
        ...samples.map(s => ({ id: s.id, recipe: s.recipe })),
        ...fuzz.map(f => ({ id: f.id, recipe: f.recipe }))
    ];
    const codec = [{
        file: 'codec/recipes.json.gz',
        compute: async (baseline) => computeCodec(P, ctx, codecInputs, baseline)
    }];

    return { engine, formatter, builder, codec };
}

// ---------------------------------------------------------------------------
// Codec
// ---------------------------------------------------------------------------

const deepEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function b64(buf) { return Buffer.from(buf).toString('base64'); }
function b64url(buf) { return b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function toBase62(bytes) {
    // Same scheme as recipeCodec.bytesToBase62; implemented independently so the legacy forms
    // do not depend on the producer under test.
    let lead = 0;
    while (lead < bytes.length && bytes[lead] === 0) lead++;
    let n = 0n;
    for (let i = lead; i < bytes.length; i++) n = (n << 8n) | BigInt(bytes[i]);
    let s = '';
    while (n > 0n) { s = BASE62[Number(n % 62n)] + s; n /= 62n; }
    return '0'.repeat(lead) + s;
}

/** Input strings in every form decodeRecipe is expected to understand (or reject). Producer independent. */
function legacyForms(recipe) {
    const payload = JSON.stringify({ v: 1, inputs: recipe.inputs, slots: recipe.slots });
    const bare = JSON.stringify({ inputs: recipe.inputs, slots: recipe.slots });
    const raw = zlib.deflateRawSync(Buffer.from(payload));
    const zl = zlib.deflateSync(Buffer.from(payload));
    const gz = zlib.gzipSync(Buffer.from(payload));
    const bareRaw = zlib.deflateRawSync(Buffer.from(bare));
    return [
        ['rawJson', bare],
        ['rawJsonPretty', JSON.stringify({ inputs: recipe.inputs, slots: recipe.slots }, null, 2)],
        ['rawJsonVersioned', payload],
        ['rawJsonWrappedRecipe', JSON.stringify({ recipe })],
        ['rawJsonCharacterSummary', JSON.stringify({ name: 'x', recipe })],
        ['rawJsonWhitespace', `  \n${bare}\n `],
        ['plainBase64OfJson', b64(Buffer.from(bare))],
        ['plainBase64UrlOfJson', b64url(Buffer.from(bare))],
        ['base64DeflateRaw', b64(raw)],
        ['base64UrlDeflateRaw', b64url(raw)],
        ['base64DeflateRawNoVersion', b64(bareRaw)],
        ['base64Zlib', b64(zl)],
        ['base64Gzip', b64(gz)],
        ['base64UrlGzip', b64url(gz)],
        ['base62Zlib', toBase62(zl)],
        ['base62Gzip', toBase62(gz)],
        ['base62DeflateRawManual', toBase62(raw)]
    ];
}

const INVALID_INPUTS = [
    ['empty', ''],
    ['spaces', '   '],
    ['garbage', 'not a recipe!'],
    ['alnumGarbage', 'abc123XYZ'],
    ['emptyObject', '{}'],
    ['inputsOnly', '{"inputs":[]}'],
    ['slotsOnly', '{"slots":[]}'],
    ['brokenJson', '{"inputs":[],"slots":['],
    ['jsonArray', '[]'],
    ['zeros', '0000']
];

async function computeCodec(P, ctx, inputs, baseline) {
    const base = baseline ? new Map(baseline.recipes.map(r => [r.id, r])) : null;
    const recipes = [];
    for (const { id, recipe } of inputs) {
        const encoded = await P.encodeRecipe(ctx, recipe);
        const prior = base?.get(id);
        // Use the stored strings (not freshly generated ones) as inputs when a baseline exists, so a
        // different zlib build cannot change the decode test inputs.
        const storedEncoded = prior ? prior.encoded : encoded;
        const dec = await P.decodeRecipe(ctx, storedEncoded);
        const forms = [];
        const formInputs = prior ? prior.forms.map(f => [f.name, f.input]) : legacyForms(recipe);
        for (const [name, input] of formInputs) {
            const d = await P.decodeRecipe(ctx, input);
            forms.push({
                name,
                input,
                ok: d.ok,
                equalsRecipe: d.ok ? deepEqual(d.recipe, { inputs: recipe.inputs, slots: recipe.slots }) : null,
                error: d.ok ? null : d.error,
                valid: await P.isRecipeStringValid(ctx, input)
            });
        }
        recipes.push({
            id,
            encoded,
            storedEncodedDecodesToRecipe: dec.ok && deepEqual(dec.recipe, { inputs: recipe.inputs, slots: recipe.slots }),
            meta: P.extractRecipeMeta(ctx, recipe),
            forms
        });
    }
    const invalid = [];
    for (const [name, input] of INVALID_INPUTS) {
        const d = await P.decodeRecipe(ctx, input);
        invalid.push({ name, input, ok: d.ok, error: d.ok ? null : d.error, valid: await P.isRecipeStringValid(ctx, input) });
    }
    const metaEdge = [
        null,
        {},
        { inputs: [], slots: [] },
        { inputs: [{ path: [{ id: 'name' }], value: '' }, { path: [{ id: 'level' }], value: 'x' }], slots: [] },
        { inputs: [{ path: [{ id: 'level' }], value: 5 }, { path: [{ id: 'image' }], value: 'a/b.webp' }],
          slots: [{ path: [{ id: 'class' }], propertyId: 'wizard' }, { path: [{ id: 'species' }], propertyId: 'elf' }, { path: [], propertyId: 'zzz' }] }
    ].map(r => ({ input: r, meta: P.extractRecipeMeta(ctx, r) }));
    return { recipes, invalid, metaEdge };
}
