// Golden producer: computes every golden corpus from the CURRENT implementation under src/ (new engine
// through the compat facade). Runs under plain Node via tsx (no Vite). See ../producer.mjs for the contract.
// The committed baseline in tests/golden is the oracle; this file only has to reproduce it.
//
// Everything returned from here is plain JSON (the harness normalizes it anyway).
// Some logic mirrors React components that cannot be imported in Node
// (BuilderScreen step grouping, ActivityCard/StatblockCard text selection); each
// such block says which component and lines it mirrors.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../..');
const src = (p) => pathToFileURL(path.join(ROOT, 'src', p)).href;

export const name = 'v2';

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

async function loadCardUtils() {
    // cardUtils.jsx is JSX and imports React + mdui custom elements; transpile it with
    // esbuild and stub those imports. Only the pure helpers are used.
    const esbuild = await import('esbuild');
    const stub = {
        name: 'stub-ui',
        setup(build) {
            build.onResolve({ filter: /^(react|mdui)(\/|$)/ }, (a) => ({ path: a.path, namespace: 'stub' }));
            build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
                contents: 'export default { createElement() { return null; } };\n'
                    + 'export const Fragment = null;\n'
                    + 'export const jsx = () => null;\n'
                    + 'export const jsxs = () => null;\n',
                loader: 'js'
            }));
        }
    };
    const result = await esbuild.build({
        entryPoints: [path.join(ROOT, 'src/utils/cardUtils.jsx')],
        bundle: true,
        write: false,
        format: 'esm',
        platform: 'node',
        jsx: 'transform',
        logLevel: 'silent',
        plugins: [stub]
    });
    const code = result.outputFiles[0].text;
    return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

// recipeCodec.decompressBytes tries deflate-raw / deflate / gzip through DecompressionStream and
// never handles the rejection of writer.write()/close() when the wrong format is tried. In a
// browser that is a console warning; in Node it is a fatal unhandled rejection. Swallow only
// zlib data errors so the legacy decoder can be exercised (finding reported in the handover).
let swallowedZlibRejections = 0;
export function swallowedRejections() { return swallowedZlibRejections; }
function installRejectionGuard() {
    if (installRejectionGuard.done) return;
    installRejectionGuard.done = true;
    process.on('unhandledRejection', (err) => {
        const code = err?.code || err?.cause?.code || '';
        if (typeof code === 'string' && /^(Z_|ERR_TRAILING_JUNK)/.test(code)) { swallowedZlibRejections++; return; }
        throw err;
    });
}

/** Loads library + modules. Returns an opaque context passed to every other function. */
export async function init() {
    installRejectionGuard();
    // cardUtils.getResourceRecovery reads localStorage; Node >= 22 ships an experimental, warning-emitting one.
    Object.defineProperty(globalThis, 'localStorage', {
        value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true, writable: true
    });
    const { compileData } = await import(pathToFileURL(path.join(ROOT, 'tools/data-compiler/index.ts')).href);
    const { db, files } = compileData({ root: ROOT });
    const { createLibrary } = await import(src('engine/library/index.ts'));
    const { LegacyCharacterBuilder, LegacyLibraryView } = await import(src('engine/compat/LegacyCharacterBuilder.ts'));
    const sheetView = await import(src('engine/sheet/index.ts'));
    // The compiler output is the shared source array: give the engine its own copy.
    const lib = new LegacyLibraryView(createLibrary(JSON.parse(JSON.stringify(db))));
    const engine = { CharacterBuilder: LegacyCharacterBuilder, sheet: sheetView };
    const builder = new engine.CharacterBuilder(lib);
    await builder.initialize();

    const mods = {
        engine,
        mech: await import(src('i18n/mechanic/index.ts')),
        mechEs: await import(src('i18n/mechanic/index.ts')),
        terms: await import(src('i18n/terms.ts')),
        sb: await import(src('utils/statblockFormatter.js')),
        sheet: await import(src('utils/sheetUtils.js')),
        bu: await import(src('utils/builderUtils.js')),
        ap: await import(src('utils/autoPickUtils.js')),
        codec: await import(src('utils/recipeCodec.js')),
        card: await loadCardUtils()
    };
    // English comes from the data compiler; Spanish is authored (locales/es).
    const { extractEnglishLocale } = await import(pathToFileURL(path.join(ROOT, 'tools/data-compiler/locale.ts')).href);
    const { composeTranslations } = await import(src('i18n/locales.ts'));
    const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    const data = {
        en: extractEnglishLocale(files).data,
        es: composeTranslations(readJson('locales/es/data.json'), readJson('locales/es/mechanic.json')),
    };
    return { lib, builder, mods, data, engine };
}

