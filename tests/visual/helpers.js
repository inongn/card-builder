import { expect } from '@playwright/test';

// Fixed instant used for every Date in the app (sample timestamps, lastPlayed, ...).
export const FIXED_TIME = new Date('2025-01-15T12:00:00.000Z');

// Sample characters used for the builder walk-through (level 8).
export const WIZARD = { name: 'Blair Spark', id: 'sample_wizard_evoker' };
export const FIGHTER = { name: 'Bryn Vanguard', id: 'sample_fighter_champion' };
export const MOON_DRUID = { name: 'Arden Wilds', id: 'sample_druid_moon' };

const FREEZE_CSS = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';

/**
 * Seed localStorage + freeze time + inject the animation-freeze stylesheet, all before page scripts run.
 */
export async function prepare(page, { locale = 'en' } = {}) {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.addInitScript(({ locale, css }) => {
    // The colour quantizer behind the portrait tint seeds its clusters at random: a constant makes every run pick the same colour
    Math.random = () => 0.5;
    localStorage.setItem('sample_characters_enabled', 'true');
    localStorage.setItem('aspida_locale', locale);
    const inject = () => {
      const s = document.createElement('style');
      s.id = '__vr_freeze';
      s.textContent = css;
      (document.head || document.documentElement).appendChild(s);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
    else inject();
  }, { locale, css: FREEZE_CSS });
}

/** Record every third-party request made by the page (font files etc). */
export function trackExternal(page) {
  const urls = [];
  page.on('requestfinished', (r) => {
    if (!r.url().startsWith('http://localhost')) urls.push(r.url());
  });
  return urls;
}

/** Wait until the page is visually settled. */
export async function settle(page, { theme = false } = {}) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].filter(i => {
    const r = i.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.width > 0;
  }).every(i => i.complete), null, { timeout: 15000 });
  // CSS background images (option card artwork) are not in document.images
  await page.waitForFunction(() => {
    const urls = new Set();
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      const bg = getComputedStyle(el).backgroundImage;
      for (const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)) urls.add(m[1]);
    }
    window.__vrBg = window.__vrBg || {};
    let ok = true;
    for (const u of urls) {
      if (!(u in window.__vrBg)) {
        window.__vrBg[u] = false;
        const i = new Image();
        i.onload = i.onerror = () => { window.__vrBg[u] = true; };
        i.src = u;
      }
      if (!window.__vrBg[u]) ok = false;
    }
    return ok;
  }, null, { timeout: 15000 });
  if (theme) {
    // Hero colour extraction from the portrait finishes asynchronously
    await page.waitForFunction(() => !!document.documentElement.style.getPropertyValue('--hero-primary-rgb'), null, { timeout: 15000 }).catch(() => {});
    // ...and the colour can change again after navigation: wait until the generated scheme class is unchanged for 700ms
    await page.evaluate(() => new Promise((resolve) => {
      const cls = () => document.documentElement.className + document.documentElement.style.cssText;
      let last = cls(); let since = performance.now();
      const tick = () => {
        const now = cls();
        if (now !== last) { last = now; since = performance.now(); }
        if (performance.now() - since > 700) resolve(); else setTimeout(tick, 50);
      };
      tick();
    }));
  }
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(300);
}

/** Wait until the DOM stops changing (print bin-packing re-renders several times). */
export async function waitDomStable(page, selector, { quietMs = 700, timeout = 15000 } = {}) {
  await page.evaluate(({ selector, quietMs, timeout }) => new Promise((resolve) => {
    const el = document.querySelector(selector);
    let t = setTimeout(done, quietMs);
    const hard = setTimeout(done, timeout);
    const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, quietMs); });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    function done() { mo.disconnect(); clearTimeout(t); clearTimeout(hard); resolve(); }
  }), { selector, quietMs, timeout });
}

export async function gotoApp(page, opts) {
  await page.goto('./');
  await page.locator('.screen, .container').first().waitFor();
  await settle(page, opts);
}

/** Elements marked data-visual-mask (the build info: commit hash) are painted over in every screenshot. */
export async function shot(page, name) {
  await expect(page).toHaveScreenshot(`${name}.png`, { mask: [page.locator('[data-visual-mask]')] });
}

/** Resize the viewport to the full document height (cap 16000px), screenshot, restore. */
export async function fullShot(page, name) {
  const vp = page.viewportSize();
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: vp.width, height: Math.min(Math.max(h, vp.height), 16000) });
  await settle(page);
  // Lazy images that the taller viewport just brought into view must have loaded
  await page.evaluate(async () => {
    const images = [...document.images];
    for (const img of images) img.loading = 'eager';
    await Promise.all(images.map(img => img.decode().catch(() => undefined)));
  });
  await page.waitForTimeout(300);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  await page.setViewportSize(vp);
  await settle(page);
}

/** Dashboard FAB menu: "New character" (icon person_add) or "Import recipe" (icon file_download). */
export async function fabMenu(page, icon) {
  await page.locator('.dashboard__fab mdui-fab').click();
  await page.locator(`.dashboard__fab mdui-menu-item[icon="${icon}"]`).click();
}

/** Dashboard -> play (click the card) */
export async function openCharacter(page, ch) {
  // The dashboard hero already set the colour: clear it, so settle() waits for the played portrait's own (under load it can land late)
  await page.evaluate(() => document.documentElement.style.removeProperty('--hero-primary-rgb'));
  await page.locator('.character-card', { hasText: ch.name }).first().click();
  await page.locator('.play-screen').waitFor();
  await settle(page, { theme: true });
}

/** Picks an item of the play screen's overflow menu. */
export async function playMenu(page, icon) {
  await page.locator('.play-screen mdui-button-icon[icon="more_vert"]').click();
  await page.locator(`mdui-menu-item[icon="${icon}"]`).click();
}

export async function editFromPlay(page) {
  await page.locator('.play-screen mdui-button-icon[icon="edit"]').click();
  await page.locator('.builder').waitFor();
  await settle(page);
}

export async function printFromPlay(page) {
  await playMenu(page, 'print');
  await page.locator('.print-screen').waitFor();
  await settle(page);
  await waitDomStable(page, '.print-screen');
  await settle(page);
}

export async function openDebug(page) {
  await playMenu(page, 'bug_report');
  await page.locator('.debug-sheet').waitFor();
  await page.waitForTimeout(300);
  await settle(page);
}

const CATEGORIES = ['origin', 'class', 'abilities', 'arsenal'];

/** The rows of one category of the builder's step list. */
const stepRows = (page, cat) => page.locator(`.step-list__section[data-category="${cat}"] mdui-list-item`);

/** Click every step entry of every category and screenshot the resulting pane (desktop layout). */
export async function walkBuilder(page, prefix) {
  for (const cat of CATEGORIES) {
    const rows = stepRows(page, cat);
    const n = await rows.count();
    for (let i = 0; i < n; i++) {
      await rows.nth(i).click({ position: { x: 60, y: 20 } });
      await settle(page);
      await shot(page, `${prefix}-${cat}-${i + 1}`);
    }
  }
}

export async function openStep(page, cat, index) {
  await stepRows(page, cat).nth(index).click({ position: { x: 60, y: 20 } });
  await settle(page);
}
