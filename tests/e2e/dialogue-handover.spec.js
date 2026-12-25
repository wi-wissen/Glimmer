import { expect, test } from './previewTest.js';
import { endLine } from './arrivalRoute.js';
import { fixture } from './playthroughRoute.js';

test.use({ baseURL: 'http://localhost:4401' });

const conversation = page => page.locator('.scene-dialogue');
const bubble = page => conversation(page).locator('.speech-bubble');
const talk = page => page.locator('.talk-place');
const handover = page => page.locator('.handover-flight');
const caseCount = page => page.locator('.case-count');

test.describe('landscape touch with motion', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

  test('Ranke waits for a new tap and shields the scene beneath it', async ({ page }) => {
    await page.goto('/?encounter=ranke-handover&lang=de');
    await talk(page).tap();
    const choose = page.getByRole('button', { name: /Laternenblüte ausleihen/ });
    await choose.tap();
    await expect(conversation(page)).toHaveAttribute('data-line', fixture.dialogue.handovers['arboretum.bloom-loan'].afterLineId);
    // A tap close to the chosen reply right after it counts as a double tap and leaves the answer alone.
    await page.waitForTimeout(600);
    await endLine(bubble(page), 'tap');
    await expect(handover(page)).toHaveAttribute('data-phase', 'waiting');
    const scene = page.locator('.glimmer-scene');
    await scene.evaluate(element => {
      element.addEventListener('click', () => { element.dataset.clicked = 'true'; }, { once: true });
    });
    const overlay = await handover(page).boundingBox();
    await page.touchscreen.tap(overlay.x + overlay.width * .25, overlay.y + overlay.height * .5);
    await expect(handover(page)).toHaveAttribute('data-phase', 'landing');
    await expect(handover(page)).toHaveCount(0);
    await expect(scene).not.toHaveAttribute('data-clicked', 'true');
    await expect(caseCount(page)).toHaveText('2');
  });
});
