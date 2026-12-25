import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { MISSION } from './helpers.js';
import { endLine, finishStory, skipArrival } from './arrivalRoute.js';
import { finishSearchRewards, fixture, maskSource } from './playthroughRoute.js';

/** Shared by the p1-*.spec.js files (the local playtest). */
export const readRoom = (id) => JSON.parse(readFileSync(new URL(`../../public/missions/${MISSION}/rooms/${id}/room.json`, import.meta.url)));
export const core = readRoom('core');
export const garden = readRoom('arboretum');
export const deck = readRoom('observation-deck');
export const workshop = readRoom('workshop');
export const cabinet = readRoom('cabinet');
/** The preview's Core search, in the order the list offers it. */
export const coreTargets = ['prototype-wing', 'folded-map', 'origami-star', 'toy-rocket',
  'polishing-cloth', 'beach-pebble', 'childs-drawing', 'old-name-plate'];
export const consoleBox = core.interactions.find((spot) => spot.id === 'song-console').bbox;
/** Ask Pip for a hint and skip to his question. Returns the lines he said on the way, the question last. */
export async function askPip(page, input = 'click') {
  await page.locator('.pip-companion')[input]();
  const scene = page.locator('.scene-dialogue');
  const said = [];
  await expect(async () => {
    const line = await scene.getAttribute('data-line', { timeout: 500 });
    if (said.at(-1) !== line) said.push(line);
    if (await scene.getAttribute('data-phase', { timeout: 500 }) !== 'choices') await scene.locator('.speech-card')[input]({ timeout: 500 });
    await expect(page.locator('.choices button').first()).toBeVisible({ timeout: 100 });
  }).toPass({ intervals: [50] });
  const last = await scene.getAttribute('data-line');
  return said.at(-1) === last ? said : [...said, last];
}
/** The replies on offer, without their numbers. */
export const offered = page => page.locator('.choices button > span:last-child').allTextContents();
/** Choose a reply and skip to the end of its answer. */
export async function answer(page, labelId, lineId, lang = 'en', input = 'click') {
  const scene = page.locator('.scene-dialogue');
  // Two quick presses on the same spot count as a double click, and the second is ignored on purpose.
  await expect(async () => {
    if (await scene.getAttribute('data-line') !== lineId) await page.locator('.choices button').filter({ hasText: spoken(labelId, lang) })[input]({ timeout: 500 });
    await expect(scene).toHaveAttribute('data-line', lineId, { timeout: 300 });
  }).toPass({ intervals: [600] });
  await expect(async () => {
    if (!await page.locator('.choices button').count()) await page.locator('.scene-dialogue .speech-card')[input]({ timeout: 500 });
    await expect(page.locator('.choices button').first()).toBeVisible({ timeout: 100 });
  }).toPass({ intervals: [50] });
  await expect(page.locator('.scene-dialogue .glimmer-subs')).toContainText(spoken(lineId, lang));
}

/** The catalogue text of a line. */
export const spoken = (id, lang = 'en') => fixture.dialogue.lines[id].text[lang];
export const { story } = fixture.dialogue.refs;
export const light = (page) => page.locator('.glimmer-light');
export const patch = (page, id) => page.locator(`.glimmer-patch[data-item="${id}"]`);
export const forkButton = (page) => page.locator('.case-item').filter({ hasText: /tuning fork|Stimmgabel/i });
export const toolCase = (page) => page.locator('.tool-case');
export async function carryOutside(page) {
  const box = await page.locator('.case-dialog').boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x - 12, y);
  await expect(page.locator('.case-dialog')).toBeVisible();
  await page.mouse.move(box.x - 48, y);
  await expect(page.locator('.case-dialog')).not.toBeVisible();
  await expect(page.locator('.held-cursor')).toBeVisible();
  const icon = await page.locator('.held-cursor').boundingBox();
  expect(Math.abs(icon.x - (box.x - 48))).toBeLessThan(16);
}

export async function selectFork(page) {
  await toolCase(page).click();
  await forkButton(page).click();
  await carryOutside(page);
}

export async function assembleLens(page, reverse = false) {
  const monocle = page.locator('.case-item').filter({ hasText: /Monocle/i });
  const prism = page.locator('.case-item').filter({ hasText: /prism/i });
  await (reverse ? monocle : prism).click();
  await (reverse ? prism : monocle).click();
  await expect(page.locator('.case-success')).toContainText('My monocle has always been versatile');
  await expect(page.locator('.case-item')).toHaveCount(5); // Lodestone, watering can, winding key and beetle stay in the case.
  const lens = page.locator('.case-item').filter({ hasText: /Resonance lens/i });
  await expect(lens.locator('img')).toBeVisible();
  await expect(page.locator('.case-card.is-new')).toContainText('Resonance lens');
  await lens.click();
  await carryOutside(page);
}

export async function startSearch(page) {
  await expect(page.locator('.leave-area')).toHaveCount(0);
  await page.locator('.scene-search').click();
  await expect(page.locator('.finds')).toBeVisible();
  await expect(page.locator('.scene-door')).toHaveCount(0);
  await expectRoomInsideViewport(page);
}

