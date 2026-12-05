import { test } from '@playwright/test';
import { prepare, gotoApp, fullShot, openCharacter, printFromPlay, waitDomStable, settle, WIZARD, FIGHTER } from './helpers.js';

// Print layout modes in the app: 'compact' (landscape, default) and 'ultra-compact' (portrait),
const MODES = ['compact', 'ultra-compact'];

test.describe('print screen', () => {
  for (const mode of MODES) {
    for (const [key, ch] of [['wizard', WIZARD], ['fighter', FIGHTER]]) {
      test(`${mode} ${key}`, async ({ page }) => {
        await prepare(page, { printLayoutMode: mode });
        await gotoApp(page, { theme: true });
        await openCharacter(page, ch);
        await printFromPlay(page);
        await fullShot(page, `print-screen-${mode}-${key}`);
        await page.emulateMedia({ media: 'print' });
        await waitDomStable(page, '.print-screen');
        await settle(page);
        await fullShot(page, `print-media-${mode}-${key}`);
      });
    }
  }
});
