// Fails when the JS needed for first load (the entry script and every chunk Vite preloads for it) exceeds the gzip budget.
// Also prints the first-load CSS and the fonts, and flags render-blocking third-party requests in index.html.
// Run after `npm run build`: node tools/check-budget.mjs [dist-dir]

import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';

const BUDGET_JS_GZIP = 250 * 1000;

const dist = resolve(process.argv[2] ?? 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const base = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1].replace(/assets\/[^/]+$/, '') ?? '/';

const fileOf = (url) => join(dist, url.slice(base.length));
const gzipSize = (file) => gzipSync(readFileSync(file), { level: 9 }).length;
const kB = (n) => `${(n / 1000).toFixed(1)} kB`;

const scripts = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map(m => m[1]);
const preloads = [...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map(m => m[1]);
const styles = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(m => m[1]);

const js = [...new Set([...scripts, ...preloads])].map(url => ({ url, gzip: gzipSize(fileOf(url)) }));
const css = styles.map(url => ({ url, gzip: gzipSize(fileOf(url)) }));
const fonts = readdirSync(join(dist, 'assets')).filter(f => f.endsWith('.woff2'))
  .map(f => ({ url: f, bytes: readFileSync(join(dist, 'assets', f)).length }));

for (const { url, gzip } of js) console.log(`js    ${kB(gzip).padStart(9)} gzip  ${url}`);
for (const { url, gzip } of css) console.log(`css   ${kB(gzip).padStart(9)} gzip  ${url}`);
for (const { url, bytes } of fonts) console.log(`font  ${kB(bytes).padStart(9)} woff2 ${url}`);

const total = js.reduce((s, f) => s + f.gzip, 0);
console.log(`\ninitial JS: ${kB(total)} gzip (budget ${kB(BUDGET_JS_GZIP)})`);

const external = [...html.matchAll(/<(?:link|script)[^>]*(?:href|src)="(https?:\/\/[^"]+)"/g)].map(m => m[1]);
let failed = false;
if (external.length) {
  console.error(`render-blocking third-party requests in index.html: ${external.join(', ')}`);
  failed = true;
}
if (total > BUDGET_JS_GZIP) {
  console.error(`initial JS ${kB(total)} exceeds the ${kB(BUDGET_JS_GZIP)} gzip budget`);
  failed = true;
}
process.exit(failed ? 1 : 0);