/** The 84 sample characters as plain JSON: [{id, name, class, sub, species, background, level, image, recipe}]. */
export async function listSamples() {
    const { SAMPLE_CHARACTERS } = await import(src('data/sampleCharacters.js'));
    return JSON.parse(JSON.stringify(SAMPLE_CHARACTERS));
}

function build(ctx, recipe) {
    // A recipe is applied onto the shared builder (the app does the same on open).
    ctx.builder.applyRecipe(JSON.parse(JSON.stringify(recipe)));
    return ctx.builder;
}

// ---------------------------------------------------------------------------
// A. Engine
// ---------------------------------------------------------------------------

const STRIP_KEYS = new Set(['variables', 'sourceAncestry', '$k']);

function resolveTree(node, scope, ev, inMechanic) {
    if (typeof node === 'string') {
        if (inMechanic) return node;
        if (node.includes('$(') || node.includes('local.')) {
            try { return ev.evaluate(node, scope); } catch (e) { return `~ERR:${e.message}`; }
        }
        return node;
    }
    if (Array.isArray(node)) return node.map(n => resolveTree(n, scope, ev, inMechanic));
    if (node && typeof node === 'object') {
        const own = node.variables;
        const s = (own && typeof own === 'object' && !Array.isArray(own)) ? own : scope;
        const out = {};
        for (const [k, v] of Object.entries(node)) {
            if (STRIP_KEYS.has(k)) continue;
            out[k] = resolveTree(v, s, ev, inMechanic || k === 'mechanic');
        }
        return out;
    }
    return node;
}

function listSlots(builder) {
    const out = [];
    (function walk(node, p) {
        for (const child of node.children || []) {
            const cp = [...p, { id: child.id, slotIndex: child.slotIndex }];
            if (child.type === 'Slot') {
                let tag = null;
                try { tag = builder.getSlotTagExpression(child); } catch (e) { tag = `~ERR:${e.message}`; }
                out.push({
                    path: cp,
                    filled: child.filled ? child.filled.id : null,
                    visible: child.visible,
                    tagExpression: tag
                });
            }
            walk(child, cp);
        }
    })(builder.getPropertyTree(), []);
    return out;
}

/**
 * Builds `recipe` and returns {character, recipe, slots}.
 *  character: getCharacterData() with `variables`/`sourceAncestry` removed everywhere and every
 *             string containing "$(" or "local." (outside `mechanic` subtrees) evaluated.
 */
export function engineSnapshot(ctx, recipe) {
    const builder = build(ctx, recipe);
    const cd = builder.getCharacterData();
    const { evaluateDisplay, resolveActivity } = ctx.engine.sheet;
    const ev = { evaluate: (text, scope) => evaluateDisplay(text, cd, scope) };
    // Structured extra lines (`{ resourceId, quantity }`) are rendered (English) as the pre-3c build output had them.
    const rendered = { ...cd, activities: (cd.activities || []).map(a => ({ ...a, extra: resolveActivity(a, { character: cd }).extra })) };
    return {
        character: resolveTree(rendered, {}, ev, false),
        recipe: builder.getRecipe(),
        slots: listSlots(builder)
    };
}

/** Every library node of type Activity (recursive), shaped like App.handleLoadDebugAllActivities builds. */
export function debugAllActivities(ctx) {
    const acts = [];
    const visit = (prop, fallbackId) => {
        if (!prop || typeof prop !== 'object') return;
        if (prop.type === 'Activity') {
            const id = prop.id || fallbackId;
            acts.push({
                ...prop,
                id,
                name: prop.name || prop.id || id,
                time: prop.time || 'free action',
                range: prop.range || 'self',
                duration: prop.duration || 'instantaneous',
                tags: prop.tags || []
            });
        }
        if (Array.isArray(prop.children)) prop.children.forEach(c => visit(c, undefined));
    };
    for (const [id, prop] of ctx.lib.properties) visit(prop, id);
    // `builder.getCharacterData()` of a freshly initialized builder, as in the app after "new character".
    const fresh = new ctx.engine.CharacterBuilder(ctx.lib);
    fresh.characterData = fresh.createEmptyCharacter();
    return {
        ...fresh.getCharacterData(),
        meta: { name: 'All Activities (Debug)', class: 'Wizard', sub: 'Archmage', species: 'Elf', level: 20 },
        activities: acts
    };
}

