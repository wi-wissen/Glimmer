import { expect, test } from '@playwright/test';
import { endLine, findArrivalTools, finishArrivalLines, finishStory, readDrafts, selectScannerCell, windBeetle } from './arrivalRoute.js';
import { enter, startSearch } from './p1Helpers.js';

// Owner requirement: the preview changes places calmly, out of a painted door and with a fade everywhere else.
test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1180, height: 820 } });

/** Note what each change of place animates: which layer of the picture, and for how long. */
async function open(page, checkpoint) {
  await page.addInitScript(() => {
    window.changes = [];
    if (!document.startViewTransition) return;
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      transition.ready.then(() => requestAnimationFrame(() => {
        window.changes.push(document.getAnimations()
          .filter((animation) => animation.effect.pseudoElement?.includes('(glimmer-place)'))
          .map((animation) => `${animation.effect.pseudoElement.match(/-(old|new)/)[1]} ${animation.effect.getTiming().duration}`));
      }));
      return transition;
    };
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('en');
  await page.locator('summary').click();
  if (checkpoint) await page.locator(`[data-checkpoint=${checkpoint}]`).click();
  else await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await page.locator('dialog[open] .btn-primary').click();
}

/** Click, wait for the change to be over and return what it animated. */
async function change(page, control) {
  const before = await page.evaluate(() => window.changes.length);
  await control.click();
  await expect.poll(() => page.evaluate(() => window.changes.length)).toBe(before + 1);
  await expect(page.locator('html')).not.toHaveClass(/glimmer-travel/);
  // Nothing is held over: a left-over frame would darken or hide the next change.
  expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.effect.pseudoElement).length)).toBe(0);
  return page.evaluate(() => window.changes.at(-1).sort());
}

const toCorridor = (page) => page.getByRole('button', { name: 'To corridor' });
const coreDoor = (page) => page.getByRole('button', { name: 'The Core', exact: true });

test('a room grows out of its door, the way back and the lift fade', async ({ page }) => {
  await open(page, 'memory');
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  expect(await change(page, toCorridor(page))).toEqual(['new 500']);
  expect(await change(page, coreDoor(page))).toEqual(['new 700', 'old 700']);
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  expect(await change(page, toCorridor(page))).toEqual(['new 500']);
  expect(await change(page, page.locator('button.lift'))).toEqual(['new 500']);
  await expect(page.locator('.closeup')).toBeVisible();
});

test('the hatch upstairs is a door too, and the lift leads down with a fade', async ({ page }) => {
  await open(page, 'upper');
  await expect(page.locator('.hall.upstairs')).toBeVisible();
  expect(await change(page, page.locator('button.hatch'))).toEqual(['new 700', 'old 700']);
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  await finishStory(page, 'workshop.first-visit');
  expect(await change(page, toCorridor(page))).toEqual(['new 500']);
  expect(await change(page, page.locator('button.lift'))).toEqual(['new 500']);
  await expect(page.locator('.hall:not(.upstairs)')).toBeVisible();
});

test('the airlock leads through its hatch, and putting a search aside is no change of place', async ({ page }) => {
  await open(page);
  await finishArrivalLines(page, 'intro');
  await findArrivalTools(page);
  await finishArrivalLines(page, 'found');
  await selectScannerCell(page);
  await page.locator('.pip-companion').click();
  await finishArrivalLines(page, 'registered');
  expect(await change(page, page.locator('.inner-hatch'))).toEqual(['new 700', 'old 700']);
  await finishArrivalLines(page, 'welcome');
  expect(await change(page, page.locator('.vestibule-return'))).toEqual(['new 500']);
  await change(page, page.locator('.inner-hatch'));

  await enter(page, 'The Core', 'core.first-visit');
  await startSearch(page);
  await expect(page.locator('html')).not.toHaveClass(/glimmer-travel/);
  const before = await page.evaluate(() => window.changes.length);
  await page.locator('.leave-area').click();
  await expect(page.locator('.scene-door')).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/glimmer-travel/);
  expect(await page.evaluate(() => window.changes.length)).toBe(before);
});

test('the ending changes places only when the player walks, and stays on the Observation Deck', async ({ page }) => {
  const line = (id) => page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`);
  await open(page, 'send');
  await page.locator('.talk-target').click();
  await finishStory(page, 'workshop.ship-dodges');
  expect(await change(page, toCorridor(page))).toEqual(['new 500']);
  expect(await change(page, page.getByRole('button', { name: 'Observation Deck', exact: true }))).toEqual(['new 700', 'old 700']);
  const before = await page.evaluate(() => window.changes.length);
  await finishStory(page, 'observation-deck.ship-caught');
  await readDrafts(page);
  await page.locator('.choices button').first().click();
  await endLine(line('stillgrund.workshop.ship-missing-suspect'));
  await finishStory(page, 'observation-deck.confession');
  await page.locator('.choices button').first().click();
  await endLine(line('stillgrund.workshop.ship-needs-beat'));
  await windBeetle(page);
  await page.locator('.send-greeting').click();
  for (const beat of ['observation-deck.send', 'act1.ending.reply']) await finishStory(page, beat);
  await page.locator('.choices button').first().click();
  await endLine(line('stillgrund.act1.ship-off-key'));
  await finishStory(page, 'act1.ending.farewell');
  await expect(page.locator('.deck-light')).toBeVisible();
  expect(await page.evaluate(() => window.changes.length)).toBe(before);
});

test('with reduced motion a door fades too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'memory');
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  await change(page, toCorridor(page));
  expect(await change(page, coreDoor(page))).toEqual(['new 500']);
});
