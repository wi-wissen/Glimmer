import { test, expect } from '@playwright/test';
import { saveAt, MISSION, inside } from './helpers.js';

test('a German browser on / lands on /de/', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/de\/$/);
  await ctx.close();
});

test('an English choice is remembered', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.goto('/de/');
  await page.locator('[data-lang-choice="en"]').first().click();
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/de\//);
  await ctx.close();
});

test('pages load without errors in both languages', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  for (const path of ['/', '/de/', '/how-to-play/', '/so-wird-gespielt/', '/missions/merely-a-small-misunderstanding/', '/missionen/eigentlich-nur-ein-kleines-missverstaendnis/']) {
    await page.goto(path);
  }
  expect(errors).toEqual([]);
});

test('finds on the home page stay inside their tiles', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/de/');
  const found = { cabinet: ['quill', 'monocle', 'lodestone', 'chess-knight'], arboretum: ['garden-gnome', 'goat-bell', 'watering-can'] };
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [`glimmer:save:${MISSION}`, saveAt(2, { found })]);
  await page.reload();
  const tiles = page.locator('li:has(img)');
  await expect(tiles.first()).toBeVisible();
  for (const t of await tiles.all()) {
    const box = await t.boundingBox();
    const img = await t.locator('img').boundingBox();
    expect(inside(box, img)).toBe(true);
  }
  const doc = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(doc).toBeLessThanOrEqual(0);
});
