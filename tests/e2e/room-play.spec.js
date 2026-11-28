import { test, expect } from '@playwright/test';
import { openRoom, saveAt, MISSION } from './helpers.js';

test('selecting an inventory item makes its spot glow and says where it belongs', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openRoom(page, saveAt(1, { found: { cabinet: ['lodestone'] }, inventory: [{ room: 'cabinet', id: 'lodestone' }] }));
  await page.getByRole('button', { name: /Magnetstein/ }).last().click();
  await expect(page.locator('.glimmer-target')).toHaveCount(1);
  await expect(page.getByText(/leuchtenden Stelle/)).toBeVisible();
});

test('an inventory item needed elsewhere says so', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openRoom(page, saveAt(1, { found: { cabinet: ['tuning-fork'] }, inventory: [{ room: 'cabinet', id: 'tuning-fork' }] }));
  await page.getByRole('button', { name: /Stimmgabel/ }).last().click();
  await expect(page.locator('.glimmer-target')).toHaveCount(0);
  await expect(page.getByText(/anderen Raum/)).toBeVisible();
});

test('the helper names the item it points at', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openRoom(page, saveAt(0));
  await page.locator('.glimmer-bar button[aria-label*="Pip"], .glimmer-bar button[aria-label*="Hilfe"]').first().click();
  await expect(page.getByText(/Pip sucht:/)).toBeVisible();
});

test('using an item visibly frees the item it unlocks', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openRoom(page, saveAt(1, { found: { cabinet: ['lodestone'] }, inventory: [{ room: 'cabinet', id: 'lodestone' }] }));
  await page.getByRole('button', { name: /Magnetstein/ }).last().click();
  const spot = page.locator('.glimmer-target');
  const box = await spot.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.glimmer-reveal')).toHaveCount(1);
  await expect(page.locator('.glimmer-light')).toHaveCount(1);
});
