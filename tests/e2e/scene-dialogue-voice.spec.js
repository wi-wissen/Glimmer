import { expect, test } from './previewTest.js';
import { revealTimes } from '../../src/engine/subtitles.js';
import { dialogues, replies, speech, card, goto, reload, tick } from './dialogueHelpers.js';

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test.describe('with the word reveal', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('replies appear the moment a line has fully revealed, never earlier and without extra wait', async ({ page }) => {
    await page.clock.install();
    const pip = dialogues['deck-pip'];
    await goto(page, '/?encounter=deck-pip&lang=en');
    await page.evaluate(() => localStorage.clear());
    await reload(page);
    const unlit = () => page.locator('.scene-dialogue .glimmer-subs span:not(.on)').count();
    /** The reveal of an unrecorded line ends with its last word. */
    const revealMs = (text) => revealTimes(text.split(/\s+/).filter(Boolean)).at(-1).start;
    const expectHandover = async (text) => {
      await expect(speech(page)).toHaveText(text);
      await page.clock.runFor(revealMs(text) - 40);
      await expect(replies(page)).toHaveCount(0);
      expect(await unlit()).toBeGreaterThan(0);
      await page.clock.runFor(60);
      await expect(replies(page).first()).toBeVisible();
      expect(await unlit()).toBe(0);
      await page.clock.runFor(400);
    };
    await tick(page);
    await page.locator('.talk-companion').click();
    await expectHandover(pip.nodes.telescope.line.en);
    // An answer that loops back to the question hands over the same way.
    await page.keyboard.press('1');
    await expectHandover(pip.nodes.telescope.choices[0].response.en);
    await replies(page).last().click();
    // So does the short greeting.
    await tick(page);
    await page.locator('.talk-companion').click();
    await expectHandover(pip.again.en);
  });

  test('the box with the chosen reply stays and only grows when the next replies appear', async ({ page }) => {
    await page.goto('/?encounter=door&lang=de');
    await page.locator('.talk').click();
    const panel = page.locator('.reply-panel');
    await card(page).click(); // Skip to the replies.
    await expect(replies(page)).toHaveCount(5);
    await panel.evaluate((el) => { el.dataset.same = 'yes'; });
    // This reply leads through an answer and the next question before there are replies again.
    await replies(page).first().click();
    await expect(page.locator('.spoken-choice')).toBeVisible();
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.__heights = [];
      const measure = () => {
        window.__heights.push(document.querySelector('.reply-panel')?.offsetHeight ?? 0);
        requestAnimationFrame(measure);
      };
      measure();
    });
    await card(page).click();
    await expect(speech(page)).toHaveText(dialogues.door.nodes.host.line.de);
    await expect(page.locator('.spoken-choice')).toBeVisible();
    await card(page).click();
    await expect(replies(page).first()).toBeVisible();
    await page.waitForTimeout(400);
    await expect(panel).toHaveAttribute('data-same', 'yes');
    const heights = await page.evaluate(() => window.__heights);
    expect(heights.at(-1)).toBeGreaterThan(heights[0] * 2);
    // Never smaller than before, and not in one jump.
    for (const [i, height] of heights.entries()) if (i) expect(height).toBeGreaterThanOrEqual(heights[i - 1]);
    expect(new Set(heights).size).toBeGreaterThan(3);
  });

});
