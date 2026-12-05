import { test, expect } from '@playwright/test';
import { prepare, gotoApp, openCharacter, editFromPlay, printFromPlay, WIZARD } from './helpers.js';

// Hash routing: URL, refresh and back/forward. Plain assertions, no screenshots.
const hashOf = (page) => page.evaluate(() => location.hash);
const entryCount = (page) => page.evaluate(() => window.history.length);
const dashboard = (page) => page.locator('.dashboard-hero-card:visible').first();

test.describe('hash routing', () => {
  test.beforeEach(async ({ page }) => {
    await prepare(page);
  });

  test('opening a character shows its play URL; refresh restores it; back returns to the dashboard', async ({ page }) => {
    await gotoApp(page);
    await openCharacter(page, WIZARD);
    expect(await hashOf(page)).toBe(`#/play/${WIZARD.id}`);

    await page.reload();
    await page.locator('.play-screen').waitFor();
    await expect(page.locator('.play-screen')).toContainText(WIZARD.name);
    expect(await hashOf(page)).toBe(`#/play/${WIZARD.id}`);

    await page.goBack();
    await dashboard(page).waitFor();
    await expect(page.locator('.play-screen')).toHaveCount(0);

    await page.goForward();
    await page.locator('.play-screen').waitFor();
    await expect(page.locator('.play-screen')).toContainText(WIZARD.name);
  });

  test('the in-app back arrow and the browser back agree', async ({ page }) => {
    await gotoApp(page);
    await openCharacter(page, WIZARD);
    const before = await entryCount(page);
    await page.locator('.play-screen mdui-top-app-bar mdui-button-icon[icon="arrow_back"]').click();
    await dashboard(page).waitFor();
    // went back through history instead of pushing another dashboard entry
    expect(await entryCount(page)).toBe(before);
    expect(await hashOf(page)).toBe('');
  });

  test('builder step is in the URL and a refresh restores the draft', async ({ page }) => {
    await gotoApp(page);
    await openCharacter(page, WIZARD);
    await editFromPlay(page);
    expect(await hashOf(page)).toMatch(/^#\/builder\/\w+/);

    await page.locator('.stepper__item[value="class"] .stepper__row').click();
    await expect.poll(() => hashOf(page)).toBe('#/builder/class');
    const entries = await entryCount(page);

    await page.reload();
    await page.locator('.builder-screen').waitFor();
    expect(await hashOf(page)).toBe('#/builder/class');
    await expect(page.locator('.stepper__item[value="class"]')).toHaveClass(/is-active/);
    // the restored draft is the character being edited
    await expect(page.locator('.builder-screen')).toContainText(/Wizard/i);
    expect(await entryCount(page)).toBe(entries);

    // step changes replaced the entry instead of pushing: one back goes to the play screen
    await page.goBack();
    await page.locator('.play-screen').waitFor();
    expect(await hashOf(page)).toBe(`#/play/${WIZARD.id}`);
  });

  test('a new character survives a refresh in the builder', async ({ page }) => {
    await gotoApp(page);
    await page.locator('mdui-button[icon="add"]').first().click();
    await page.locator('.builder-screen').waitFor();
    await expect.poll(() => hashOf(page)).toMatch(/^#\/builder\//);
    await page.reload();
    await page.locator('.builder-screen').waitFor();
    await page.goBack();
    await dashboard(page).waitFor();
  });

  test('unknown ids and routes fall back to the dashboard', async ({ page }) => {
    for (const hash of ['#/play/does_not_exist', '#/print/nope', '#/builder/class', '#/what/ever']) {
      await page.goto(`./${hash}`);
      await page.reload();
      await dashboard(page).waitFor();
      expect(await hashOf(page), hash).toBe('#/');
    }
  });

  test('a deep link opens the print view of a sample', async ({ page }) => {
    await page.goto(`./#/print/${WIZARD.id}`);
    await page.locator('.print-screen').waitFor();
    expect(await hashOf(page)).toBe(`#/print/${WIZARD.id}`);
    await page.locator('.print-screen mdui-button-icon[icon="arrow_back"]').click();
    await page.locator('.play-screen').waitFor();
    expect(await hashOf(page)).toBe(`#/play/${WIZARD.id}`);
  });

  test('print from play, then back', async ({ page }) => {
    await gotoApp(page);
    await openCharacter(page, WIZARD);
    await printFromPlay(page);
    expect(await hashOf(page)).toBe(`#/print/${WIZARD.id}`);
    await page.goBack();
    await page.locator('.play-screen').waitFor();
  });
});
