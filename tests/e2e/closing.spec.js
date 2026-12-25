import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import closing from '../../tools/playtest-p1/closing/closing.json' with { type: 'json' };
import { closingSummary } from '../../tools/playtest-p1/closing/summary.js';
import { closingSave } from '../engine/closingRun.js';
import { endLine, finishStory } from './arrivalRoute.js';
import { fixture } from './playthroughRoute.js';
import { expect, test } from './previewTest.js';

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });

const { beats } = fixture.lowerDeck;
const counts = { misses: 0, hints: 1, mismatches: 12 };
const screen = page => page.locator('.closing-screen');
const total = story => closingSummary(story, { found: {} }).total;
const pack = new URL('../../public/missions/small-misunderstanding/', import.meta.url);

const storedRun = page => page.evaluate(() => Object.entries(localStorage).find(([key]) => /^glimmer:preview:(?!.*:(encounter|slots))/.test(key)));

async function startFresh(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start fresh', exact: true }).click();
}

/** Continue a run right before its last beat. `change` may edit the saved run first. */
async function openRun(page, { story = fixture, change, ...options } = {}) {
  await startFresh(page);
  await expect.poll(() => storedRun(page)).toBeTruthy();
  const [key, started] = await storedRun(page);
  const run = JSON.parse(closingSave(story, JSON.parse(started).revision, { lang: 'en', counts, ...options }));
  change?.(run);
  await page.evaluate(entry => localStorage.setItem(...entry), [key, JSON.stringify(run)]);
  await page.reload();
  await page.getByRole('button', { name: fixture.ui[options.lang ?? 'en'].resume, exact: true }).click();
}

/** All further things of the pack join the searches, so there are more than sixty to find. */
async function growStory(page) {
  const grown = structuredClone(fixture);
  for (const room of Object.values(grown.rooms)) {
    const offered = [room, ...(room.laterSearches ?? [])].flatMap(({ items }) => items.map(({ id }) => id));
    const file = new URL(`rooms/${room.id}/room.json`, pack);
    room.items.push(...JSON.parse(readFileSync(file, 'utf8')).items.filter(({ id }) => !offered.includes(id)));
  }
  await page.route('**/*glimmer-playtest*', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/export const fixture = \{.*\};/, () => `export const fixture = ${JSON.stringify(grown)};`);
    await route.fulfill({ response, body });
  });
  await page.route(/rooms\/.*\.(webp|png)/, route => {
    const file = new URL(new URL(route.request().url()).pathname.replace(/^.*?rooms\//, 'rooms/'), pack);
    return existsSync(file) ? route.fulfill({ path: fileURLToPath(file) }) : route.continue();
  });
  return grown;
}

test('the closing screen opens after the last line, shows the run and can be opened again', async ({ page }) => {
  const ui = closing.ui.en;
  await openRun(page);
  await expect(screen(page)).toHaveCount(0);
  await finishStory(page, beats.farewell);
  await expect(screen(page)).toBeVisible();
  await expect(screen(page).getByRole('heading', { level: 2 })).toHaveText(ui.log);
  await expect(screen(page).locator('[data-met]')).toHaveCount(closing.met.length);

  const all = total(fixture);
  await expect(screen(page).locator('.total')).toHaveText(`${all} of ${all}`);
  await expect(screen(page).locator('.finds-made li')).toHaveCount(all);
  await expect(screen(page).locator('[data-count] dd')).toHaveText(['not once', 'once', '12 times']);
  await expect(screen(page).locator('.goats')).toHaveText(`Goats: 0 · Bells: ${closing.bells.length}`);

  await page.getByRole('button', { name: ui.toCredits }).click();
  await expect(screen(page).getByRole('heading', { level: 2 })).toHaveText(ui.credits);
  await expect(screen(page).locator('a')).toHaveCount(0);
  await page.getByRole('button', { name: ui.toLog }).click();
  await expect(screen(page).locator('.total')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(screen(page)).toHaveCount(0);
  const again = page.getByRole('button', { name: ui.open });
  await expect(again).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(screen(page)).toBeVisible();
  // Tab never reaches the game behind it.
  await expect(screen(page)).not.toHaveClass(/fresh/);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('.closing-screen')))).toBe(true);
  }
  await page.getByRole('button', { name: ui.toCredits }).click();
  await page.getByRole('button', { name: ui.replay }).click();
  await expect(screen(page)).toHaveCount(0);
  await finishStory(page, beats.reply, 'click', true);
  await expect(page.locator('.scene-dialogue')).toHaveCount(0);
  await expect(screen(page)).toHaveCount(0);
});