// ---------------------------------------------------------------------------
// B. Formatters and pure display helpers
// ---------------------------------------------------------------------------

function localizer(dict) {
    // i18n.jsx: localize(id, field, defaultVal)
    return (id, field, defaultVal) => {
        if (!id || !field) return defaultVal;
        const entry = dict[id];
        if (entry && entry[field]) return entry[field];
        return defaultVal;
    };
}

function formatters(ctx) {
    // The describer takes resolved activities (templates evaluated, upcast applied, translated texts evaluated).
    const describe = {
        en: (view, c) => ctx.mods.mech.formatActivityMechanic(view, c, ctx.data.en),
        es: (view, c) => ctx.mods.mechEs.formatActivityMechanicEs(view, c, ctx.data.es)
    };
    const { resolveActivity } = ctx.engine.sheet;
    const resolve = {
        en: (a, c) => resolveActivity(a, { character: c, lang: 'en' }),
        es: (a, c) => resolveActivity(a, { character: c, lang: 'es', localize: localizer(ctx.data.es), translations: ctx.data.es })
    };
    return {
        // Raw activity in, text out (what statblock entries pass).
        en: (a, c) => describe.en(resolve.en(a, c), c),
        es: (a, c) => describe.es(resolve.es(a, c), c),
        describe
    };
}

function safe(fn) {
    try { return fn(); } catch (e) { return `~ERR:${e.message}`; }
}

/** Contexts under which the UI can show different upcast output for the same activity. */
function upcastContexts(activity, char) {
    const mech = activity?.mechanic;
    if (!mech || !JSON.stringify(mech).includes('"upcast"')) return [];
    const raw = activity.resource;
    const rid = Array.isArray(raw) ? raw[0] : (typeof raw === 'string' ? raw : '');
    const m = String(rid || '').match(/^level(\d+)SpellSlot$/);
    if (!m) return [];
    const base = parseInt(m[1], 10);
    const out = [];
    // Non-warlock: _Upcast:_ label shows when the highest slot level exceeds the spell level.
    for (let max = base; max <= 9; max++) {
        const resources = [];
        for (let l = 1; l <= max; l++) resources.push({ id: `level${l}SpellSlot` });
        out.push([`maxSlot${max}`, { ...char, resources }]);
    }
    // Warlock: pact slot level = min(5, ceil(level/2)); modifications applied silently.
    for (let pact = 1; pact <= 5; pact++) {
        out.push([`pact${pact}`, {
            ...char,
            resources: [{ id: 'pactMagicSpellSlot' }],
            meta: { ...(char.meta || {}), level: pact * 2 - 1 }
        }]);
    }
    return out;
}

function activityOutputs(ctx, rawActivity, char) {
    const f = formatters(ctx);
    const { resolveActivity } = ctx.engine.sheet;
    const activity = resolveActivity(rawActivity, { character: char });
    const loc = { en: localizer(ctx.data.en), es: localizer(ctx.data.es) };
    const out = {};
    const ucs = upcastContexts(activity, char);
    for (const lang of ['en', 'es']) {
        const rec = { base: safe(() => f[lang](rawActivity, char)) };
        if (ucs.length) {
            rec.upcast = {};
            for (const [label, c] of ucs) rec.upcast[label] = safe(() => f[lang](rawActivity, c));
        }
        // ActivityCard.jsx: localized name/summary and an optional localized description that wins.
        rec.ui = safe(() => {
            const view = resolveActivity(rawActivity, { character: char, localize: loc[lang], lang, translations: ctx.data[lang] });
            return view.descriptionText || f.describe[lang](view, char);
        });
        out[lang] = rec;
    }
    return out;
}

