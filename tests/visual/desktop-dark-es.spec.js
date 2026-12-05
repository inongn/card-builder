import { test } from '@playwright/test';
import { prepare, gotoApp, shot, fullShot, openCharacter, editFromPlay, openStep, printFromPlay, WIZARD } from './helpers.js';

test.describe('desktop dark es', () => {
  test.beforeEach(async ({ page }) => {
    await prepare(page, { locale: 'es', activitySheet: 'true', printLayoutMode: 'compact' });
  });

  test('dashboard', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await shot(page, 'dashboard-viewport');
    await fullShot(page, 'dashboard-full');
  });

  test('builder step with options', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await editFromPlay(page);
    await openStep(page, 'origin', 1);
    await shot(page, 'builder-species-options');
  });

  test('play', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await shot(page, 'play-wizard');
  });

  test('print', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await printFromPlay(page);
    await fullShot(page, 'print-screen-compact-wizard');
  });
});
