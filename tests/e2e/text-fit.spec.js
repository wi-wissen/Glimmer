import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { openRoom, saveAt, inside } from './helpers.js';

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
      // Items of a scrolling list may be scrolled out of view; they are only checked for being cut or clamped.
      const scrolled = scroller && scroller.contains(el) && (scroller.scrollHeight > scroller.clientHeight + 1 || scroller.scrollWidth > scroller.clientWidth + 1);
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const rect of r.getClientRects()) {
        const out = rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1;
        if (out && !scrolled) { bad.push(text); break; }
      }
      const cs = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') bad.push(`${text} (cut)`);
      if (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) bad.push(`${text} (clamped)`);
      if (parseFloat(cs.fontSize) < 11.5) bad.push(`${text} (font ${cs.fontSize})`);
    }
    return bad;
  });
}

const helperLines = (lang) => {
  const h = JSON.parse(fs.readFileSync(`public/missions/small-misunderstanding/text/${lang}.json`, 'utf8')).helper;
  return [...h.idle, ...h.hint.flat(), ...h.found].sort((a, b) => b.length - a.length)[0];
};
const LONGEST_BARK = { de: helperLines('de'), en: helperLines('en') };

/** The fullest bar of the mission: three inventory items carried, and a hint for the longest names. */
const FULL = saveAt(3, {
  inventory: [{ room: 'cabinet', id: 'tuning-fork' }, { room: 'arboretum', id: 'lantern-bloom' }, { room: 'workshop', id: 'door-shim' }],
  consumed: [{ room: 'cabinet', id: 'lodestone', by: 'arboretum' }],
  used: { arboretum: ['floating-cluster'] },
});

for (const [w, h] of SIZES) {
  for (const lang of ['de', 'en']) {
    test(`no cut-off text in the room bar at ${w}x${h} (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openRoom(page, saveAt(0, { found: { cabinet: ['quill'] } }), lang);
      expect(await clippedTexts(page, '.glimmer-bar')).toEqual([]);
      // With a hint the helper names the item it looks for.
      await page.locator('.glimmer-charge').click();
      await page.waitForTimeout(150);
      // Barks are picked at random: measure with the longest one.
      await page.locator('[data-bark]').evaluate((el, t) => { el.textContent = t; }, LONGEST_BARK[lang]);
      expect(await clippedTexts(page, '.glimmer-bar')).toEqual([]);
      // A full inventory: every slot and label inside the bar and clickable.
      await openRoom(page, FULL, lang);
      expect(await clippedTexts(page, '.glimmer-bar')).toEqual([]);
      const bar = await page.locator('.glimmer-bar').boundingBox();
      for (const slot of await page.locator('.glimmer-bar li button[aria-pressed]').filter({ has: page.locator('img') }).all()) {
        const b = await slot.boundingBox();
        expect(inside(bar, b)).toBe(true);
        const hit = await slot.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
        expect(hit).toBe(true);
      }
    });
  }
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
