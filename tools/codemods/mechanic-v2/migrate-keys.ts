/**
 * One-off migration of `locales/<lang>/mechanic.json` from English-text keys to stable keys (schema v2, cluster 1).
 *   npx tsx tools/codemods/mechanic-v2/migrate-keys.ts [lang]
 * Every keyed site that had a translation under its English text gets `{ text, source }` (source = hash of the English
 * text); translations equal to their English key (untranslated) are not carried over; entries no site uses are dropped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAll } from '../../data-compiler/load.js';
import { collectMechanicSites, sourceHash } from '../../data-compiler/mechanicKeys.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const lang = process.argv[2] ?? 'es';
const file = path.join(ROOT, 'locales', lang, 'mechanic.json');
const old = JSON.parse(fs.readFileSync(file, 'utf8')) as { texts?: Record<string, unknown>; labels?: Record<string, unknown>; phrases?: Record<string, string> };

const sites = collectMechanicSites(loadAll(ROOT));
const texts: Record<string, { text: string; source: string }> = {};
const labels: Record<string, { text: string; source: string }> = {};
const pick = (m: Record<string, unknown> | undefined, raw: string): string | undefined => {
    const v = m?.[raw.trim()] ?? m?.[raw];
    return typeof v === 'string' ? v : undefined;
};
let carried = 0;
for (const s of sites) {
    const tr = s.kind === 'label' ? (pick(old.labels, s.raw) ?? pick(old.texts, s.raw)) : pick(old.texts, s.raw);
    if (!tr || tr === s.raw.trim() || tr === s.raw) continue;
    (s.kind === 'label' ? labels : texts)[s.key] = { text: tr, source: sourceHash(s.raw) };
    carried++;
}
const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const out = { texts: sorted(texts), labels: sorted(labels), phrases: old.phrases ?? {} };
fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${sites.length} sites; carried ${carried} (${Object.keys(texts).length} texts, ${Object.keys(labels).length} labels); before: ${Object.keys(old.texts ?? {}).length} texts, ${Object.keys(old.labels ?? {}).length} labels`);