export async function clickScene(page, x, y, touch = false) {
  // After a conversation the camera moves back for a moment. A point measured meanwhile would miss.
  const scene = page.locator('.glimmer-scene');
  await expect(page.locator('.scene-dialogue')).toHaveCount(0);
  await expect.poll(() => scene.evaluate((element) => {
    const { transform } = getComputedStyle(element);
    return transform === 'none' || new DOMMatrixReadOnly(transform).isIdentity;
  })).toBe(true);
  const box = await scene.boundingBox();
  const point = [box.x + box.width * x, box.y + box.height * y];
  if (touch) await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
}

export async function clickSpot(page, [x0, y0, x1, y1], touch = false) {
  await clickScene(page, (x0 + x1 + 1) / 2 / core.scene.width, (y0 + y1 + 1) / 2 / core.scene.height, touch);
}

/** Use the actual mask rather than assuming an item's painted pixels fill its box. */
export async function clickItem(page, id, touch = false, finishReward = true) {
  // The preview's rooms: the selected items of the pack and the targets the preview painted itself.
  const [roomId, item] = Object.entries(fixture.rooms).flatMap(([room, { items, laterSearches = [], handoverItem }]) =>
    [...items, ...laterSearches.flatMap(search => search.items), ...(handoverItem ? [handoverItem] : [])].map(entry => [room, entry]))
    .find(([, entry]) => entry.id === id) ?? [];
  const room = [cabinet, core, garden, deck, workshop].find(r => r.id === roomId || r.items.some(entry => entry.id === id));
  const { bbox } = item ?? room.items.find((entry) => entry.id === id);
  const [x, y] = await page.evaluate(async ({ path, bbox }) => {
    const image = new Image();
    image.src = path;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const [x0, y0, x1, y1] = bbox.map((value) => Math.floor(value / 2));
    const { data } = context.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    const painted = Array.from({ length: data.length / 4 }, (_, index) => index).filter(index => data[index * 4] === 255);
    // The middle one, as a player would: the outer edges of neighbouring masks can overlap.
    const pixel = painted[painted.length >> 1];
    if (pixel === undefined) throw new Error(`No painted pixel in ${path}`);
    const px = x0 + pixel % (x1 - x0 + 1);
    const py = y0 + Math.floor(pixel / (x1 - x0 + 1));
    return [(px + 0.5) / canvas.width, (py + 0.5) / canvas.height];
  }, { path: item ? maskSource(room.id, item) : `/missions/${MISSION}/rooms/${room.id}/items/${id}/mask.png`, bbox });
  await clickScene(page, x, y, touch);
  if (finishReward) await finishSearchRewards(page, touch);
}

/** Start a new run and go to the lower corridor, without playing the arrival. */
export async function start(page, label) {
  if (await page.locator('.switches').isVisible()) await page.locator('.switches button').first().click();
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click();
  await skipArrival(page, label === 'Neu starten' ? 'de' : 'en');
  await expect(page.locator('.door')).toHaveCount(2);
  await expect(toolCase(page)).toHaveCSS('height', '104px');
  const { width, height } = await page.locator('.briefing').boundingBox();
  // Beside the picture on wide windows, below it on taller ones (side-bar.spec.js).
  if (height <= width) {
    expect(height).toBe(124);
    await expect(toolCase(page)).toHaveCSS('width', '96px');
  }
  await expect(page.locator('.passage')).toBeVisible();
  await expect(page.locator('.passage')).toHaveCSS('background-image', /corridor\/lower.*webp/);
  for (const sign of await page.locator('.door span').all()) {
    expect(await sign.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  }
}

/** Enter a room and hear the story beats that start there. */
export async function enter(page, label, ...beats) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  await expect(page.locator('.door')).toHaveCount(0);
  for (const beat of beats) await finishStory(page, beat);
  // While someone speaks the camera is close and the picture larger than the window.
  if (!await page.locator('.scene-dialogue').count()) await expectRoomInsideViewport(page);
}

export const cabinetFinds = cabinet.items.map(({ id }) => id)
  .filter(id => fixture.rooms.cabinet.items.some(item => item.id === id));

/** What rattles out of the back compartments once the console is tuned. */
export const [resonance] = fixture.rooms.cabinet.laterSearches;

/** Finish the first Cabinet visit before the Core: Register lends the lodestone, and nobody mentions the fork. */
export async function borrowLodestone(page, label = 'Cabinet of Curiosities') {
  await enter(page, label, 'cabinet.first-visit');
  await openList(page);
  for (const id of cabinetFinds) await clickItem(page, id);
  await finishStory(page, 'cabinet.catalogue-complete-early');
  await expect(page.locator('.case-count')).toHaveText('1');
}

/** Uncover the console in the Core and learn that it needs the fork. The player stays in the room. */
export async function learnAboutFork(page, label = 'The Core', lang = 'en') {
  await enter(page, label, 'core.first-visit');
  await startSearch(page);
  for (const id of coreTargets) await clickItem(page, id);
  await finishStory(page, 'core.console-cleared');
  await clickSpot(page, consoleBox);
  await expect(page.locator('.glimmer-subs')).toContainText(spoken(story.needFork, lang));
}

