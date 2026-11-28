import { test, expect } from '@playwright/test';
import { saveAt, MISSION } from './helpers.js';

const PLAY_DE = '/spielen/eigentlich-nur-ein-kleines-missverstaendnis/';

async function openMap(page, save) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/de/');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [`glimmer:save:${MISSION}`, save]);
  await page.goto(PLAY_DE);
  await page.getByRole('button', { name: 'Weiterspielen' }).first().waitFor();
}

test('the menu offers continue and start over; start over asks first', async ({ page }) => {
  await openMap(page, saveAt(2, { found: { cabinet: ['quill'] } }));
  await expect(page.getByRole('button', { name: 'Weiterspielen' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Neu beginnen' }).click();
  await page.getByRole('button', { name: 'Ja, neu beginnen' }).click();
  await expect(page.getByRole('button', { name: /Los geht/ }).first()).toBeVisible();
  const save = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), `glimmer:save:${MISSION}`);
  expect(save.room).toBe(0);
});

test('a finished room can be played again from its card, then the map comes back', async ({ page }) => {
  await openMap(page, saveAt(2, { found: { cabinet: ['quill', 'monocle'] } }));
  await page.getByRole('button', { name: /Kuriositätenkabinett: Nochmal spielen/ }).click();
  await page.locator('.glimmer-scene').waitFor();
  await expect(page.getByText('0/12')).toBeVisible();
  const save = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), `glimmer:save:${MISSION}`);
  expect(save.room).toBe(2); // progress stays
});

test('the current room can be restarted from the map', async ({ page }) => {
  await openMap(page, saveAt(0, { found: { cabinet: ['quill', 'monocle'] } }));
  await page.getByRole('button', { name: 'Raum neu starten' }).click();
  await page.locator('.glimmer-scene').waitFor();
  await expect(page.getByText('0/12')).toBeVisible();
});

test('German pages use German words in the address, English pages English ones', async ({ page }) => {
  await page.goto('/de/');
  const de = await page.locator(`a[href^="/spielen/"], a[href^="/missionen/"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(de.length).toBeGreaterThan(0);
  for (const h of de) expect(h).toMatch(/^\/(spielen|missionen)\/eigentlich-nur-ein-kleines-missverstaendnis\/$/);
  await page.goto('/');
  const en = await page.locator(`a[href^="/play/"], a[href^="/missions/"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => !h.endsWith('.webp')));
  for (const h of en) expect(h).toMatch(/^\/(play|missions)\/merely-a-small-misunderstanding\/$/);
  await page.goto('/missionen/eigentlich-nur-ein-kleines-missverstaendnis/');
  await page.locator('[data-lang-choice="en"]').first().click();
  await expect(page).toHaveURL(/\/missions\/merely-a-small-misunderstanding\/$/);
});
