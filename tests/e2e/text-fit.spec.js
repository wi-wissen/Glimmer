import { test, expect } from '@playwright/test';
import { openRoom, saveAt } from './helpers.js';

const SIZES = [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2000, 1220], [2560, 1440], [2560, 1080], [1920, 950], [3440, 1440], [1180, 820], [1024, 768]];

/** Every piece of text in `selector` that is cut off or sticks out of the container (except a scrolling list). */
async function clippedTexts(page, selector) {
  return page.locator(selector).evaluate((root) => {
    const box = root.getBoundingClientRect();
    const scroller = root.querySelector('ul');
    const bad = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent.trim();
      if (!text) continue;
      const el = n.parentElement;
      if (!el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue;
      if (scroller && scroller.contains(el) && !scroller.closest('.glimmer-bar ul + *')) { /* list items: checked below for clamping only */ }
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const rect of r.getClientRects()) {
        const out = rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1;
        if (out) { bad.push(text); break; }
      }
      const cs = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') bad.push(`${text} (cut)`);
      if (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) bad.push(`${text} (clamped)`);
      if (parseFloat(cs.fontSize) < 11.5) bad.push(`${text} (font ${cs.fontSize})`);
    }
    return bad;
  });
}

for (const [w, h] of SIZES) {
  test(`no cut-off text in the room bar at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openRoom(page, saveAt(1, { found: { arboretum: ['garden-gnome'] } }));
    expect(await clippedTexts(page, '.glimmer-bar')).toEqual([]);
  });
}

test('no cut-off text on the mission map', async ({ page }) => {
  for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/de/');
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 1, missionId: 'small-misunderstanding', room: 2, found: { cabinet: ['quill'] }, inventory: [], consumed: [], shards: [], seenScenes: ['intro'], used: {}, minigames: [] })), 'glimmer:save:small-misunderstanding');
    await page.goto('/spielen/eigentlich-nur-ein-kleines-missverstaendnis/');
    await page.getByRole('button', { name: 'Weiterspielen' }).first().waitFor();
    expect(await clippedTexts(page, '.glimmer-stage')).toEqual([]);
  }
});