/** Ask Register for the fork that was filed before anyone knew what it is for. */
export async function askForFork(page, input = 'click') {
  await page.locator('.talk-place')[input]();
  await page.locator('.choices button').filter({ hasText: /tuning fork|Stimmgabel/i })[input]();
  const found = page.locator('.scene-dialogue[data-line="stillgrund.cabinet.register-fork-found"] .speech-bubble');
  await expect(found).toBeVisible();
  // A tap close to the chosen reply right after it counts as a double tap and leaves the answer alone.
  await page.waitForTimeout(600);
  await endLine(found, input);
  await finishStory(page, 'cabinet.lend-fork', input);
}

/** Take an item out of the case and return to the scene. */
export async function takeItem(page, id, lang = 'en', input = 'click') {
  await toolCase(page)[input]();
  await page.locator('.case-item').filter({ hasText: fixture.texts[lang].items[id] })[input]();
  await page.getByRole('button', { name: fixture.ui[lang].toScene, exact: true })[input]();
}

/** Repair the lift from the lower corridor with the borrowed lodestone. */
export async function repairLift(page, { lang = 'en', input = 'click', unlock = 'lift.unlock-lift' } = {}) {
  await page.locator('.lift')[input]();
  await finishStory(page, 'lift.first-inspection', input);
  await takeItem(page, 'lodestone', lang, input);
  await page.locator('[data-spot=lift-grille]')[input]();
  await finishStory(page, 'lift.retrieve-key', input);
  await takeItem(page, 'lift-service-key', lang, input);
  await page.locator('[data-spot=lift-panel]')[input]();
  await finishStory(page, unlock, input);
}

/** Tidy the garden, water the bloom and receive it from Ranke. Starts in the upper corridor and stays in the garden. */
export async function borrowBloom(page, lang = 'en', touch = false) {
  const input = touch ? 'tap' : 'click';
  await enter(page, fixture.texts[lang].rooms.arboretum);
  await finishStory(page, 'arboretum.first-visit', input);
  await clickItem(page, fixture.garden.needs, touch);
  await finishStory(page, 'arboretum.can-found', input);
  for (const { id } of fixture.rooms.arboretum.items) if (id !== fixture.garden.needs) await clickItem(page, id, touch);
  await finishStory(page, 'arboretum.search-complete', input);
  await takeItem(page, fixture.garden.needs, lang, input);
  await page.locator('.plant')[input]();
  await finishStory(page, 'arboretum.water-plant', input);
}

/** Put the ship's papers and things away, so that the dark corner accepts a light. */
export async function tidyDeck(page, touch = false) {
  for (const { id } of fixture.rooms['observation-deck'].items) await clickItem(page, id, touch);
  await finishStory(page, 'observation-deck.tidied', touch ? 'tap' : 'click');
}

/** Open Register's list from the bar. */
export async function openList(page) {
  // The longest word of the label keeps a margin inside the button.
  expect(await page.locator('.memory-replay').evaluate((button) => {
    const range = document.createRange();
    range.selectNodeContents(button);
    const text = range.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    return Math.min(text.left - box.left, box.right - text.right);
  })).toBeGreaterThan(5);
  await page.locator('.memory-replay').click();
  await expect(page.locator('.finds')).toBeVisible();
}

export async function leave(page) {
  await page.locator('.leave-area, .scene-door').click();
  if (await page.locator('.scene-door').count()) await page.locator('.scene-door').click();
  await expect(page.locator('.door')).toHaveCount(2);
}

export async function expectCenteredGuide(page) {
  await expect(page.locator('.pip-companion')).toBeVisible();
  await expect.poll(() => page.locator('.guide [role=status]').evaluate(el => {
    const rect = el.getBoundingClientRect();
    const panel = el.closest('.instrument-panel').getBoundingClientRect();
    return Math.abs(rect.left + rect.width / 2 - (panel.left + panel.width / 2));
  })).toBeLessThan(1);
}

export async function expectRoomInsideViewport(page) {
  await expect.poll(() => page.evaluate(() => {
    const controlsAndScene = document.querySelectorAll('.glimmer-bar button, .glimmer-scene');
    const exit = document.querySelector('.leave-area')?.getBoundingClientRect();
    const bar = document.querySelector('.glimmer-bar').getBoundingClientRect();
    const scene = document.querySelector('.glimmer-scene').getBoundingClientRect();
    if (bar.height > bar.width) {
      if (bar.left !== 0 || bar.width < 220 || bar.width > 300 || bar.right > scene.left + 1) return false;
    } else {
      if (bar.height !== 124 || bar.top < scene.bottom - 1) return false;
      if (exit && (exit.height < bar.height * .8 || innerWidth - exit.right > 18)) return false;
    }
    return [...controlsAndScene].every((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return left >= -1 && right <= innerWidth + 1 && top >= -1 && bottom <= innerHeight + 1;
    });
  })).toBe(true);
}
