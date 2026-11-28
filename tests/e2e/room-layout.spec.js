import { test, expect } from '@playwright/test';
import { openRoom, saveAt, inside } from './helpers.js';

const SIZES = [[1366, 768], [1440, 900], [1920, 1080], [2000, 1220], [2560, 1440], [2560, 1080], [1920, 950], [1180, 820], [1200, 1000]];

for (const [w, h] of SIZES) {
  test(`room fits ${w}x${h}: no page scroll, bar inside, only the list scrolls`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openRoom(page, saveAt(0));
    const doc = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, cw: innerWidth, ch: innerHeight }));
    expect(doc.sw).toBeLessThanOrEqual(doc.cw);
    expect(doc.sh).toBeLessThanOrEqual(doc.ch);

    const bar = page.locator('.glimmer-bar');
    const barBox = await bar.boundingBox();
    expect(inside({ x: 0, y: 0, width: w, height: h }, barBox)).toBe(true);
    // The bar itself never scrolls (in neither direction); at most the item list does.
    const barScroll = await bar.evaluate((el) => ({ x: el.scrollWidth - el.clientWidth, y: el.scrollHeight - el.clientHeight }));
    expect(barScroll.x).toBeLessThanOrEqual(1);
    expect(barScroll.y).toBeLessThanOrEqual(1);

    // Every control in the bar is fully visible.
    for (const b of await bar.locator('button:visible').all()) {
      const box = await b.boundingBox();
      if (!box) continue;
      const list = await page.locator('.glimmer-bar ul').first().boundingBox();
      const inList = list && inside(list, { ...box, height: 1, width: 1 });
      if (!inList) expect(inside(barBox, box), await b.getAttribute('aria-label')).toBe(true);
    }
  });
}

test('wide window: side bar on the left, picture fills the height', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1080 });
  await openRoom(page, saveAt(0));
  const bar = await page.locator('.glimmer-bar').boundingBox();
  const scene = await page.locator('.glimmer-scene').evaluate((el) => el.parentElement.getBoundingClientRect().toJSON());
  expect(bar.x).toBeLessThan(scene.x);
  expect(Math.round(scene.height)).toBe(1080);
});

// Owner rule (docs/REQUIREMENTS.md): the bar position with the larger picture wins → 16:9 and wider: left side bar.
for (const [w, h] of [[1920, 1080], [2560, 1440], [1366, 768], [2560, 1080]]) {
  test(`widescreen ${w}x${h}: side bar on the left`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openRoom(page, saveAt(0));
    const bar = await page.locator('.glimmer-bar').boundingBox();
    expect(Math.round(bar.x)).toBe(0);
    expect(Math.round(bar.height)).toBe(h);
  });
}

for (const [w, h] of [[1180, 820], [2000, 1220], [1440, 900]]) test(`taller ${w}x${h}: bar below the picture`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await openRoom(page, saveAt(0));
  const bar = await page.locator('.glimmer-bar').boundingBox();
  expect(Math.round(bar.y + bar.height)).toBe(h);
  expect(Math.round(bar.width)).toBe(w);
});

test('inventory icons stay inside their slots', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openRoom(page, saveAt(1, { found: { cabinet: ['lodestone', 'tuning-fork'] }, inventory: [{ room: 'cabinet', id: 'lodestone' }, { room: 'cabinet', id: 'tuning-fork' }] }));
  const slots = page.locator('.glimmer-bar button:has(img)');
  for (const s of await slots.all()) {
    const box = await s.boundingBox();
    const img = await s.locator('img').boundingBox();
    if (box && img && (await s.locator('img').isVisible())) expect(inside(box, img)).toBe(true);
  }
});