test('a finished run from before the counts opens without the screen, and its log leaves the counts out', async ({ page }) => {
  await openRun(page, {
    counts: undefined,
    change({ save }) { save.story.heard.push(beats.farewell); save.story.playing = null; },
  });
  const again = page.getByRole('button', { name: closing.ui.en.open });
  await expect(again).toBeVisible();
  await expect(screen(page)).toHaveCount(0);
  await again.click();
  await expect(screen(page).locator('.goats')).toHaveText(`Goats: 0 · Bells: ${closing.bells.length}`);
  await expect(screen(page).locator('[data-count]')).toHaveCount(0);
  await expect(page.locator('.closing-screen')).not.toContainText('null');
});

test('clicks that hit nothing and hints are counted and survive a reload', async ({ page }) => {
  await startFresh(page);
  const counted = async () => JSON.parse((await storedRun(page))[1]).counts;
  const picture = page.locator('.vestibule .painting');
  const miss = () => picture.click({ position: { x: 8, y: 8 } });
  for (const id of fixture.arrival.sequences.intro) await endLine(page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`));
  await expect(page.locator('.scene-dialogue')).toHaveCount(0);
  expect(await counted()).toEqual({ misses: 0, hints: 0, mismatches: 0 });
  await miss();
  await miss();
  await page.locator(`[data-tool="${fixture.arrival.tools[0].id}"]`).click();
  await page.locator('.pip-companion').click();
  await expect.poll(counted).toEqual({ misses: 2, hints: 1, mismatches: 0 });
  await page.reload();
  await page.getByRole('button', { name: fixture.ui.en.resume, exact: true }).click();
  await miss();
  await expect.poll(counted).toEqual({ misses: 3, hints: 1, mismatches: 0 });
});

for (const lang of ['de', 'en']) {
  test(`both pages fit every screen with more than sixty finds (${lang})`, async ({ page }) => {
    const grown = await growStory(page);
    expect(total(grown)).toBeGreaterThan(60);
    await openRun(page, { story: grown, lang, counts: { misses: 1234, hints: 1234, mismatches: 1234 } });
    await finishStory(page, beats.farewell);
    const cutOff = () => screen(page).evaluate((dialog) => {
      const frame = dialog.getBoundingClientRect();
      const inside = ({ left, right, top, bottom }) => left >= frame.left - 1 && right <= frame.right + 1 && top >= frame.top - 1 && bottom <= frame.bottom + 1;
      const wrong = [...dialog.querySelectorAll('*')].filter(node => !node.closest('.portrait, svg, .sr-only') && (!inside(node.getBoundingClientRect())
        || (node.clientHeight && (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1))));
      const page = document.documentElement;
      return [...wrong.map(node => `${node.tagName}.${node.className} ${node.textContent.trim().slice(0, 30)}`), ...(page.scrollHeight > page.clientHeight ? ['page'] : [])];
    });
    for (const [width, height] of [[1366, 768], [1280, 800], [1024, 768], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await expect(screen(page).locator('.finds-made li')).toHaveCount(total(grown));
      expect(await cutOff(), `log ${width}x${height}`).toEqual([]);
      await page.getByRole('button', { name: closing.ui[lang].toCredits }).click();
      expect(await cutOff(), `credits ${width}x${height}`).toEqual([]);
      await page.getByRole('button', { name: closing.ui[lang].toLog }).click();
    }
  });
}
