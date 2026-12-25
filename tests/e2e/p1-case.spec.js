import { expect, test } from './previewTest.js';
import { endLine } from './arrivalRoute.js';
import { fixture, searchReward } from './playthroughRoute.js';
import { learnAboutFork, cabinetFinds, openList, toolCase, clickItem, start, enter, leave } from './p1Helpers.js';

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const flight = page => page.locator('.handover-flight');
const savedItems = page => page.evaluate(() => {
  const key = Object.keys(localStorage).find(key => key.startsWith('glimmer:preview:'));
  return JSON.parse(localStorage.getItem(key)).save.inventory.map(({ id }) => id);
});
/** Hear the lines of a story beat until the given one has been said. */
async function hearUntil(page, lines, last) {
  for (const id of lines.slice(0, lines.indexOf(last) + 1)) {
    await endLine(page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`));
  }
}

test('Register’s loans wait in the scene and fly into the actual case only after separate confirmations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await start(page, 'Start fresh');
  await learnAboutFork(page);
  await leave(page);
  await enter(page, 'Cabinet of Curiosities', 'cabinet.first-visit');
  await openList(page);
  for (const id of cabinetFinds) await clickItem(page, id);
  await expect(page.locator('.scene-dialogue')).toBeVisible();
  expect(await savedItems(page)).toEqual([]);

  const { lines, grants } = fixture.lowerDeck.events['cabinet.catalogue-complete'];
  let rest = lines;
  for (const [index, { itemId, afterLineId }] of grants.entries()) {
    await hearUntil(page, rest, afterLineId);
    rest = rest.slice(rest.indexOf(afterLineId) + 1);
    await expect(flight(page)).toHaveAttribute('data-item', itemId);
    await expect(flight(page)).toHaveAttribute('data-phase', 'waiting');
    await expect(flight(page).locator('.handover-caption strong')).toHaveText(fixture.texts.en.items[itemId]);
    await expect(flight(page).locator('.handover-caption span')).toHaveText('From Register');
    await expect(page.locator('.case-count')).toHaveText(String(index));
    // The loan is saved with the line, not with its presentation.
    expect(await savedItems(page)).toEqual(grants.slice(0, index + 1).map(grant => grant.itemId));
    if (index === 0) {
      await page.locator('.switches button').first().click();
      await expect(page.locator('dialog[open]')).toBeVisible();
      await page.keyboard.press('Escape');
      await page.setViewportSize({ width: 1024, height: 768 });
      await expect(flight(page)).toHaveAttribute('data-phase', 'waiting');
    }
    // No button to look at: the one for keyboard and screen reader takes no room.
    const hidden = flight(page).locator('.handover-continue');
    expect((await hidden.boundingBox()).width).toBeLessThanOrEqual(1);
    if (index) {
      // The bar stands on the left again. A click on the case itself counts as well.
      await page.setViewportSize({ width: 1366, height: 768 });
      await expect(page.locator('.instrument-panel.side.receiving .case-action')).toHaveCSS('opacity', '1');
      const { x, y } = await toolCase(page).boundingBox();
      await page.mouse.click(x + 40, y + 40);
    } else await hidden.press('Space');
    await expect(flight(page)).toHaveAttribute('data-phase', 'landing');
    const distance = await flight(page).locator('.handover-item').evaluate(element => {
      const animation = element.getAnimations().at(-1);
      animation.pause();
      animation.currentTime = animation.effect.getTiming().duration - .01;
      const item = element.getBoundingClientRect();
      const caseOpening = document.querySelector('.case-cavity').getBoundingClientRect();
      animation.play();
      return Math.hypot(
        item.x + item.width / 2 - caseOpening.x - caseOpening.width / 2,
        item.y + item.height / 2 - caseOpening.y - caseOpening.height / 2,
      );
    });
    expect(distance).toBeLessThan(2);
    await expect(flight(page)).toHaveCount(0);
    await expect(page.locator('.case-count')).toHaveText(String(index + 1));
  }
  await expect(page.locator('.scene-dialogue')).toHaveCount(0);
  await leave(page);
  await toolCase(page).click();
  await page.locator('.case-item').filter({ hasText: 'Lodestone' }).press('Enter');
  await expect(toolCase(page)).toHaveClass(/has-selection/);
  await page.getByRole('button', { name: /Put back · Lodestone/ }).click();
  await expect(toolCase(page)).not.toHaveClass(/has-selection/);
  await expect(page.locator('.case-count')).toHaveText('2');
});

test('a find from the search waits for its confirmation, and a reload puts it into the case', async ({ page }) => {
  await page.goto('/');
  await page.locator('summary').click();
  await page.locator('[data-checkpoint=upper]').click();
  await page.locator('dialog[open] .btn-primary').click();
  await enter(page, 'Arboretum', 'arboretum.first-visit');
  const reward = searchReward(page);
  await clickItem(page, 'trowel');
  await expect(reward).toHaveCount(0);
  await clickItem(page, fixture.garden.needs, false, false);
  await expect(reward).toHaveAttribute('data-phase', 'waiting');
  await expect(reward.locator('.handover-caption span')).toHaveText('For the tool case');
  await expect(page.locator('.case-count')).toHaveText('1');
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(reward).toHaveCount(0);
  await expect(page.locator('.case-count')).toHaveText('2');
});

test('case and bar stay compact and centered at any size', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 850 });
  await page.goto('/');
  await start(page, 'Start fresh');
  await enter(page, 'Cabinet of Curiosities', 'cabinet.first-visit');
  await openList(page);
  await clickItem(page, 'quill');
  // Repeated visits and resizes: the case keeps its size and balance, the bar stays low.
  for (const [width, height] of [[960, 850], [1280, 720], [1024, 768]]) {
    await leave(page);
    await page.setViewportSize({ width, height });
    await enter(page, 'Cabinet of Curiosities');
    const bar = page.locator('.glimmer-bar');
    const box = await bar.boundingBox();
    if (box.height > box.width) expect(box.width).toBeLessThanOrEqual(300);
    else expect(box.height).toBeLessThanOrEqual(124);
    for (const control of await bar.locator('.guide, .finds, .leave-area, .tool-case').all()) {
      expect(await control.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    }
    if (box.height <= box.width) await expect(toolCase(page)).toHaveCSS('width', '96px');
    await expect(toolCase(page)).toHaveCSS('height', '104px');
    const gaps = await toolCase(page).evaluate((button) => {
      const bounds = button.getBoundingClientRect();
      const top = button.querySelector('.case-handle').getBoundingClientRect().top - bounds.top;
      const bottom = bounds.bottom - button.querySelector('.case-caption').getBoundingClientRect().bottom;
      return { top, bottom, height: bounds.height };
    });
    expect(Math.abs(gaps.top - gaps.bottom)).toBeLessThan(10);
    expect(gaps.top).toBeLessThan(gaps.height * .25);
  }
});
