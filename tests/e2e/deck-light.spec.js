import { finishStory } from './arrivalRoute.js';
import { borrowBloom, clickScene, deck, enter, leave, tidyDeck, toolCase } from './p1Helpers.js';
import { expect, test } from './previewTest.js';
import { fixture } from './playthroughRoute.js';

/** The deck is dark until the lantern bloom stands on its table (tools/playtest-p1/DeckLight.vue). */
test.use({ baseURL: 'http://localhost:4401' });

const { transfer, texts, dialogue } = fixture;
const { width, height } = deck.scene;
const bloom = lang => texts[lang].items[transfer.needs];
const dark = page => page.locator('.dark-area');
const torch = page => page.locator('.deck-light .torch').first();
const lantern = page => page.locator('.deck-light .lantern');
const glint = page => page.locator('.deck-light .glint');
const shot = (page, info, name) => page.screenshot({ path: info.outputPath(`${name}.png`) });

/** Point of the original picture on the screen. */
async function at(page, x, y) {
  const box = await page.locator('.glimmer-scene').boundingBox();
  return [box.x + box.width * x / width, box.y + box.height * y / height];
}

async function begin(page, lang) {
  await page.goto('/');
  await page.locator('#playtest-language').selectOption(lang);
  await page.locator('summary').click();
  await page.locator('[data-checkpoint=upper]').click();
  await page.locator('dialog[open] .btn-primary').click();
}

/** The watering can brings the bloom to light, and Ranke lends it. */
async function fetchBloom(page, lang, touch = false) {
  await begin(page, lang);
  await borrowBloom(page, lang, touch);
  await leave(page);
  await enter(page, texts[lang].rooms['observation-deck'], 'observation-deck.first-visit');
  await tidyDeck(page, touch);
  await expect(dark(page)).toBeVisible();
}

test('the keyboard finds the dark, shows the table and puts the bloom there', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fetchBloom(page, 'en');
  await expect(glint(page)).toHaveCSS('animation-name', 'none');
  await toolCase(page).click();
  await page.locator('.case-item').filter({ hasText: bloom('en') }).click();
  await page.locator('.case-header button').press('Enter');
  await expect(page.locator('.case-dialog[open]')).toHaveCount(0);
  for (let i = 0; i < 12 && !await dark(page).evaluate(element => element === document.activeElement); i++) await page.keyboard.press('Tab');
  await expect(dark(page)).toBeFocused();
  await expect(dark(page)).toHaveAccessibleName(/\w/);
  await expect(torch(page)).toBeVisible();
  await shot(page, info, 'keyboard');
  await page.keyboard.press('Enter');
  await expect(lantern(page)).toHaveAttribute('alt', bloom('en'));
  await expect(lantern(page)).toHaveCSS('transition-duration', '0s');
});

test.describe('landscape tablet', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

  test('a finger carries the light through the dark and a tap puts it down', async ({ page }, info) => {
    test.slow();
    await fetchBloom(page, 'de', true);
    await toolCase(page).tap();
    await page.locator('.case-item').filter({ hasText: bloom('de') }).tap();
    if (await page.locator('.case-dialog[open]').count()) await page.locator('.case-header button').tap();
    await expect(torch(page)).toHaveCount(0);

    const touch = await page.context().newCDPSession(page);
    const send = async (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
    const [from, to] = [await at(page, 1950, 700), await at(page, 2350, 850)];
    await send('touchStart', ...from);
    await expect(torch(page)).toBeVisible();
    const glow = () => torch(page).evaluate(element => element.style.backgroundImage);
    const first = await glow();
    for (let step = 1; step <= 5; step++) await send('touchMove', ...from.map((value, i) => value + (to[i] - value) * step / 5));
    await expect.poll(glow).not.toBe(first);
    // The finger rests to look. Chrome swallows a tap right after a quick flick.
    await page.waitForTimeout(300);
    await send('touchEnd');
    // Looking around keeps the bloom in hand and its light in place.
    await expect(torch(page)).toBeVisible();
    await expect(lantern(page)).toHaveAttribute('alt', '');
    await shot(page, info, 'finger');

    await clickScene(page, 1950 / width, 1000 / height, true);
    await expect(lantern(page)).toHaveAttribute('alt', bloom('de'));
    await expect(dark(page)).toHaveCount(0);
    await finishStory(page, 'observation-deck.place-bloom', 'tap');
    await expect(lantern(page)).toHaveCSS('opacity', '1');
    await shot(page, info, 'finger-lit');
  });
});
