import { expect, instantPlaces, test } from './previewTest.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { cell, scanner, vestibule } from '../../tools/playtest-p1/arrival.js';
import { endLine, findArrivalTools, finishArrivalLines, selectScannerCell } from './arrivalRoute.js';

const { fixture } = loadFixture();
const preview = 'http://localhost:4401';

test('a fresh German touch run keeps partial finds, the cell and visitor registration across reloads', async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: preview, viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true,
    reducedMotion: 'reduce', locale: 'de-DE',
  });
  await instantPlaces(context);
  const page = await context.newPage();
  const ui = fixture.ui.de;
  const start = () => page.getByRole('button', { name: ui.start, exact: true });
  const resume = async () => {
    await page.reload();
    await page.getByRole('button', { name: ui.resume, exact: true }).tap();
  };
  const saved = () => page.evaluate(() => JSON.parse(Object.entries(localStorage)
    .find(([key]) => key.startsWith('glimmer:preview:'))[1]).save);
  const scene = page.locator('.scene-dialogue');
  const pip = page.locator('.pip-companion');
  const hatch = page.locator('.inner-hatch');
  const targets = page.locator('.arrival-tool');
  const plainKeys = {
    ['glimmer:save:' + fixture.mission.id]: 'real save',
    'glimmer:lang': 'en',
    'glimmer:settings': '{"muted":true}',
  };
  try {
    await page.goto('/');
    await page.evaluate(keys => Object.entries(keys).forEach(([key, value]) => localStorage.setItem(key, value)), plainKeys);
    await page.locator('#playtest-language').selectOption('de');
    await start().tap();
    await page.locator('dialog[open]').getByRole('button', { name: ui.start, exact: true }).tap();
    await expect(hatch).toBeDisabled();
    await finishArrivalLines(page, 'intro', 'tap');
    for (const [width, height] of [[1280, 720], [1280, 800], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.locator('.inner-hatch, .list-tools li, .location-control').evaluateAll(elements => elements.every(element =>
        element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1))).toBe(true);
    }
    await page.screenshot({ path: '/tmp/glimmer-arrival-de.png' });
    await page.getByRole('button', { name: fixture.ui.de.helpTitle }).tap();
    // The first hint only circles the area; the exact outline comes with the third (side-bar.spec.js).
    await expect(page.locator('.glimmer-hint.l0')).toHaveCount(1);
    await expect(page.locator('.arrival-tool.hinted')).toHaveCount(0);
    // The pointer must not give away what can be collected.
    expect(await page.locator('.arrival-tool path').evaluateAll(paths => [...new Set(paths.map(path => getComputedStyle(path).cursor))])).toEqual(['default']);
    // Six orders wait at a time. Things that are not on Pip's list stay where they are: umbrella, boot, jar, ball.
    const orders = page.locator('.list-tools li');
    await expect(orders).toHaveCount(6);
    const { width, height } = await page.locator('.vestibule-view').boundingBox();
    for (const [x, y] of [[1505, 470], [1120, 690], [650, 170], [680, 690]]) {
      await page.locator('.vestibule-view').tap({ position: { x: x / 1671 * width, y: y / 941 * height } });
    }
    expect((await saved()).arrival.found).toEqual([]);
    await targets.first().tap();
    await expect(orders).toHaveCount(6);
    await expect(orders.first()).toHaveText(fixture.arrival.tools[6].name.de);
    expect((await saved()).inventory).toEqual([]);
    await resume();
    await expect(scene).toHaveCount(0);
    await expect(targets).toHaveCount(fixture.arrival.tools.length - 1);
    while (await targets.count()) await targets.first().tap();
    await finishArrivalLines(page, 'found', 'tap');
    expect((await saved()).inventory).toEqual([{ room: vestibule, id: cell }]);
    await resume();
    await expect(targets).toHaveCount(0);
    await expect(hatch).toBeDisabled();
    await selectScannerCell(page, 'de', 'tap');
    await pip.tap();
    await resume(); // The handover is saved even if the scanner confirmation is still on screen.
    await finishArrivalLines(page, 'registered', 'tap');
    await expect(pip.getByRole('img', { name: fixture.arrival.ui.de.ready })).toBeVisible();
    await expect(hatch).toBeEnabled();
    expect(await saved()).toMatchObject({ inventory: [], consumed: [{ room: vestibule, id: cell, by: scanner }] });
    await hatch.tap();
    await finishArrivalLines(page, 'welcome', 'tap');
    await expect(page.locator('.ship-objectives')).toContainText('Klang einstellen');
    await expect(page.locator('.ship-objectives')).toContainText('Sender reparieren');
    await page.locator('.ship-talk').tap();
    await expect(page.locator('.choices button')).toHaveCount(4);
    await page.screenshot({ path: '/tmp/glimmer-arrival-choices-de.png' });
    await page.locator('.choices button').nth(2).tap();
    await expect(scene).toHaveAttribute('data-line', 'stillgrund.opening.pip-cake');
    await endLine(scene.locator('.speech-bubble'), 'tap');
    await expect(page.locator('.choices button')).toHaveCount(3);
    await resume();
    await expect(scene).toHaveCount(0);
    await page.locator('.ship-talk').tap();
    await expect(page.locator('.choices button')).toHaveCount(3);
    await page.locator('.choices button').last().tap();
    await endLine(scene.locator('.speech-bubble'), 'tap');
    await expect(scene).toHaveCount(0);
    await page.locator('.vestibule-return').tap();
    await expect(hatch).toBeEnabled();
    await expect(targets).toHaveCount(0);
    await hatch.tap();
    await expect(scene).toHaveCount(0);
    await expect(page.locator('.door')).toHaveCount(2);
    expect(await page.evaluate(keys => Object.fromEntries(Object.keys(keys)
      .map(key => [key, localStorage.getItem(key)])), plainKeys)).toEqual(plainKeys);
    expect(await page.evaluate(async () => [
      Boolean(navigator.serviceWorker.controller), (await navigator.serviceWorker.getRegistrations()).length,
    ])).toEqual([false, 0]);
  } finally {
    await context.close();
  }
});

test('restart during the vestibule search restores a clean welcome and case', async ({ page }) => {
  await page.goto(preview);
  await page.locator('#playtest-language').selectOption('en');
  const start = () => page.getByRole('button', { name: fixture.ui.en.start, exact: true });
  await start().click();
  await page.locator('dialog[open]').getByRole('button', { name: fixture.ui.en.start, exact: true }).click();
  await finishArrivalLines(page, 'intro');
  await findArrivalTools(page);
  await finishArrivalLines(page, 'found');
  await page.locator('.switches button').first().click();
  await start().click();
  await page.locator('dialog[open]').getByRole('button', { name: fixture.ui.en.start, exact: true }).click();
  await finishArrivalLines(page, 'intro');
  await expect(page.locator('.arrival-tool')).toHaveCount(fixture.arrival.tools.length);
  await expect(page.locator('.inner-hatch')).toBeDisabled();
  await page.locator('.tool-case').click();
  await expect(page.locator('.case-empty')).toBeVisible();
});
