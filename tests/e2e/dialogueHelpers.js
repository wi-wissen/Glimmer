import { expect } from '@playwright/test';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { guests, places, residents } from '../../tools/playtest-p1/figures/stage.js';
import dialogues from '../../tools/playtest-p1/dialogues.json' with { type: 'json' };

/** Shared by the scene-dialogue specs. */
export { dialogues };
const { cast } = loadFixture().fixture.mission;

export const { unnoticed, host, open } = dialogues.door.nodes;
export const overlay = (page) => page.locator('.scene-dialogue');
export const replies = (page) => page.locator('.scene-dialogue .choices button');
export const speech = (page) => page.locator('.scene-dialogue .glimmer-subs');
export const bubble = (page) => page.locator('.scene-dialogue .speech-bubble');
/** The whole card: name and words. */
export const card = (page) => page.locator('.scene-dialogue .speech-card');
/** Whoever speaks is in the picture: the figure of the scene, or the guest beside the card. */
export const speakingFigure = (page) => page.locator('.speaking[data-figure]:not(.guest-leave-active)');
/** Everyone beside the card, also those who listen. */
export const guestsOf = (page) => page.locator('.scene-dialogue .guest');
/** The card shows this speaker with the colour of the cast, and exactly one figure speaks. */
export async function expectSpeaker(page, id) {
  await expect(card(page)).toHaveAttribute('data-speaker', id);
  const colour = await card(page).evaluate(el => el.style.getPropertyValue('--speaker'));
  expect(colour).toBe(cast[id].look.color);
  await expect(card(page).locator('.speaker-symbol')).toBeHidden();
  await expect(card(page).getByRole('button')).toHaveCount(0);
  await expect(speakingFigure(page)).toHaveCount(1);
  await expect(speakingFigure(page)).toBeVisible();
  const own = Object.values(residents).map(scene => scene[id]);
  expect([guests[id], ...own].filter(Boolean)).toContain(await speakingFigure(page).getAttribute('data-figure'));
}
export const doorway = (page) => page.locator('.speaking-door');
export const talk = (page) => page.locator('.talk, .talk-target');
export const barControls = (page) => page.locator('.switches button, .pip-companion, .tool-case, .location-control');
/** Everything in the bar that must wait while a conversation is open. */
export const heldControls = (page) => page.locator('.pip-companion, .tool-case, .location-control');
export const rects = (locator) => locator.evaluateAll(nodes => nodes.map(el => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return [x, y, width, height].map(Math.round);
}));
export const previewStorage = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('glimmer:preview:'))));

/**
 * Lines advance on their own reading or speaking time. Tests that walk long paths run the page
 * clock forward instead of waiting; nothing but time and the player's reply moves a conversation.
 */
export async function untilReplies(page) {
  // Replies stay once offered, so the clock can move in big steps without waiting on each one.
  await advanceUntil(page, async () => expect(await replies(page).count()).toBeGreaterThan(0), 500);
  // Past the short guard that keeps a skipping click from landing on a reply that just appeared.
  await page.clock.runFor(400);
}
export async function advanceUntil(page, check, stepMs = 200) {
  await expect(async () => {
    await page.clock.runFor(stepMs);
    await check();
  }).toPass({ timeout: 30000, intervals: [0] });
}

/** Open an example and stop its clock once the scene is ready; from then on only the test moves time. */
export async function goto(page, url) {
  await page.goto(url);
  await freeze(page);
}
export async function reload(page) {
  await page.reload();
  await freeze(page);
}
/**
 * Vue ignores a DOM event that is not newer than its listener, so with a stopped clock time moves on a
 * little before clicking something that has just appeared.
 */
export const tick = (page) => page.clock.runFor(20);
export async function freeze(page) {
  await expect(talk(page).or(overlay(page)).first()).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50));
}

