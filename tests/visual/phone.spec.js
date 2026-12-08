import { test } from '@playwright/test';
import { prepare, gotoApp, shot, fullShot, openCharacter, editFromPlay, settle, WIZARD, MOON_DRUID } from './helpers.js';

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
    await editFromPlay(page);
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
    for (const tab of ['actions']) {
      await page.locator(`mdui-tab[value="${tab}"]`).click();
      await settle(page);
      await fullShot(page, `play-wizard-${tab}-full`);
    }
  });

  test('allies', async ({ page }) => {
    await gotoApp(page, { theme: true });
    await openCharacter(page, MOON_DRUID);
    await page.locator('mdui-tab[value="allies"]').click();
    // Park the pointer off the tabs and cards so no hover state layer ends up in the shots
    await page.mouse.move(0, 0);
    await page.locator('mdui-tab[value="allies"]').evaluate(el => el.blur());
    await settle(page);
    await shot(page, 'play-druid-allies-viewport');
    // A companion and a wild shape open: the save line shows only on the form
    await page.locator('.ally-card__head').nth(0).click();
    await page.locator('.ally-card__head').nth(1).click();
    await page.mouse.move(0, 0);
    await page.locator('.ally-card__head').nth(1).evaluate(el => el.blur());
    await settle(page);
    await fullShot(page, 'play-druid-allies-open-full');
  });
});
