import { test } from '@playwright/test';
import { prepare, gotoApp, shot, fullShot, openCharacter, editFromPlay, walkBuilder, openDebug, settle, trackExternal, WIZARD, FIGHTER } from './helpers.js';

test.describe('desktop light en', () => {
  test('dashboard', async ({ page }) => {
    await prepare(page);
    const ext = trackExternal(page);
    await gotoApp(page, { theme: true });
    await shot(page, 'dashboard-viewport');
    await fullShot(page, 'dashboard-full');
    console.log('EXTERNAL REQUESTS', JSON.stringify(ext));
  });

  test('new character flow', async ({ page }) => {
    await prepare(page);
    await gotoApp(page);
    await page.locator('mdui-button[icon="add"]').first().click();
    await page.locator('.builder-screen').waitFor();
    await settle(page);
    await shot(page, 'new-character-first');
  });

  test('import dialog', async ({ page }) => {
    await prepare(page);
    await gotoApp(page, { theme: true });
    await page.locator('mdui-button-icon[icon="more_vert"]').click();
    await page.locator('mdui-menu-item[icon="file_download"]').click();
    await page.locator('.import-recipe-dialog').waitFor();
    await page.waitForTimeout(400);
    await settle(page);
    await shot(page, 'import-dialog-empty');
  });

  test('export dialog and import preview', async ({ page }) => {
    await prepare(page);
    await gotoApp(page, { theme: true });
    await openCharacter(page, WIZARD);
    await page.locator('mdui-avatar[slot="trigger"]').click();
    await page.locator('mdui-menu-item[icon="share"]').click();
    await page.locator('.export-recipe-dialog').waitFor();
    const ta = page.locator('.export-recipe-dialog textarea');
    await page.waitForFunction(() => (document.querySelector('.export-recipe-dialog textarea')?.value || '').length > 10);
    await page.waitForTimeout(400);
    await settle(page);
    await shot(page, 'export-dialog');
    const code = await ta.inputValue();
    await page.locator('.export-recipe-dialog mdui-button[variant="text"]').click();
    await page.waitForFunction(() => !document.querySelector('.export-recipe-dialog')?.open);
    await page.waitForTimeout(300);
    // Go back to the dashboard and import the code to show the decoded preview
    await page.locator('.play-screen mdui-top-app-bar mdui-button-icon[icon="arrow_back"]').click();
    await page.locator('.dashboard-hero-card:visible').first().waitFor();
    await settle(page, { theme: true });
    // Dashboard restores its saved scroll position with a 50ms timer; force a deterministic position.
    await page.waitForTimeout(300);
    await page.evaluate(() => { sessionStorage.removeItem('dashboard_scroll_position'); window.scrollTo(0, 0); });
    await page.locator('mdui-button-icon[icon="more_vert"]').click();
    await page.locator('mdui-menu-item[icon="file_download"]').click();
    await page.locator('.import-recipe-dialog').waitFor();
    await page.locator('.import-recipe-dialog textarea').fill(code);
    await page.locator('.import-recipe-dialog', { hasText: WIZARD.name }).waitFor();
    await page.waitForTimeout(800);
    await settle(page);
    // The textarea is filled while its dialog opens, which leaves its scroll offset timing-dependent
    await page.locator('.import-recipe-dialog textarea').evaluate(el => { el.scrollTop = 0; });
    await shot(page, 'import-dialog-preview');
  });

  for (const [key, ch] of [['wizard', WIZARD], ['fighter', FIGHTER]]) {
    test(`builder ${key}`, async ({ page }) => {
      await prepare(page);
      await gotoApp(page, { theme: true });
      await openCharacter(page, ch);
      await editFromPlay(page);
      await walkBuilder(page, `builder-${key}`);
    });
  }

  for (const activitySheet of ['true', 'false']) {
    test(`play activity-sheet=${activitySheet}`, async ({ page }) => {
      await prepare(page, { activitySheet });
      await gotoApp(page, { theme: true });
      await openCharacter(page, WIZARD);
      await shot(page, `play-wizard-activitysheet-${activitySheet}`);
      await page.locator('.play-content__aside').evaluate(e => { e.scrollTop = e.scrollHeight; });
      await settle(page);
      await shot(page, `play-wizard-activitysheet-${activitySheet}-aside-bottom`);
    });
  }

  test('play fighter', async ({ page }) => {
    await prepare(page);
    await gotoApp(page, { theme: true });
    await openCharacter(page, FIGHTER);
    await shot(page, 'play-fighter');
  });

  test('debug drawer and dialogs', async ({ page }) => {
    await prepare(page);
    await gotoApp(page, { theme: true });
    await openCharacter(page, FIGHTER);
    await openDebug(page);
    await shot(page, 'debug-drawer');
  });
});
