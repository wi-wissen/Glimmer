import { expect, test } from './previewTest.js';
import { dialogueUi } from '../../tools/playtest-p1/dialogues.js';
import { dialogues, overlay, replies, speech, bubble, expectSpeaker, doorway, talk, previewStorage, untilReplies, goto, reload, tick, freeze, expectReplies, labels, expectLayout, expectHeld } from './dialogueHelpers.js';

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const { unnoticed, host, open } = dialogues.door.nodes;
/** Recordings run in real time. Without them the words follow the page clock. */
const withoutVoices = page => page.route('**/audio/voice/**', route => route.abort());

test('held digits, key repeats and double clicks on replies take one action each', async ({ page }) => {
  await page.clock.install();
  await goto(page, '/?encounter=door&lang=en');
  await page.keyboard.press('2');
  await expect(overlay(page)).toHaveCount(0);
  await talk(page).click();
  // Digits do nothing until the replies are on offer.
  await page.keyboard.press('1');
  await expect(speech(page)).toHaveText(unnoticed.line.en);
  await untilReplies(page);
  await page.keyboard.press('9');
  await page.keyboard.press('Shift+2');
  await expect(replies(page)).toHaveCount(5);

  // A held key repeats while the answer plays and after the next replies appear: it chose once.
  await page.keyboard.down('2');
  await page.keyboard.down('2');
  await expect(speech(page)).toHaveText(unnoticed.choices[1].response.en);
  await untilReplies(page);
  await page.keyboard.down('2');
  await page.keyboard.up('2');
  await expectReplies(page, labels(unnoticed, 'en', [1]), 'en', dialogues.door.farewell.en);

  // A double click chooses one reply; its second click neither skips the answer nor clicks through.
  await replies(page).first().dblclick();
  await expect(speech(page)).toHaveText(unnoticed.choices[0].response.en);
  await expect(page.locator('.spoken-choice')).toContainText(unnoticed.choices[0].label.en);
  await untilReplies(page);
  await expect(speech(page)).toHaveText(host.line.en);
  await expectReplies(page, labels(host, 'en'), 'en', dialogues.door.farewell.en);
  // Enter on a focused reply also takes one action, even when held.
  await replies(page).nth(2).focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(speech(page)).toHaveText(host.choices[2].response.en);
  await untilReplies(page);
  await expectReplies(page, labels(host, 'en', [2]), 'en', dialogues.door.farewell.en);
  // A tablet can count a tap away from the reply as the second of a double tap. It still skips the answer.
  await replies(page).first().click();
  await expect(speech(page)).toHaveText(host.choices[0].response.en);
  const card = await bubble(page).boundingBox();
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(speech(page)).not.toHaveText(host.choices[0].response.en);
});

test('a click, tap or Enter ends one line at a time and never chooses a reply', async ({ page }) => {
  await page.clock.install();
  const core = dialogues.core.nodes;
  await goto(page, '/?encounter=core&lang=en');
  await page.evaluate(() => localStorage.clear());
  await reload(page);
  await tick(page);
  await page.locator('.talk-place').click();
  await expect(speech(page)).toHaveText('It is warming up. Like everything in here.');
  // While the recording runs the first click completes the line and the second leads to the next one, not the one after it.
  await tick(page);
  await bubble(page).click();
  await expect(page.locator('.scene-dialogue .glimmer-subs span:not(.on)')).toHaveCount(0);
  await expectSpeaker(page, 'ship');
  await bubble(page).click();
  await expectSpeaker(page, 'small-voice');
  await expect(replies(page)).toHaveCount(0);
  // Enter works like a click; Space does nothing.
  await page.keyboard.press(' ');
  await expectSpeaker(page, 'small-voice');
  await tick(page);
  await page.keyboard.press('Enter');
  await expectSpeaker(page, 'small-voice');
  await page.keyboard.press('Enter');
  await expectSpeaker(page, 'pip');
  await expect(replies(page)).toHaveCount(0);
  // Completing the last line before the replies shows them at once.
  await tick(page);
  await overlay(page).click({ position: { x: 20, y: 20 } });
  await expect(replies(page)).toHaveCount(3);
  await expect(page.locator('.spoken-choice')).toHaveCount(0);
  const target = await replies(page).first().boundingBox();
  // Clicks beside the replies do nothing more.
  await page.clock.runFor(400);
  await tick(page);
  await overlay(page).click({ position: { x: 20, y: 20 } });
  await expect(replies(page)).toHaveCount(3);

  // A double click right where the first reply will appear: it ends one line and chooses no reply.
  // Real time from here, so the second click is newer than the replies the first one revealed.
  await page.clock.resume();
  await page.getByRole('button', { name: dialogueUi.en.replay }).click();
  await expect(speech(page)).toHaveText('It is warming up. Like everything in here.');
  await page.mouse.dblclick(target.x + target.width / 2, target.y + target.height / 2);
  await expectSpeaker(page, 'small-voice');
  await page.mouse.dblclick(target.x + target.width / 2, target.y + target.height / 2);
  await expectSpeaker(page, 'pip');
  await expect(replies(page)).toHaveCount(0);
  await page.mouse.dblclick(target.x + target.width / 2, target.y + target.height / 2);
  await expect(replies(page)).toHaveCount(3);
  await expect(page.locator('.spoken-choice')).toHaveCount(0);
  await expectSpeaker(page, 'pip');
  // A held Enter skips the line and does not go on to choose the reply that then has focus.
  await page.getByRole('button', { name: dialogueUi.en.replay }).click();
  await expect(speech(page)).toHaveText('It is warming up. Like everything in here.');
  for (const speaker of ['small-voice', 'pip']) {
    await page.mouse.dblclick(target.x + target.width / 2, target.y + target.height / 2);
    await expectSpeaker(page, speaker);
  }
  await page.keyboard.down('Enter');
  await expect(replies(page)).toHaveCount(3);
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(replies(page)).toHaveCount(3);
  await expect(page.locator('.spoken-choice')).toHaveCount(0);

  // Lines after a reply skip the same way.
  await page.keyboard.press('1');
  await expect(speech(page)).toHaveText(core.hum.choices[0].response.en);
  await page.clock.runFor(400);
  await tick(page);
  await bubble(page).click();
  // One click ends the answer; the closing line is shown, with its replies once it is complete.
  await expect(speech(page)).toHaveText(core.end.line.en);
  await expectReplies(page, [], 'en', dialogues.core.farewell.en);
});

