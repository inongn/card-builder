import { test } from '@playwright/test';
import { prepare, gotoApp, fullShot, openCharacter, printFromPlay, waitDomStable, settle, WIZARD, FIGHTER, MOON_DRUID } from './helpers.js';

// The print view (portrait Letter): a one-page wizard and fighter, and a moon druid that adds a continuation page and statblock pages.
test.describe('print screen', () => {
  for (const [key, ch] of [['wizard', WIZARD], ['fighter', FIGHTER], ['druid', MOON_DRUID]]) {
    test(key, async ({ page }) => {
      await prepare(page);
      await gotoApp(page, { theme: true });
      await openCharacter(page, ch);
      await printFromPlay(page);
      await fullShot(page, `print-screen-${key}`);
      await page.emulateMedia({ media: 'print' });
      await waitDomStable(page, '.print-screen');
      await settle(page);
      await fullShot(page, `print-media-${key}`);
    });
  }
});
