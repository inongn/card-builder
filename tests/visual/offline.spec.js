import { test, expect } from '@playwright/test';
import { WIZARD } from './helpers.js';

// The app shell, compiled data, locale assets, sample characters and fonts are precached: load once online, go offline,
// reload, open a character.
test.use({ serviceWorkers: 'allow' });

test('loads and opens a character offline after one online visit', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('sample_characters_enabled', 'true'));
  await page.goto('./');
  await page.locator('.container').first().waitFor();

  // Wait for the service worker to take control and finish precaching.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(async () => page.evaluate(async () => {
    const name = (await caches.keys()).find(k => k.includes('precache'));
    return name ? (await (await caches.open(name)).keys()).length : 0;
  }), { timeout: 30_000 }).toBeGreaterThan(20);

  await context.setOffline(true);
  await page.reload();
  await page.locator('.dashboard-hero-card:visible', { hasText: WIZARD.name }).first().waitFor();
  await page.locator('.dashboard-hero-card:visible', { hasText: WIZARD.name }).first().click();
  await page.locator('.play-screen').waitFor();
  await expect(page.locator('.play-screen')).toContainText(/Bonus Actions|Actions/);

  // Fonts came from the cache: the app's faces are loaded and no icon fell back to ligature text.
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
  });
  expect(fonts).toEqual(expect.arrayContaining(['Google Sans', 'Material Icons']));
});