function statblockOutputs(ctx, statblock, char) {
    const f = formatters(ctx);
    const loc = { en: localizer(ctx.data.en), es: localizer(ctx.data.es) };
    const { sb, terms } = ctx.mods;
    const { evaluateText } = ctx.engine.sheet;
    const sections = {};
    for (const section of ['traits', 'actions', 'bonusActions', 'reactions']) {
        const list = Array.isArray(statblock[section]) ? statblock[section] : [];
        sections[section] = list.map(entry => {
            const rec = { id: entry.id ?? null, name: entry.name ?? null };
            for (const lang of ['en', 'es']) {
                rec[lang] = {
                    label: safe(() => sb.statblockEntryLabel(entry, lang, loc[lang])),
                    text: safe(() => sb.formatStatblockEntry(entry, statblock, char, section, f[lang]))
                };
            }
            if (section === 'traits') {
                // StatblockCard.jsx trait rendering
                rec.en.ui = safe(() => {
                    const raw = entry.description;
                    return evaluateText(raw, char || statblock);
                });
                rec.es.ui = safe(() => {
                    const tr = terms.term('es', 'statblockTraits', entry.name)
                        || (entry.id ? { name: loc.es(entry.id, 'name', entry.name), description: loc.es(entry.id, 'description', entry.description) } : null);
                    const traitName = tr?.name || entry.name;
                    const rawDesc = tr?.description || entry.description;
                    return { name: traitName, description: evaluateText(rawDesc, char || statblock) };
                });
            }
            return rec;
        });
    }
    return {
        id: statblock.id,
        subject: { en: sb.getStatblockSubject(statblock, 'en'), es: sb.getStatblockSubject(statblock, 'es') },
        sections
    };
}

function sheetHelpers(ctx, char) {
    const { sheet, card } = ctx.mods;
    const { resolveTraits } = ctx.engine.sheet;
    const loc = { en: localizer(ctx.data.en), es: localizer(ctx.data.es) };
    const meta = char.meta || {};
    const out = {};
    for (const lang of ['en', 'es']) {
        const localize = loc[lang];
        const displayClass = (meta.class && localize(meta.class.toLowerCase(), 'name', meta.class)) || meta.class || null;
        const displaySub = sheet.localizeSubclass(meta.sub, meta.subId, localize, lang);
        const info = {};
        for (const key of ['senses', 'movement', 'resistances', 'advantages', 'immunities', 'tools']) {
            const data = char.attributes?.[key];
            if (Array.isArray(data)) info[key] = data.map(item => sheet.localizeInfoboxValue(item, key, localize, lang));
            else if (data && typeof data === 'object') {
                info[key] = Object.entries(data)
                    .filter(([k, v]) => v && !(key === 'movement' && k === 'walk'))
                    .map(([k, v]) => sheet.localizeSenseOrMovement(k, v, key, localize, lang));
            }
        }
        out[lang] = {
            displayClass,
            displaySub,
            classStr: sheet.formatClassWithSubclass(displayClass, displaySub, lang),
            species: (meta.species && localize(meta.species.toLowerCase(), 'name', meta.species)) || meta.species || null,
            background: (meta.background && localize(meta.background.toLowerCase(), 'name', meta.background)) || meta.background || null,
            cleanSubclassName: sheet.cleanSubclassName(meta.sub),
            info,
            traits: (char.traits || []).map(t => ({
                id: t.id,
                name: safe(() => resolveTraits([t], { character: char, localize, lang })[0].name),
                description: safe(() => resolveTraits([t], { character: char, localize, lang })[0].description)
            })),
            resources: (char.resources || []).map(r => ({
                id: r.id,
                recovery: card.getResourceRecovery(r, lang)
            }))
        };
    }
    return out;
}

/** Formatter + display-helper outputs for a built character (call with a level-8 recipe). */
export function formatterSnapshot(ctx, recipe) {
    const builder = build(ctx, recipe);
    const char = builder.getCharacterData();
    return {
        activities: (char.activities || []).map(a => ({
            id: a.id,
            ...activityOutputs(ctx, a, char),
            sortedExtra: (() => { const x = ctx.engine.sheet.resolveActivity(a, { character: char }).extra; return Array.isArray(x) ? ctx.mods.card.sortDescription(x) : null; })()
        })),
        statblocks: (char.statblocks || []).map(s => statblockOutputs(ctx, s, char)),
        sheet: sheetHelpers(ctx, char)
    };
}

/** Same activity formatting over the debug-all-activities list with `contextRecipe`'s character as context. */
export function debugFormatterSnapshot(ctx, contextRecipe) {
    const builder = build(ctx, contextRecipe);
    const char = builder.getCharacterData();
    const dbg = debugAllActivities(ctx);
    return {
        contextMeta: { class: char.meta?.class, level: char.meta?.level },
        activities: dbg.activities.map(a => ({
            id: a.id,
            ...activityOutputs(ctx, a, char),
            sortedExtra: (() => { const x = ctx.engine.sheet.resolveActivity(a, { character: char }).extra; return Array.isArray(x) ? ctx.mods.card.sortDescription(x) : null; })()
        }))
    };
}

