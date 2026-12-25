import { expect, test } from './previewTest.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { places } from '../../tools/playtest-p1/figures/stage.js';
import { endLine, finishArrivalLines, findArrivalTools, selectScannerCell } from './arrivalRoute.js';
import {
  advanceUntil, bubble, card, checkFigure, expectLayout, expectSpeaker, goto, overlay, replies, speakingFigure, talk, tick, untilReplies,
} from './dialogueHelpers.js';
import { enter, leave, start } from './p1Helpers.js';

/** Figures, guests and camera of the preview's conversations. */
test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

// 16:9, 16:10 and 4:3.
const sizes = [[1280, 720], [1280, 800], [1024, 768]];
const { fixture } = loadFixture();

/** Register has no example of its own: its scenes belong to the story. */
async function openCabinet(page) {
  await page.goto('/');
  await page.getByRole('combobox').selectOption('de');
  await start(page, 'Neu starten');
  await enter(page, 'Kuriositätenkabinett', 'cabinet.first-visit');
}

/** How much larger than its frame a picture is shown. */
const zoomOf = locator => locator.evaluate((el) => {
  const { transform } = getComputedStyle(el);
  return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
});
const until = (page, speaker) => advanceUntil(page, () => expect(card(page)).toHaveAttribute('data-speaker', speaker, { timeout: 100 }));
async function expectFigure(page) {
  await expect(async () => checkFigure(page, await overlay(page).boundingBox(), await bubble(page).boundingBox())).toPass({ timeout: 5000 });
}

for (const [width, height] of sizes) {
  test(`the Core comes close for the ship, turns violet for the small voice and widens for Pip (${width}x${height})`, async ({ page }, testInfo) => {
    await page.clock.install();
    const scene = page.locator('.glimmer-scene');
    const tint = page.locator('.voice-tint');
    await page.setViewportSize({ width, height });
    await goto(page, '/?encounter=core&lang=de');
    await tick(page);
    const before = await scene.boundingBox();
    await expect(page.locator('[data-figure=crystal]')).toHaveCount(0);
    await talk(page).click();

    await expectSpeaker(page, 'ship');
    await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'crystal');
    expect(await zoomOf(scene)).toBeCloseTo(places.crystal.zoom, 2);
    await expect(tint).toHaveCSS('opacity', '0');
    await expectFigure(page);
    await page.screenshot({ path: testInfo.outputPath(`ship-${width}x${height}.png`) });

    await until(page, 'small-voice');
    await expectSpeaker(page, 'small-voice');
    expect(await zoomOf(scene)).toBeCloseTo(places.crystal.zoom, 2);
    await expect(tint).toHaveCSS('opacity', '0.82');
    await page.screenshot({ path: testInfo.outputPath(`small-voice-${width}x${height}.png`) });

    await until(page, 'pip');
    await untilReplies(page);
    await expectSpeaker(page, 'pip');
    await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'pip');
    const wide = await zoomOf(scene);
    expect(wide).toBeGreaterThan(1);
    expect(wide).toBeLessThan(places.crystal.zoom - .1);
    await expect(tint).toHaveCSS('opacity', '0');
    await expectLayout(page);
    await page.screenshot({ path: testInfo.outputPath(`pip-${width}x${height}.png`) });

    await replies(page).last().click();
    await expect(overlay(page)).toHaveCount(0);
    expect(await zoomOf(scene)).toBe(1);
    expect(await scene.boundingBox()).toEqual(before);
    await expect(page.locator('[data-figure]')).toHaveCount(0);
  });
}

test('the ship and Pip share the observation deck, without moving the camera', async ({ page }) => {
  await page.clock.install();
  await goto(page, '/?encounter=deck-ship&lang=de');
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.location-control')).toBeEnabled();
    await tick(page);
    await talk(page).click();
    await untilReplies(page);
    await expectSpeaker(page, 'ship');
    await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'horn');
    expect(await zoomOf(page.locator('.glimmer-scene'))).toBe(1);
    await expectLayout(page);
    // The horn grows out of the lower edge of the picture.
    const [horn, view] = [await speakingFigure(page).boundingBox(), await overlay(page).boundingBox()];
    expect(Math.abs(horn.y + horn.height - view.y - view.height)).toBeLessThan(1);
    await replies(page).last().click();
    await expect(overlay(page)).toHaveCount(0);
  }
});