/** The open replies of a node, in order, then the farewell as the last entry. */
export async function expectReplies(page, labels, lang, farewell) {
  await expect(replies(page)).toHaveText([...labels, farewell].map((label, index) => new RegExp(`^${index + 1}\\s*${escape(label)}$`)));
  await expect(replies(page).last()).toHaveClass(/farewell/);
}
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const labels = (node, lang, used = []) => node.choices.filter((_, index) => !used.includes(index)).map(choice => choice.label[lang]);

/** The card directly above the replies, both low over the scene with space above the bar; nothing overlaps. */
export async function expectLayout(page) {
  // A resize settles over a frame or two; check the layout once it has.
  await expect(async () => checkLayout(page)).toPass({ timeout: 5000 });
}

export async function checkLayout(page) {
  const scene = await page.locator('.scene-dialogue').boundingBox();
  const top = await bubble(page).boundingBox();
  const panel = await page.locator('.reply-panel').boundingBox();
  const bar = await page.locator('.instrument-panel').boundingBox();
  expect(top.y + top.height).toBeLessThan(panel.y);
  expect(top.y + top.height).toBeGreaterThan(panel.y - 24);
  expect(top.y).toBeGreaterThanOrEqual(scene.y);
  expect(await bubble(page).evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  if (bar.height > bar.width) expect(bar.x + bar.width).toBeLessThanOrEqual(scene.x + 1);
  expect(panel.y + panel.height).toBeLessThanOrEqual((bar.height > bar.width ? scene.y + scene.height : bar.y) - 8);
  expect(panel.y + panel.height).toBeGreaterThan(scene.y + scene.height * .85);
  expect(Math.abs(panel.x + panel.width / 2 - (scene.x + scene.width / 2))).toBeLessThan(2);
  await checkFigure(page, scene, top);
  for (const guest of await guestsOf(page).all()) await checkFigure(page, scene, top, guest);
  for (const reply of await replies(page).all()) {
    await expect(reply).toBeInViewport({ ratio: 1, timeout: 500 });
    expect((await reply.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
}

/** A guest stands uncut beside the card, clear of it and of its pointer. The face of a figure in the scene stays visible above it. */
export async function checkFigure(page, scene, card, speaking = speakingFigure(page)) {
  const figure = await speaking.boundingBox();
  const id = await speaking.getAttribute('data-figure');
  if (Object.values(guests).includes(id)) {
    expect(figure.x).toBeGreaterThanOrEqual(scene.x);
    expect(figure.x + figure.width).toBeLessThanOrEqual(scene.x + scene.width + 1);
    expect(figure.y).toBeGreaterThanOrEqual(scene.y);
    expect(figure.y + figure.height).toBeLessThanOrEqual(scene.y + scene.height + 1);
    // At the left of the card, or at its right when the left is taken.
    expect(Math.max(card.x - figure.x - figure.width, figure.x - card.x - card.width)).toBeGreaterThan(8);
    expect(figure.height).toBeGreaterThan(70);
    return;
  }
  const { box: [left, top, width, height], focus: [x, y] } = places[id];
  const face = [figure.x + figure.width * (x - left) / width, figure.y + figure.height * (y - top) / height];
  expect(face[0]).toBeGreaterThan(scene.x);
  expect(face[0]).toBeLessThan(scene.x + scene.width);
  expect(face[1]).toBeGreaterThan(scene.y);
  expect(face[1]).toBeLessThan(card.y);
}

/** While a conversation is open the tool case, navigation and Pip's hint are greyed and inert. */
export async function expectHeld(page, held) {
  for (const control of await heldControls(page).all()) {
    await expect(control).toHaveJSProperty('isConnected', true);
    expect(await control.evaluate(el => Boolean(el.closest('[inert]')))).toBe(held);
    // Effective opacity: the greying may sit on a wrapper of the control.
    const opacity = await control.evaluate((el) => {
      let value = 1;
      for (let node = el; node instanceof Element; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
      return value;
    });
    if (held) expect(opacity).toBeLessThan(.5);
    else expect(opacity).toBeGreaterThan(.6);
  }
  for (const control of await page.locator('.switches button').all()) {
    expect(await control.evaluate(el => Boolean(el.closest('[inert]')))).toBe(false);
  }
}