test.describe('while the words are still running', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the whole line is there from the start; the first click completes it, the second leads on', async ({ page }) => {
    await withoutVoices(page);
    await page.clock.install();
    await goto(page, '/?encounter=core&lang=en');
    await page.evaluate(() => localStorage.clear());
    await reload(page);
    await tick(page);
    await page.locator('.talk-place').click();
    const words = page.locator('.scene-dialogue .glimmer-subs span');
    const unlit = page.locator('.scene-dialogue .glimmer-subs span:not(.on)');
    await page.clock.runFor(400);
    await expect(speech(page)).toHaveText('It is warming up. Like everything in here.');
    await expect(unlit).not.toHaveCount(0);
    await expect(words.last()).toHaveCSS('opacity', '0.32');
    await bubble(page).click();
    await expect(unlit).toHaveCount(0);
    await expectSpeaker(page, 'ship');
    // The completed line stays for a while and leads on by itself.
    await page.clock.runFor(1000);
    await expectSpeaker(page, 'ship');
    await bubble(page).click();
    await expectSpeaker(page, 'small-voice');
    await page.keyboard.press('Enter');
    await expect(unlit).toHaveCount(0);
    await expectSpeaker(page, 'small-voice');
    await page.clock.runFor(8000);
    await expectSpeaker(page, 'pip');
  });
});

test.describe('landscape touch', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('the German menu launches touch encounters that keep their own progress apart from every save', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await page.locator('#playtest-language').selectOption('de');
    const storage = {
      'glimmer:save:small-misunderstanding': 'save sentinel',
      'glimmer:settings': 'settings sentinel',
      'glimmer:lang': 'en',
      'glimmer:preview:door-test-sentinel': 'preview sentinel',
    };
    await page.evaluate((entries) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    }, storage);
    const voices = [];
    page.on('request', (request) => { if (request.url().includes('/audio/voice/')) voices.push(request.url()); });

    await page.getByRole('link', { name: dialogues.door.title.de }).tap();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await freeze(page);
    await page.getByRole('button', { name: dialogueUi.de.talkTo('Schwelle') }).tap();
    await expect(speech(page)).toHaveText(unnoticed.line.de);
    // A tap on the line ends it: the replies come at once, and the tap chooses none of them.
    await expect(replies(page)).toHaveCount(0);
    await tick(page);
    await bubble(page).tap();
    await expect(replies(page)).toHaveCount(5);
    await expect(page.locator('.spoken-choice')).toHaveCount(0);
    await page.clock.runFor(400);
    await expectReplies(page, labels(unnoticed, 'de'), 'de', 'Ich komme später wieder vorbei.');
    for (const size of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }]) {
      await page.setViewportSize(size);
      await expect(page.locator('.view')).toBeInViewport({ ratio: 1 });
      await expectLayout(page);
    }
    // Taps on the tool case and the corridor do nothing while she talks.
    await expectHeld(page, true);
    await page.locator('.tool-case').tap({ force: true });
    // Her close-up leaves the other door outside the picture.
    await expect(page.locator('.door').first()).not.toBeInViewport();
    await page.locator('.view').tap({ position: { x: 40, y: 200 } });
    await expect(replies(page)).toHaveCount(5);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('.passage')).toBeVisible();

    await replies(page).nth(3).tap();
    await untilReplies(page);
    await expect(speech(page)).toHaveText(host.line.de);
    await replies(page).nth(1).tap();
    await expect(doorway(page)).toHaveClass(/is-open/);
    await untilReplies(page);
    await expect(speech(page)).toHaveText(open.line.de);
    await replies(page).last().tap();
    await expect(overlay(page)).toHaveCount(0);
    await expectHeld(page, false);

    // A reload continues the example from its own preview key, and she greets briefly.
    await reload(page);
    await expect(doorway(page)).toHaveClass(/is-open/);
    await expect(overlay(page)).toHaveCount(0);
    await talk(page).tap();
    await expect(speech(page)).toHaveText(dialogues.door.again.de);
    await untilReplies(page);
    await expectReplies(page, [], 'de', 'Ich komme später wieder vorbei.');
    await replies(page).last().tap();
    await expect(overlay(page)).toHaveCount(0);
    const saved = await previewStorage(page);
    const own = Object.keys(saved).filter(key => key.endsWith(':encounter:door'));
    expect(own).toHaveLength(1);
    expect(JSON.parse(saved[own[0]]).conversations.door).toEqual({ node: 'open', used: ['unnoticed:3', 'host:1'] });
    expect(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => !key.includes(':encounter:')))))
      .toEqual(storage);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
    // Every line in this example is new and unvoiced.
    expect(voices).toEqual([]);

    await page.getByRole('link', { name: dialogueUi.de.back }).tap();
    await expect(page.getByRole('button', { name: 'Neu starten' }).or(page.getByRole('button', { name: 'Start fresh' }))).toBeVisible();
  });
});