// ---------------------------------------------------------------------------
// C. Builder
// ---------------------------------------------------------------------------

/** Mirrors BuilderScreen.jsx `items` memo (~lines 1090-1170), without translated titles. */
function buildDisplayItems(ctx, renderable) {
    const { STEP_DEFINITIONS, categorizeNode, MERGED_CATEGORIES } = ctx.mods.bu;
    const items = [];
    for (const [stepKey, stepDef] of Object.entries(STEP_DEFINITIONS)) {
        if (stepKey === 'stats') {
            items.push({ type: 'Abilities', category: 'abilities', step: 'stats' });
            continue;
        }
        const stepNodes = renderable.filter(it => (it.type === 'Slot' || it.type === 'Input') && categorizeNode(it) === stepKey);
        if (stepNodes.length === 0) continue;

        if (stepKey === 'companion' || stepKey === 'steed' || stepKey === 'familiar') {
            items.push({ type: 'Ally', allyType: stepKey, id: `ally-${stepKey}`, items: stepNodes, category: 'arsenal', step: stepKey });
            continue;
        }

        if (stepKey === 'classOptions') {
            const slotNodes = stepNodes.filter(it => it.type === 'Slot');
            if (slotNodes.length > 0) {
                const baseNames = new Set(slotNodes.map(i => (i.node.displayName || i.node.name).replace(/ #\d+$/, '')));
                if (baseNames.size > 1) {
                    items.push({ type: 'MergedCategory', category: 'class', step: 'classOptions', id: 'merged-classOptions', items: slotNodes });
                    continue;
                }
            }
        } else if (MERGED_CATEGORIES.includes(stepKey)) {
            const slotNodes = stepNodes.filter(it => it.type === 'Slot');
            if (slotNodes.length > 0) {
                items.push({ type: 'MergedCategory', category: stepDef.category, step: stepKey, id: `merged-${stepKey}`, items: slotNodes });
            }
            stepNodes.filter(it => it.type === 'Input').forEach(it => items.push({ ...it, category: stepDef.category, step: stepKey }));
            continue;
        }

        const visited = new Set();
        stepNodes.forEach(it => {
            if (it.type === 'Slot' && it.node.slotIndex !== undefined) {
                const baseName = (it.node.displayName || it.node.name).replace(/ #\d+$/, '');
                if (!visited.has(baseName)) {
                    visited.add(baseName);
                    const groupItems = stepNodes.filter(i => i.type === 'Slot' && (i.node.displayName || i.node.name).replace(/ #\d+$/, '') === baseName);
                    items.push({ type: 'Group', id: baseName, items: groupItems, category: stepDef.category, step: stepKey });
                }
            } else {
                items.push({ ...it, category: stepDef.category, step: stepKey });
            }
        });
    }
    return items;
}

function optionRecord(o) {
    return {
        id: o.id,
        isDisabled: o.isDisabled || false,
        disabledReason: o.disabledReason ?? null,
        requirementText: o.requirementText ?? null
    };
}

export function builderSnapshot(ctx, recipe) {
    const builder = build(ctx, recipe);
    const { bu, ap } = ctx.mods;
    const tree = builder.getPropertyTree();
    const char = builder.getCharacterData();
    const renderable = bu.collectRenderableNodes(tree, char);

    const nodes = renderable.map(it => {
        const stepKey = bu.categorizeNode(it);
        const rec = {
            logicalPath: it.logicalPath,
            type: it.type,
            step: stepKey,
            category: stepKey ? bu.getCategoryForStep(stepKey) : null,
            name: it.node.name,
            displayName: it.node.displayName ?? null
        };
        if (it.type === 'Slot') rec.filled = it.node.filled ? it.node.filled.id : null;
        else rec.value = it.node.value ?? null;
        return rec;
    });

    const slotOptions = renderable.filter(it => it.type === 'Slot').map(it => ({
        logicalPath: it.logicalPath,
        tagExpression: safe(() => builder.getSlotTagExpression(it.node)),
        options: safe(() => builder.getSlotOptions(it.node).map(optionRecord))
    }));

    const getSlotOptions = (node) => builder.getSlotOptions(node);
    const onGetProperty = (id) => ctx.lib.getProperty(id);

    // Step items (BuilderScreen `items`) and auto-pick per item.
    const displayItems = buildDisplayItems(ctx, renderable);
    const pathToLogical = new Map(renderable.map(it => [JSON.stringify(it.path), it.logicalPath]));
    const autoPick = { skipped: [], items: [] };

    const optionsFor = (item) => {
        // Mirrors the BuilderScreen `options` memo closely enough for auto-pick (ids, disabled flags, hardcoded flags).
        if (item.type === 'Abilities' || item.type === 'Input') return [];
        if (item.type === 'MergedCategory') {
            const stepKey = item.step || item.category;
            const hard = bu.getMergedCategoryHardcodedNodes(tree, char, stepKey);
            const agg = bu.aggregateCategoryOptions(item.items, getSlotOptions, onGetProperty, hard, char);
            return stepKey === 'spellcasting' ? agg.filter(bu.isSpell) : agg;
        }
        const node = item.type === 'Slot' ? item.node : item.items[0].node;
        const opts = [...getSlotOptions(node)];
        const filledNodes = item.type === 'Slot' ? [item.node] : item.items.map(i => i.node);
        filledNodes.forEach(n => {
            const cf = n.filled;
            if (cf && !opts.some(o => o.id === cf.id)) opts.push({ ...cf, displayName: cf.displayName || cf.name });
        });
        return opts.some(bu.isSpell) ? opts.filter(bu.isSpell) : opts;
    };

    for (const item of displayItems) {
        if (item.type === 'Abilities') {
            autoPick.items.push({
                id: bu.getItemUniqueId(item),
                step: item.step,
                hasSetup: ap.hasAutoPickSetup(item, char),
                abilities: ap.computeAutoPickAbilities(char)
            });
            continue;
        }
        const rec = { id: safe(() => bu.getItemUniqueId(item)), step: item.step ?? null, type: item.type, members: (item.items || [item]).map(i => i.logicalPath) };
        let has = false;
        let opts = [];
        try {
            opts = optionsFor(item);
            has = ap.hasAutoPickSetup(item, char, opts);
        } catch (e) {
            autoPick.skipped.push({ id: rec.id, reason: e.message });
            continue;
        }
        rec.hasSetup = has;
        if (has) {
            try {
                const poolStep = item.step || (item.category === 'abilities' ? 'stats' : null);
                const fills = ap.computeAutoPickChoices({
                    poolStep, displaySlotItem: item, options: opts, characterData: char,
                    handleGetSlotOptions: getSlotOptions, onGetProperty
                });
                rec.fills = (fills || []).map(f => ({
                    logicalPath: f.logicalPath || pathToLogical.get(JSON.stringify(f.path)) || null,
                    propertyId: f.propertyId ?? null
                }));
            } catch (e) {
                rec.fills = `~ERR:${e.message}`;
            }
        }
        autoPick.items.push(rec);
    }

    return {
        availableCategories: bu.getAvailableCategories(tree, char, renderable),
        isComplete: bu.isBuilderComplete(tree, char, renderable),
        categoryStats: bu.getCategoryStats(tree, char, renderable),
        nodes,
        displayItems: displayItems.map(it => ({
            type: it.type,
            step: it.step ?? null,
            category: it.category ?? null,
            id: safe(() => bu.getItemUniqueId(it)),
            members: it.items ? it.items.map(i => i.logicalPath) : (it.logicalPath ? [it.logicalPath] : [])
        })),
        slotOptions,
        autoPick
    };
}

// ---------------------------------------------------------------------------
// D. Codec
// ---------------------------------------------------------------------------

export function encodeRecipe(ctx, recipe) { return ctx.mods.codec.encodeRecipe(recipe); }

/** Resolves to {ok:true, recipe} or {ok:false, error}. */
export async function decodeRecipe(ctx, str) {
    try { return { ok: true, recipe: await ctx.mods.codec.decodeRecipe(str) }; }
    catch (e) { return { ok: false, error: e.message }; }
}

export function extractRecipeMeta(ctx, recipe) { return ctx.mods.codec.extractRecipeMeta(recipe); }

export async function isRecipeStringValid(ctx, str) { return ctx.mods.codec.isRecipeStringValid(str); }
