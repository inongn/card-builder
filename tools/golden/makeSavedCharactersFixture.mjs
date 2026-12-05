// Writes tests/golden/fixtures/saved-characters.json: realistic `saved_characters` localStorage
// content in every summary shape src/App.jsx produces. This is an INPUT fixture for the future
// storage layer (it must read all of these), not a computed corpus; it is generated once from
// real sample recipes with fixed ids/timestamps:
//     node tools/golden/makeSavedCharactersFixture.mjs
//
// Shapes (key order matches the object literals in App.jsx):
//   save         handleSaveCharacter      full meta incl. classId/subId/speciesId/backgroundId
//   open         handleOpenSaved          existing entry spread + new lastPlayed (no new keys)
//   import       handleImportRecipe       no classId/subId/speciesId/backgroundId
//   sample       loadAndSortCharacters    sample entries (subId, background, timestamp, lastPlayed?)
//   sampleLoad   handleLoadSampleCharacters  sample entries without background/subId/lastPlayed

import fs from 'node:fs';
import path from 'node:path';
import { init, ROOT, listSamples } from './producers/legacy.mjs';

const ctx = await init();
const samples = await listSamples();
const pick = (id) => samples.find(s => s.id === id);

function metaOf(sample) {
    ctx.builder.applyRecipe(JSON.parse(JSON.stringify(sample.recipe)));
    return ctx.builder.getCharacterData().meta;
}

const T = (n) => `2025-0${1 + (n % 9)}-1${n % 9}T10:${String(10 + n).padStart(2, '0')}:00.000Z`;

function saveShape(sample, id, n, nameOverride) {
    const m = metaOf(sample);
    return {
        id,
        name: nameOverride || m.name || 'Unnamed Character',
        class: m.class || 'Unknown Class',
        classId: m.classId || '',
        sub: m.sub || '',
        subId: m.subId || '',
        species: m.species || '',
        speciesId: m.speciesId || '',
        background: m.background || '',
        backgroundId: m.backgroundId || '',
        level: m.level || 1,
        image: m.image || '',
        recipe: sample.recipe,
        timestamp: T(n),
        lastPlayed: T(n)
    };
}

function importShape(sample, id, n) {
    const m = metaOf(sample);
    return {
        id,
        name: m.name || 'Imported Character',
        class: m.class || 'Unknown Class',
        sub: m.sub || '',
        species: m.species || '',
        background: m.background || '',
        level: m.level || 1,
        image: m.image || '',
        recipe: sample.recipe,
        timestamp: T(n),
        lastPlayed: T(n)
    };
}

function sampleShape(sample, n, withLastPlayed) {
    const o = {
        id: sample.id,
        name: sample.name,
        class: sample.class,
        sub: sample.sub || '',
        subId: sample.subId || '',
        species: sample.species,
        background: sample.background || '',
        level: sample.level,
        image: sample.image || '',
        recipe: sample.recipe,
        timestamp: T(n)
    };
    if (withLastPlayed) o.lastPlayed = T(n + 3);
    return o;
}

function sampleLoadShape(sample, n) {
    return {
        id: sample.id,
        name: sample.name,
        class: sample.class,
        sub: sample.sub || '',
        species: sample.species,
        level: sample.level,
        image: sample.image || '',
        recipe: sample.recipe,
        timestamp: T(n)
    };
}

const A = pick('sample_wizard_abjurer');
const B = pick('sample_barbarian_ancestralGuardian');
const C = pick('sample_cleric_lifeDomain') || samples[20];
const D = pick('sample_warlock_archfey') || samples[40];
const E = samples[60];

const save = [
    saveShape(A, 1760000000001, 1, 'Alyn Ward'),
    saveShape(B, 1760000000002, 2, 'Grak Ironbone')
];
const imported = [importShape(C, 1760000000003, 3), importShape(D, 1760000000004, 4)];
const open = [{ ...save[0], lastPlayed: T(8) }, { ...imported[0], lastPlayed: T(7) }];
const sample = [sampleShape(E, 5, false), sampleShape(samples[61], 6, true)];
const sampleLoad = [sampleLoadShape(samples[62], 7), sampleLoadShape(samples[63], 8)];

// Realistic mixed array in the order the app stores it (sorted by lastPlayed || timestamp, newest first).
const mixed = [open[0], open[1], save[1], imported[1], ...sample, ...sampleLoad]
    .sort((a, b) => (b.lastPlayed || b.timestamp || '').localeCompare(a.lastPlayed || a.timestamp || ''));

const fixture = {
    description: 'Realistic localStorage contents for the golden storage fixture. `localStorage` values are strings exactly as written by the app (JSON.stringify of the arrays below).',
    shapes: { save, open, import: imported, sample, sampleLoad },
    mixed,
    localStorage: {
        saved_characters: JSON.stringify(mixed),
        aspida_locale: 'es',
        print_layout_mode: 'compact',
        sample_characters_enabled: 'true',
        use_activity_sheet: 'true'
    }
};

const file = path.join(ROOT, 'tests/golden/fixtures/saved-characters.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(fixture, null, 1) + '\n');
console.log('wrote', path.relative(ROOT, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', 'entries:', mixed.length);
