import { expect, test } from './previewTest.js';
import { endLine } from './arrivalRoute.js';
import { borrowLodestone, enter, leave, spoken as said, start, takeItem, toolCase } from './p1Helpers.js';
import { fixture } from './playthroughRoute.js';

const { refs } = fixture.dialogue;
const caseItem = (page, name) => page.locator('.case-item').filter({ hasText: name });

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('figures answer to an item they are shown, and the player keeps it', async ({ page }) => {
  await page.goto('/');
  await start(page, 'Start fresh');
  await borrowLodestone(page);
  await expect(page.locator('.show-target')).toHaveCount(0);

  await takeItem(page, 'lodestone');
  await expect(page.locator('.talk-place')).toHaveCount(0);
  await page.getByRole('button', { name: 'Register: Show Lodestone' }).click();
  await expect(page.locator('.glimmer-subs')).toContainText(said(refs.shown.register.lodestone[0]));
  await expect(page.locator('.show-target, .held-cursor')).toHaveCount(0);
  await expect(page.locator('.talk-place')).toBeVisible();
  await expect(page.locator('.case-count')).toHaveText('1');

  await leave(page);
  await takeItem(page, 'lodestone');
  await expect(page.locator('.ship-talk')).toHaveText('Show Lodestone');
  await page.locator('.ship-talk').click();
  await expect(page.locator('.scene-dialogue')).toContainText(said(refs.shown.ship.lodestone[0]));
  await endLine(page.locator('.scene-dialogue .speech-bubble'));
  await expect(page.locator('.ship-talk')).toHaveText('Talk to the ship');
  await expect(page.locator('.case-count')).toHaveText('1');

  await enter(page, 'The Core', 'core.first-visit');
  await takeItem(page, 'lodestone');
  await page.getByRole('button', { name: 'The ship: Show Lodestone' }).click();
  await expect(page.locator('.glimmer-subs')).toContainText(said(refs.shown.ship.lodestone[0]));
  await expect(page.locator('.case-count')).toHaveText('1');
});

test('a failed combination gets its own remark with its recording, then a different one each time', async ({ page }) => {
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/audio/voice/')) window.lastVoice = this;
      return play.call(this);
    };
  });
  const lastVoice = () => page.evaluate(() => window.lastVoice && { file: window.lastVoice.src.split('/').at(-1), paused: window.lastVoice.paused });
  await page.goto('/?encounter=ranke-handover&lang=de');
  await page.locator('.talk-target').click();
  await endLine(page.locator('.scene-dialogue .speech-bubble'));
  await page.locator('.choices button').first().click();
  await endLine(page.locator('.scene-dialogue .speech-bubble'));
  await page.locator('.handover-flight[data-phase=waiting]').click();
  await expect(page.locator('.case-count')).toHaveText('2');

  await toolCase(page).click();
  const { pairs, retry } = refs.case;
  for (const id of [pairs['lodestone:lantern-bloom'], ...retry, retry[0]]) {
    await caseItem(page, 'Magnetstein').click();
    await caseItem(page, 'Laternenblüte').click();
    await expect(page.locator('.case-pip')).toContainText(said(id, 'de'));
    await expect.poll(lastVoice).toEqual({ file: `${id}.mp3`, paused: false });
    // The words light up as they are spoken, so the end of the line is still greyed out.
    await expect(page.locator('.case-pip .spoken-words span').last()).not.toHaveClass('on');
    await expect(page.locator('.case-item')).toHaveCount(2);
  }
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await lastVoice()).paused).toBe(true);

  // Ranke, by touch or mouse the same button. Letting go of the item removes it.
  await takeItem(page, 'lantern-bloom', 'de');
  await page.getByRole('button', { name: 'Ranke: Laternenblüte zeigen' }).click();
  await expect(page.locator('.glimmer-subs')).toContainText(said(refs.shown.ranke['lantern-bloom'][0], 'de'));
  await expect(page.locator('.show-target')).toHaveCount(0);
});
