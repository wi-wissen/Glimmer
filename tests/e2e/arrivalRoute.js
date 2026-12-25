import { expect } from '@playwright/test';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { cell, replayArrival } from '../../tools/playtest-p1/arrival.js';
import { checkpoint, snapshot } from '../../tools/playtest-p1/runs.js';

const { fixture } = loadFixture();

/** A click anywhere sends the item into the case, once it waits in the middle. */
async function confirmHandover(flight, input) {
  await expect(flight).toHaveAttribute('data-phase', 'waiting');
  await flight[input]();
}

/** Go on from the line in this card like a player: while its words still run, the first click only completes it. */
export async function endLine(bubble, input = 'click') {
  await expect(bubble).toBeVisible();
  const id = await bubble.page().locator('.scene-dialogue').getAttribute('data-line');
  const card = bubble.page().locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`);
  const unlit = card.locator('.glimmer-subs span:not(.on)');
  if (await unlit.count()) {
    await card[input]();
    await expect(unlit).toHaveCount(0);
  }
  if (await card.count()) await card[input]();
}

export async function finishArrivalLines(page, stage, input = 'click') {
  for (const id of fixture.arrival.sequences[stage]) {
    const bubble = page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`);
    await endLine(bubble, input);
    await expect(bubble).toHaveCount(0);
    if (id === fixture.arrival.sequences.found[0]) await confirmHandover(page.locator('.handover-flight'), input);
  }
}

/** The scene about a fixture that yields an item, and that item: the service key comes out of the grille. */
const yielded = Object.fromEntries(fixture.lowerDeck.lift.fixtures.filter(({ grants }) => grants).map(({ id, grants }) => [
  Object.keys(fixture.lowerDeck.events).find(event => fixture.lowerDeck.events[event].after?.used?.[1] === id), grants]));

/** Hear a story beat of the lower deck to its end, including the items it hands over. A `replay` hands over nothing. */
export async function finishStory(page, event, input = 'click', replay = false) {
  const { lines, grants = [], interludes = {}, closing } = fixture.lowerDeck.events[event];
  for (const id of lines) {
    if (interludes[id] === 'ticking') {
      const beetle = page.locator('.beetle-ticks');
      await expect(beetle).toHaveText(/./);
      await expect(beetle).toHaveCount(0);
    }
    const card = page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`);
    await endLine(card, input);
    await expect(card).toHaveCount(0);
    if (replay) continue;
    const given = grants.filter(({ afterLineId }) => afterLineId === id);
    for (const [index, { itemId }] of given.entries()) {
      // A tap right after the one for the item before counts as a double tap and is ignored.
      if (index) await page.waitForTimeout(600);
      await confirmHandover(page.locator(`.handover-flight[data-kind="dialogue"][data-item="${itemId}"]`), input);
    }
    if (given.length) await expect(page.locator('.handover-flight')).toHaveCount(0);
  }
  if (yielded[event]) {
    const flight = page.locator(`.handover-flight[data-item="${yielded[event]}"]`);
    await confirmHandover(flight, input);
    await expect(flight).toHaveCount(0);
  }
  if (closing !== 'signal') return;
  const signal = page.locator('.signal-exchange');
  await expect(signal).toBeVisible();
  // A click skips song and reply, but not one that still belongs to the line before.
  await page.waitForTimeout(800);
  await signal[input]();
  await expect(signal).toHaveCount(0);
}

/** Read the drafts on the desk and put them down again. */
export async function readDrafts(page, input = 'click') {
  await page.locator('.desk-drafts')[input]();
  await page.locator('.drafts button')[input]();
  await expect(page.locator('.drafts')).toHaveCount(0);
}

export async function findArrivalTools(page, input = 'click') {
  for (const tool of fixture.arrival.tools) await page.locator(`[data-tool="${tool.id}"]`)[input]();
}

export async function selectScannerCell(page, lang = 'en', input = 'click') {
  await page.locator('.tool-case')[input]();
  await page.locator('.case-item').filter({ hasText: fixture.texts[lang].items[cell] })[input]();
  await page.getByRole('button', { name: fixture.ui[lang].toScene, exact: true })[input]();
}

export async function reachLowerCorridor(page, lang = 'en', input = 'click') {
  await finishArrivalLines(page, 'intro', input);
  await findArrivalTools(page, input);
  await finishArrivalLines(page, 'found', input);
  await selectScannerCell(page, lang, input);
  await page.locator('.pip-companion')[input]();
  await finishArrivalLines(page, 'registered', input);
  await page.locator('.inner-hatch')[input]();
  await finishArrivalLines(page, 'welcome', input);
}

/**
 * Go on after the arrival without playing it: the engine plays it here and its save replaces the run that was
 * just started. Without storage there is nothing to replace, and the page plays it as usual.
 */
export async function skipArrival(page, lang = 'en', input = 'click') {
  const run = await page.evaluate(() => {
    try { return Object.entries(localStorage).find(([key]) => /^glimmer:preview:(?!.*:encounter:)/.test(key)); }
    catch { return null; }
  });
  if (!run) return reachLowerCorridor(page, lang, input);
  const store = checkpoint(fixture, 'arrival');
  replayArrival(store, { phase: 'settled', found: fixture.arrival.tools.map(({ id }) => id) });
  store.state.settings = JSON.parse(run[1]).settings;
  const save = snapshot(store, JSON.parse(run[1]).revision, lang);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [run[0], save]);
  await page.reload();
  await page.getByRole('button', { name: fixture.ui[lang].resume, exact: true })[input]();
}

/** Wind up the beetle with the key in the case and let it tick to the end. */
export async function windBeetle(page, input = 'click', lang = 'en') {
  await page.locator('.tool-case')[input]();
  for (const id of fixture.winding) await page.locator('.case-dialog[open] .case-item').filter({ hasText: fixture.texts[lang].items[id] })[input]();
  await expect(page.locator('.case-dialog[open]')).toHaveCount(0);
  await finishStory(page, fixture.lowerDeck.beats.wind, input);
}
