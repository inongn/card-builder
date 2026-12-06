import { test } from '@playwright/test';
import { prepare, gotoApp, shot, fullShot, openCharacter, settle, WIZARD } from './helpers.js';

test.describe('phone light en (Pixel 7)', () => {
  test.beforeEach(async ({ page }) => {
    await prepare(page);
  });

  test('dashboard', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await shot(page, 'dashboard-viewport');
    await fullShot(page, 'dashboard-full');
  });

  test('builder', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await page.locator('mdui-avatar[slot="trigger"]').click();
    await page.locator('mdui-menu-item[icon="edit"]').click();
    await page.locator('.builder').waitFor();
    await settle(page);
    await shot(page, 'builder-list');
    await page.locator('.step-list__section[data-category="origin"] mdui-list-item').nth(1).click({ position: { x: 60, y: 20 } });
    await settle(page);
    await shot(page, 'builder-species-options');
  });

  test('play', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await shot(page, 'play-wizard-viewport');
    await fullShot(page, 'play-wizard-full');
  });
});
