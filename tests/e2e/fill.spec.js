import { test, expect } from '@playwright/test';
import { openRoom, saveAt, MISSION } from './helpers.js';

const SIZES = [[1366, 768], [1920, 1080], [2000, 1220], [2560, 1080], [1200, 1000], [3440, 1440]];
const stageBox = (page) => page.locator('.glimmer-stage').boundingBox();

for (const [w, h] of SIZES) {
  test(`room and map fill the whole window at ${w}x${h} (no black bands)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openRoom(page, saveAt(1, { found: { cabinet: ['quill'] } }));
    let box = await stageBox(page);
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(w - 1);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(h - 1);

    await page.getByRole('button', { name: 'Menü' }).click();
    await page.getByRole('button', { name: 'Weiterspielen' }).first().waitFor();
    box = await stageBox(page);
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(w - 1);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(h - 1);
  });
}

test('the side list starts at its first item, fully visible', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await openRoom(page, saveAt(1));
  const list = page.locator('.glimmer-bar ul').first();
  const listBox = await list.boundingBox();
  const first = await list.locator('li').first().boundingBox();
  expect(first.y).toBeGreaterThanOrEqual(listBox.y - 1);
  expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
});
