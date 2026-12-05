// Generates tests/golden/fuzz-recipes.json: 60 random but valid characters, built through
// the same session API the builder UI uses (getSlotOptions -> fillSlot). Seeded and deterministic.
// The output is committed as the corpus INPUT; re-run only when you want a new fuzz set:
//     node tools/golden/makeFuzzRecipes.mjs
// NOTE: this tool drives the character session directly (it is a one-off input generator,
// not part of the producer contract).

import fs from 'node:fs';
import path from 'node:path';
import { init, ROOT } from './producers/v2.mjs';

const COUNT = 60;
const SEED = 0xA571DA;
const MAX_STEPS = 60;
const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const ctx = await init();
const { session, mods } = ctx;
const { collectRenderableNodes } = mods.nodes;

function setInput(id, value) {
    session.setInput([{ id }], value);
}

function visibleUnfilledSlots() {
    return collectRenderableNodes(session.getState().tree, session.getState().character)
        .filter(n => n.type === 'Slot' && !n.node.filled);
}

function randomAllocation(rand) {
    // Point-buy-ish: total <= limit (default 21), each stat <= score limit (default 7).
    const attr = session.getState().character.attributes || {};
    const limit = attr.pointBuyLimit || 21;
    const cap = attr.pointBuyScoreLimit || 7;
    const alloc = Object.fromEntries(STATS.map(s => [s, 0]));
    let left = Math.max(0, limit - Math.floor(rand() * 4));
    let guard = 0;
    while (left > 0 && guard++ < 500) {
        const s = STATS[Math.floor(rand() * STATS.length)];
        if (alloc[s] < cap) { alloc[s]++; left--; }
    }
    return alloc;
}

const out = [];
for (let i = 0; i < COUNT; i++) {
    const rand = mulberry32(SEED + i * 7919);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];

    session.reset();
    const level = 1 + Math.floor(rand() * 8);
    setInput('level', level);

    // Make the character meaningful: choose class, then species and background first (random order),
    // then random fills from whatever slots exist.
    const forced = ['class', 'species', 'background'];
    for (let k = forced.length - 1; k > 0; k--) {
        const j = Math.floor(rand() * (k + 1));
        [forced[k], forced[j]] = [forced[j], forced[k]];
    }
    forced.splice(forced.indexOf('class'), 1);
    forced.unshift('class');

    let steps = 0;
    const tryFill = (slotItem) => {
        const opts = session.getSlotOptions(slotItem.node).filter(o => !o.isDisabled);
        if (!opts.length) return false;
        const choice = pick(opts);
        session.fillSlot(slotItem.logicalPath, choice.id);
        return true;
    };

    for (const id of forced) {
        const s = visibleUnfilledSlots().find(n => n.node.id === id);
        if (s && tryFill(s)) steps++;
    }

    let stall = 0;
    while (steps < MAX_STEPS && stall < 30) {
        const slots = visibleUnfilledSlots();
        if (!slots.length) break;
        const s = pick(slots);
        if (tryFill(s)) { steps++; stall = 0; } else stall++;
    }

    const alloc = randomAllocation(rand);
    for (const stat of STATS) setInput(`allocated_${stat}`, alloc[stat]);

    const cd = session.getState().character;
    out.push({
        id: `fuzz_${String(i).padStart(2, '0')}`,
        summary: { class: cd.meta?.class ?? null, sub: cd.meta?.sub ?? null, level, steps },
        recipe: session.getState().recipe
    });
}

const file = path.join(ROOT, 'tests/golden/fuzz-recipes.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify({ seed: SEED, count: COUNT, recipes: out }, null, 1) + '\n');
console.log(`wrote ${out.length} recipes to ${path.relative(ROOT, file)}`);
const classes = {};
for (const r of out) classes[r.summary.class] = (classes[r.summary.class] || 0) + 1;
console.log('classes:', classes);
console.log('avg slots filled per recipe:', (out.reduce((a, r) => a + r.recipe.slots.length, 0) / out.length).toFixed(1));
