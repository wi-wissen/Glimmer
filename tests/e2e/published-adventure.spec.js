import { readFileSync } from 'node:fs';
import { expect, test } from './previewTest.js';
import { MISSION, saveAt } from './helpers.js';
import { finishArrivalLines, reachLowerCorridor, selectScannerCell } from './arrivalRoute.js';
import { playthroughRoute, runPlaythrough } from './playthroughRoute.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const key = `glimmer:adventure:${MISSION}`;
const old = `glimmer:save:${MISSION}`;
const pages = {
  de: { home: '/de/', play: '/spielen/eigentlich-nur-ein-kleines-missverstaendnis/' },
  en: { home: '/', play: '/play/merely-a-small-misunderstanding/' },
};
const labels = Object.fromEntries(['de', 'en'].map(lang => [lang, JSON.parse(readFileSync(new URL(`../../src/i18n/${lang}.json`, import.meta.url)))]));
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('a player reaches the end of Act I from the home page, and the site then shows it as finished', async ({ page }) => {
  test.setTimeout(180_000);
  const failed = [];
  page.on('pageerror', error => failed.push(error.message));
  page.on('response', response => { if (response.status() >= 400) failed.push(response.url()); });
  await page.goto(pages.en.home);
  await runPlaythrough(page, playthroughRoute, 'en', async () => {
    await page.locator(`a[href="${pages.en.play}"]`).first().click();
    await button(page, labels.en['game.start']).click();
  });
  expect(failed).toEqual([]);
  await page.goto(pages.en.home);
  await expect(page.locator(`[data-mission-card="${MISSION}"]`)).toContainText(labels.en['game.epilogue.title']);
  await expect(page.locator('li:has(img)')).toHaveCount(8);
});

test('a German run is saved, offered on the home page and continued', async ({ page }) => {
  await page.goto(pages.de.play);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page).toHaveTitle(/(Missverständnis|Misunderstanding) · Glimmer/);
  await button(page, labels.de['game.start']).click();
  await reachLowerCorridor(page, 'de');
  await expect(page.locator('.debug-skip')).toHaveCount(0);
  const saved = await page.evaluate(name => localStorage.getItem(name), key);
  await page.goto(pages.de.home);
  await page.locator(`section:not([data-mission-section]) a[href="${pages.de.play}"]`).click();
  await button(page, labels.de['game.continue']).click();
  await expect(page.locator('.door')).toHaveCount(2);
  expect(JSON.parse(await page.evaluate(name => localStorage.getItem(name), key)).save).toEqual(JSON.parse(saved).save);
});

test('starting over asks first', async ({ page }) => {
  await page.goto(pages.en.play);
  await button(page, labels.en['game.start']).click();
  await expect(page.locator('.vestibule')).toBeVisible();
  await page.reload();
  const saved = await page.evaluate(name => localStorage.getItem(name), key);
  await button(page, labels.en['game.restartMission']).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  expect(await page.evaluate(name => localStorage.getItem(name), key)).toBe(saved);
  await expect(button(page, labels.en['game.continue'])).toBeVisible();
});

test('progress in the old mission stays stored and is explained', async ({ page }) => {
  const save = JSON.stringify(saveAt(2, { found: { cabinet: ['quill', 'monocle'] } }));
  await page.goto(pages.de.home);
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [old, save]);
  await page.reload();
  // Nothing to continue, but the finds stay on the shelf.
  await expect(page.locator('li:has(img)')).toHaveCount(2);
  await expect(page.locator(`[data-mission-card="${MISSION}"]`)).toBeVisible();
  await page.goto(pages.de.play);
  await expect(page.getByText(labels.de['adventure.retold'])).toBeVisible();
  await button(page, labels.de['game.start']).click();
  await expect(page.locator('.vestibule')).toBeVisible();
  expect(await page.evaluate(name => localStorage.getItem(name), old)).toBe(save);
});

test('the skip arrow appears only after ?debug in the address or typing the word', async ({ page }) => {
  await page.goto(pages.en.play);
  await button(page, labels.en['game.start']).click();
  await finishArrivalLines(page, 'intro');
  const arrow = page.locator('.debug-skip');
  await page.keyboard.type('debu');
  await expect(arrow).toHaveCount(0);
  await page.keyboard.type('g');
  await arrow.click();
  await finishArrivalLines(page, 'found');
  await expect(page.locator('.case-item')).toHaveCount(1);

  await page.goto(`${pages.de.play}?debug`);
  await button(page, labels.de['game.continue']).click();
  await selectScannerCell(page, 'de');
  await page.locator('.pip-companion').click();
  await finishArrivalLines(page, 'registered');
  await page.locator('.inner-hatch').click();
  await finishArrivalLines(page, 'welcome');
  await expect(arrow).toHaveCount(0);
});

test('test entries in the address do nothing', async ({ page }) => {
  for (const entry of ['encounter=door', 'passage=5', 'record-playthrough=1']) {
    await page.goto(`${pages.en.play}?${entry}`);
    await expect(button(page, labels.en['game.start'])).toBeVisible();
    await expect(page.locator('.encounter-bar, [data-example], [data-checkpoint]')).toHaveCount(0);
  }
});

test('the adventure starts offline once it has been opened', async ({ page, context }) => {
  await page.goto(pages.en.play);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(button(page, labels.en['game.start'])).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await button(page, labels.en['game.start']).click();
  await expect(page.locator('.vestibule')).toBeVisible();
});

test.describe('loading behind the menu', () => {
  // The service worker would answer in place of the routes below.
  test.use({ serviceWorkers: 'block' });

  /** Painting of the place, after its name: the build adds a hash to it. */
  const painting = name => new RegExp(`/${name}\\.[^/]+\\.webp$`);

  test('the first place loads after the picture of the menu, and the game opens on it', async ({ page }) => {
    const asked = [];
    page.on('request', request => asked.push(new URL(request.url()).pathname));
    const times = name => asked.filter(path => painting(name).test(path)).length;
    let release;
    const waiting = new Promise(resolve => { release = resolve; });
    await page.route(painting('lower'), async route => { await waiting; await route.continue(); });
    await page.goto(pages.en.play, { waitUntil: 'commit' });
    await expect(button(page, labels.en['game.start'])).toBeVisible();
    await expect.poll(() => times('lower')).toBe(1);
    expect(times('room')).toBe(0);
    release();
    await expect.poll(() => times('room')).toBe(1);
    await page.waitForLoadState('networkidle');
    await button(page, labels.en['game.start']).click();
    await expect(page.locator('.vestibule .painting')).toBeVisible();
    // Neither faded in nor asked for again: it was already there.
    await expect(page.locator('.vestibule .painting')).not.toHaveClass(/waiting|arriving/);
    expect(times('room')).toBe(1);

    // A saved run loads the place it goes on in instead.
    await reachLowerCorridor(page, 'en');
    await page.waitForLoadState('networkidle');
    asked.length = 0;
    await page.reload({ waitUntil: 'networkidle' });
    await expect(button(page, labels.en['game.continue'])).toBeVisible();
    expect(times('lower')).toBeGreaterThan(0);
    expect(times('room')).toBe(0);
  });
});
