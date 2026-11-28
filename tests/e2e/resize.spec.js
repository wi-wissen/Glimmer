import { test, expect } from '@playwright/test';
import { openRoom, saveAt } from './helpers.js';

// Found items are covered by a patch of the clean background. After any resize the patch must still sit
// exactly on the item's box, otherwise the item "comes back" or a smudge appears next to it.
const PAIRS = [[[1920, 1080], [1200, 1000]], [[1366, 768], [2560, 1080]], [[2000, 1220], [1440, 900]], [[1180, 820], [1920, 1080]]];

for (const [[w1, h1], [w2, h2]] of PAIRS) {
  test(`patches stay on their items after resizing ${w1}x${h1} → ${w2}x${h2}`, async ({ page }) => {
    await page.setViewportSize({ width: w1, height: h1 });
    await openRoom(page, saveAt(0, { found: { cabinet: ['quill', 'monocle', 'lodestone', 'ship-in-bottle'] } }));
    for (const size of [{ width: w1, height: h1 }, { width: w2, height: h2 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(400);
      const res = await page.evaluate(async () => {
        const room = await (await fetch('/missions/small-misunderstanding/rooms/cabinet/room.json')).json();
        const scene = document.querySelector('.glimmer-scene').getBoundingClientRect();
        const kx = scene.width / room.scene.width, ky = scene.height / room.scene.height;
        const out = [];
        for (const img of document.querySelectorAll('.glimmer-patch.on')) {
          const id = img.src.split('/items/')[1].split('/')[0];
          const it = room.items.find((i) => i.id === id);
          const [x0, y0, x1, y1] = it.patch;
          const r = img.getBoundingClientRect();
          out.push({ id, dx: Math.abs(r.left - (scene.left + x0 * kx)), dy: Math.abs(r.top - (scene.top + y0 * ky)),
            dw: Math.abs(r.width - (x1 - x0 + 1) * kx), dh: Math.abs(r.height - (y1 - y0 + 1) * ky), loaded: img.complete && img.naturalWidth > 0 });
        }
        return out;
      });
      expect(res.length).toBe(4);
      for (const r of res) {
        expect(r.loaded, r.id).toBe(true);
        for (const k of ['dx', 'dy', 'dw', 'dh']) expect(r[k], `${r.id} ${k} at ${size.width}x${size.height}`).toBeLessThan(1.5);
      }
    }
  });
}