/** Lets the room say a line, as it does when the player enters or tries something. */
const remark = (page, id) => page.evaluate((lineId) => {
  document.querySelector('.instrument-panel').__vueParentComponent.parent.proxy.view.say(lineId);
}, id);
const lineOf = speaker => Object.values(fixture.dialogue.lines).find(line => line.speaker === speaker).id;

for (const [encounter, expected] of Object.entries({
  core: { ship: 'crystal', 'small-voice': 'crystal', pip: 'pip' },
  cabinet: { register: 'register', pip: 'pip', ship: 'horn' },
  'ranke-handover': { ranke: 'ranke', pip: 'pip' },
})) {
  test(`remarks in a room show who speaks, too, while the camera stays still (${encounter})`, async ({ page }, testInfo) => {
    const line = page.locator('.room-line .speech-card');
    const pointer = () => line.locator('.speech-bubble').evaluate((el) => {
      const { display, left } = getComputedStyle(el, '::before');
      return display === 'none' ? null : parseFloat(left);
    });
    const speaking = page.locator('.speaking[data-figure]:not(.guest-leave-active)');
    if (encounter === 'cabinet') await openCabinet(page);
    else await page.goto(`/?encounter=${encounter}&lang=de`);
    await expect(page.locator('.glimmer-scene')).toBeVisible();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const [speaker, figure] of Object.entries(expected)) {
        await remark(page, lineOf(speaker));
        await expect(line).toHaveAttribute('data-speaker', speaker);
        await expect(speaking).toHaveAttribute('data-figure', figure);
        // The ship's heart rests while someone else has the word.
        if (encounter === 'core') await expect(page.locator('[data-figure=crystal]')).toHaveCSS('opacity', figure === 'crystal' ? '1' : '0');
        await expect(async () => {
          const view = await page.locator('.remark').boundingBox();
          await checkFigure(page, view, await line.boundingBox(), speaking);
        }).toPass({ timeout: 5000 });
        // The card points left to a guest and up to a figure of the room.
        const guest = ['pip', 'horn'].includes(figure);
        expect(await pointer() < 0, `${encounter}: ${speaker}`).toBe(guest);
        await expect(page.locator('.voice-tint')).toHaveCSS('opacity', speaker === 'small-voice' ? '0.82' : '0');
        expect(await zoomOf(page.locator('.glimmer-scene'))).toBe(1);
        if (width === 1280 && height === 720) await page.screenshot({ path: testInfo.outputPath(`${encounter}-${speaker}.png`) });
      }
    }
    // The figure leaves with its words, and never catches a click.
    expect(await page.locator('.remark').evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
    await page.evaluate(() => document.querySelector('.instrument-panel').__vueParentComponent.parent.proxy.view.closeBubble());
    await expect(line).toHaveCount(0);
    await expect(speaking).toHaveCount(0);
  });
}

test('the ship greets from its horn in the corridor while Pip joins beside the card', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start fresh' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Start fresh' }).click();
  await expectSpeaker(page, 'pip');
  await finishArrivalLines(page, 'intro');
  await findArrivalTools(page);
  await finishArrivalLines(page, 'found');
  await selectScannerCell(page);
  await page.locator('.pip-companion').click();
  await finishArrivalLines(page, 'registered');
  await page.locator('.inner-hatch').click();

  const passage = page.locator('.passage');
  await expectSpeaker(page, 'ship');
  await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'ship');
  expect(await zoomOf(passage)).toBeCloseTo(places.ship.zoom, 2);
  await expectFigure(page);
  // Labels of controls would grow with the picture.
  await expect(page.locator('.lift.out-of-service span')).toHaveCSS('opacity', '0');
  await page.screenshot({ path: testInfo.outputPath('ship.png') });
  await endLine(bubble(page));
  await expect(page.locator(`[data-line="${fixture.arrival.sequences.welcome[1]}"]`)).toBeVisible();
  expect(await zoomOf(passage)).toBeCloseTo(places.ship.zoom, 2);
  await endLine(bubble(page));
  await expectSpeaker(page, 'pip');
  expect(await zoomOf(passage)).toBeGreaterThan(1);
  expect(await zoomOf(passage)).toBeLessThan(places.ship.zoom - .5);
  await endLine(bubble(page));
  await expect(overlay(page)).toHaveCount(0);
  expect(await zoomOf(passage)).toBe(1);
  await expect(page.locator('.lift.out-of-service span')).toHaveCSS('opacity', '1');
});

