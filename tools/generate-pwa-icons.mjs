// Renders the PNG app icons from the shield glyph of public/icon-512.svg with Playwright's Chromium.
// Chrome/Android install prompts and iOS need PNG icons; the SVGs alone are not enough.
//
//   node tools/generate-pwa-icons.mjs
//
// Writes public/icon-192.png and public/icon-512.png ("any": rounded dark tile, transparent corners),
// public/icon-maskable-512.png (full-bleed tile, glyph inside the 80 % safe zone) and public/apple-touch-icon.png
// (180 px, opaque, the system rounds it). Commit the results; they only change if the artwork does.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const publicDir = new URL('../public/', import.meta.url);
const source = readFileSync(new URL('icon-512.svg', publicDir), 'utf8');
const glyph = [...source.matchAll(/<path [^>]*\/>/g)].map(m => m[0]).join('');
if (!glyph) throw new Error('icon-512.svg: no glyph paths found');

const TILE = '#121212';
// The glyph is drawn in a 24-unit box, centred on (12, 12).
const svg = ({ size, rounded, glyphScale }) => {
    const shift = 256 - 12 * glyphScale;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
  <rect width="512" height="512" ${rounded ? 'rx="112" ' : ''}fill="${TILE}"/>
  <g transform="translate(${shift}, ${shift}) scale(${glyphScale})">${glyph}</g>
</svg>`;
};

const icons = [
    { file: 'icon-192.png', size: 192, rounded: true, glyphScale: 16 },
    { file: 'icon-512.png', size: 512, rounded: true, glyphScale: 16 },
    // Maskable: launchers crop to a circle of 80 % of the width, so keep the glyph well inside it.
    { file: 'icon-maskable-512.png', size: 512, rounded: false, glyphScale: 13 },
    { file: 'apple-touch-icon.png', size: 180, rounded: false, glyphScale: 14 },
];

const browser = await chromium.launch();
try {
    for (const icon of icons) {
        const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });
        await page.setContent(`<body style="margin:0;background:transparent">${svg(icon)}</body>`);
        const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: icon.size, height: icon.size } });
        writeFileSync(new URL(icon.file, publicDir), png);
        await page.close();
        console.log(`${icon.file} (${icon.size}x${icon.size}, ${png.length} bytes)`);
    }
} finally {
    await browser.close();
}