test('story scenes keep the camera with the figure of the room, and the lift has none', async ({ page }) => {
  const scene = page.locator('.glimmer-scene');
  await page.goto('/');
  await start(page, 'Start fresh');
  await page.getByRole('button', { name: 'Cabinet of Curiosities', exact: true }).click();
  // The ship speaks first and joins beside the card, so the camera widens; then Register alone is close.
  await expectSpeaker(page, 'ship');
  await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'horn');
  const wide = await zoomOf(scene);
  expect(wide).toBeLessThan(places.register.zoom - .1);
  await endLine(bubble(page));
  await expectSpeaker(page, 'register');
  expect(await zoomOf(scene)).toBeCloseTo(places.register.zoom, 2);
  while (await bubble(page).count()) await endLine(bubble(page));
  expect(await zoomOf(scene)).toBe(1);
  await leave(page);
  await page.locator('.lift').click();
  await expectSpeaker(page, 'ship');
  await expect(speakingFigure(page)).toHaveAttribute('data-figure', 'horn');
});

const moving = page => page.evaluate(() => document.getAnimations()
  .filter(({ effect }) => effect.target?.closest?.('[data-figure], .guest, .voice-tint')).length);

test('figures stand still when the system asks for less motion', async ({ page }) => {
  await page.goto('/?encounter=core&lang=en');
  await talk(page).click();
  await expectSpeaker(page, 'ship');
  expect(await moving(page)).toBe(0);
  await expect(page.locator('.glimmer-scene')).toHaveCSS('transition-duration', '0s');
});

/** Where the talk button sits in the picture (as fractions of it) in every frame until the camera is at rest. */
const buttonDuringGlide = page => page.evaluate(async () => {
  const scene = document.querySelector('.glimmer-scene');
  const frames = [];
  const zoom = () => new DOMMatrixReadOnly(getComputedStyle(scene).transform).a;
  do {
    const [picture, button] = [scene, document.querySelector('.talk-place')].map(el => el.getBoundingClientRect());
    frames.push({
      zoom: zoom(), width: button.width,
      x: (button.x + button.width / 2 - picture.x) / picture.width, y: (button.y + button.height / 2 - picture.y) / picture.height,
    });
    await new Promise(requestAnimationFrame);
  } while (frames.at(-1).zoom !== 1);
  return frames;
});

test.describe('touch with motion', () => {
  test.use({ hasTouch: true, viewport: { width: 1180, height: 820 }, reducedMotion: 'no-preference' });
  test('the figure moves and the camera glides there and back', async ({ page }) => {
    await page.goto('/?encounter=ranke-handover&lang=de');
    await talk(page).waitFor();
    const [place] = await buttonDuringGlide(page);
    await talk(page).tap();
    await expectSpeaker(page, 'ranke');
    expect(await moving(page)).toBeGreaterThan(0);
    const scene = page.locator('.glimmer-scene');
    await expect.poll(() => zoomOf(scene)).toBeCloseTo(places.ranke.zoom, 2);
    await expectFigure(page);
    await expect(replies(page)).toHaveCount(2, { timeout: 15000 });
    await replies(page).last().tap();
    // The button is back while the camera still draws back, and it is already at its place in the picture.
    await talk(page).waitFor();
    const glide = await buttonDuringGlide(page);
    expect(glide[0].zoom).toBeGreaterThan(1.05);
    expect(glide.at(-1).zoom).toBe(1);
    for (const { zoom, x, y, width } of glide) {
      expect(Math.abs(x - place.x)).toBeLessThan(.002);
      expect(Math.abs(y - place.y)).toBeLessThan(.002);
      expect(width / zoom).toBeCloseTo(place.width, 0);
    }
    await expect(overlay(page)).toHaveCount(0);
  });
});
