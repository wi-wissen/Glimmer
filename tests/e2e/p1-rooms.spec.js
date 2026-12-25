import { expect, test } from './previewTest.js';
import closing from '../../tools/playtest-p1/closing/closing.json' with { type: 'json' };
import { endLine, finishStory, readDrafts, windBeetle } from './arrivalRoute.js';
import { fixture } from './playthroughRoute.js';
import { answer, askPip, assembleLens, clickItem, clickSpot, enter, garden, leave, patch, spoken, start, story, takeItem, tidyDeck, toolCase } from './p1Helpers.js';

test.use({ baseURL: 'http://localhost:4401', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('tuning resumes after travel and reload, including success before Continue', async ({ page }) => {
  await page.goto('/');
  await page.locator('summary').click();
  await page.locator('[data-checkpoint=partial]').click();
  await page.locator('dialog[open] .btn-primary').click();
  const open = () => page.locator('.scene-inspect').click();
  const sliders = page.locator('.tuning-console input');
  await open();
  await expect(sliders.first()).toHaveValue('800');
  await page.locator('.tuning-reset').click();
  await expect(sliders.first()).toHaveValue('200');
  await sliders.first().press('ArrowRight');
  await page.keyboard.press('Escape');
  await leave(page);
  await enter(page, 'The Core');
  await open();
  await expect(sliders.first()).toHaveValue('201');
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await open();
  await expect(sliders.first()).toHaveValue('201');
  await expect(page.locator('.case-count')).toHaveText('1');
  await expect(page.locator('.installed-part img')).toBeVisible();
  for (const [index, value] of ['800', '700', '550'].entries()) await sliders.nth(index).fill(value);
  await expect(page.locator('.console-status')).toHaveText('Tuned');
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  const [first, second] = ['stillgrund.core.ship-tuned', 'stillgrund.core.small-voice-tuned'];
  const line = id => page.locator(`.scene-dialogue[data-line="${id}"] .speech-bubble`);
  await endLine(line(first));
  await expect(line(second)).toBeVisible();
  // A conversation goes on with the line that was interrupted, and is over once it was heard.
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await endLine(line(second));
  await endLine(line('stillgrund.core.pip-echo'));
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  await expect(page.locator('.scene-dialogue')).toHaveCount(0);
  await expect(page.locator('.glimmer-subs')).toHaveCount(0);
  await open();
  await expect(sliders.first()).toBeDisabled();
  await expect(page.locator('.console-status')).toHaveText('Tuned');
  await expect(page.locator('.tuning-assist')).toHaveCount(0);
});

const openStepIn = async (page, step) => {
  await page.locator('summary').click();
  await page.locator(`[data-checkpoint=${step}]`).click();
  await page.locator('dialog[open] .btn-primary').click();
};
const openStep = async (page, step) => {
  await page.goto('/');
  await openStepIn(page, step);
};
const resume = async (page) => {
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
};
const says = (page, id) => expect(page.locator('.glimmer-subs')).toContainText(spoken(id));

test('garden and deck are tidied first, then the bloom lights the deck and everything in the light brings the prism', async ({ page }) => {
  test.setTimeout(60_000);
  await openStep(page, 'upper');
  await page.locator('.lift').click();
  await expect(page.locator('.door')).toContainText(['Cabinet', 'Core']);
  await page.locator('.lift').click();
  await enter(page, 'Observation Deck', 'observation-deck.first-visit');
  await expect(page.locator('.finds button')).toHaveCount(6);
  await expect(page.locator('.guide')).toContainText('0/9');
  // What lies in the dark cannot be taken, and the ship asks for patience.
  await clickItem(page, 'focusing-prism');
  await finishStory(page, 'observation-deck.inspect-untidy-corner');
  await clickItem(page, 'constellation-marble');
  await says(page, story.untidyDeck);
  await expect(page.locator('.guide')).toContainText('0/9');
  await leave(page);
  await page.setViewportSize({ width: 960, height: 720 });
  await enter(page, 'Arboretum', 'arboretum.first-visit');
  await expect(page.locator('.finds button')).toHaveCount(6);
  // The gnome is painted, but nobody looks for it.
  await expect(page.locator('.finds')).not.toContainText(/gnome/i);
  await clickSpot(page, garden.items.find(({ id }) => id === 'garden-gnome').bbox);
  await expect(page.locator('.guide')).toContainText('0/7');
  await expect(page.locator('.talk-place')).toHaveCount(0);
  await clickItem(page, 'watering-can');
  await finishStory(page, 'arboretum.can-found');
  // With the can in hand the bloom still waits until the garden is tidy.
  await takeItem(page, 'watering-can');
  await page.locator('.plant').click();
  await says(page, story.untidyGarden);
  await expect(page.locator('.case-count')).toHaveText('2');
  // The last find ends the search, and a click is no longer a wrong guess.
  for (const id of ['trowel', 'lost-sandal', 'fallen-pear', 'goat-bell', 'painted-snail', 'dragonfly']) await clickItem(page, id);
  await finishStory(page, 'arboretum.search-complete');
  await expect(page.locator('.finds')).toHaveCount(0);
  await expect(page.locator('.objective')).toHaveText('Water the lantern bloom.');
  await clickSpot(page, garden.items.find(({ id }) => id === 'birds-nest').bbox);
  await expect(page.locator('.glimmer-miss')).toHaveCount(0);
  await takeItem(page, 'lodestone');
  await page.locator('.plant').click();
  await says(page, story.dryPlant);
  await takeItem(page, 'watering-can');
  await page.locator('.plant').click();
  await finishStory(page, 'arboretum.water-plant');
  await expect(patch(page, 'lantern-bloom')).toHaveClass(/\bon\b/);
  await expect(page.locator('.case-count')).toHaveText('3');
  await expect(page.locator('.objective')).not.toContainText('Observation Deck');
  await leave(page);
  await enter(page, 'Arboretum', 'arboretum.return-after-loan');
  await expect(page.locator('.finds')).toHaveCount(0);
  await expect(patch(page, 'lantern-bloom')).toHaveClass(/\bon\b/);
  await leave(page);
  await enter(page, 'Observation Deck');
  await takeItem(page, 'lantern-bloom');
  await page.locator('.dark-area').click();
  await says(page, story.untidyDeck);
  await tidyDeck(page);
  await expect(page.locator('.finds')).toHaveCount(0);
  await takeItem(page, 'watering-can');
  await page.locator('.dark-area').click();
  await says(page, story.wrongCorner);
  const { shared, stages } = fixture.dialogue.pipTalk;
  const { problem, ask, tips } = stages.find(({ id }) => id === 'prism.light');
  expect(await askPip(page)).toContain(problem.seen);
  for (const [index, reply] of [ask.seen, shared.more, shared.solution].entries()) await answer(page, reply, tips[index]);
  await page.locator('.farewell').click();
  await takeItem(page, 'lantern-bloom');
  await expect(page.locator('.glimmer-target')).toHaveCount(0);
  await page.locator('.dark-area').click();
  await expect(page.locator('.deck-light.lit .lantern')).toHaveCSS('opacity', '1');
  await finishStory(page, 'observation-deck.place-bloom');
  await clickItem(page, 'reading-glasses');
  await expect(page.locator('.deck-light .gone.on')).toHaveCount(1);
  await resume(page);
  await expect(page.locator('.deck-light.lit .lantern')).toHaveAttribute('alt', 'Lantern bloom');
  await expect(page.locator('.deck-light .gone.on')).toHaveCount(1);
  await expect(page.locator('.guide')).toContainText('1/3');
  await expect(page.locator('.case-count')).toHaveText('2');
  await clickItem(page, 'focusing-prism');
  await expect(page.locator('.guide')).toContainText('2/3');
  await expect(page.locator('.case-count')).toHaveText('2');
  await clickItem(page, 'constellation-marble');
  await finishStory(page, 'observation-deck.find-prism');
  await expect(page.locator('.objective')).toContainText('workshop');
  await expect(page.locator('.case-count')).toHaveText('3');
});

// Wiring by hand is played by the playthrough; here Pip finishes a partly turned, reloaded circuit.
test('Flick, the lens and the circuit: wrong parts are harmless and progress survives a reload', async ({ page }) => {
  await openStep(page, 'workshop');
  await enter(page, 'Workshop and Fabricator', 'workshop.first-visit-with-list');
  await expect(page.locator('.lens-socket')).toHaveCount(0);
  await expect(page.locator('.finds button')).toHaveCount(6);
  await expect(page.locator('.guide')).toContainText('0/10');
  await expect(page.locator('.talk-place')).toHaveCount(0);
  await takeItem(page, 'monocle');
  await page.getByRole('button', { name: 'Flick: Show Monocle' }).click();
  await says(page, fixture.dialogue.refs.shown.flick.monocle[0]);
  await expect(page.locator('.case-count')).toHaveText('6');
  for (const { id } of fixture.rooms.workshop.items) await clickItem(page, id);
  await finishStory(page, 'workshop.bench-cleared');
  // Flick explains the empty mount like a first look at it would, so nobody hears it twice.
  await page.locator('.talk-place').click();
  await finishStory(page, 'workshop.inspect-empty-mount-with-prism');
  await page.locator('.lens-socket').click();
  await says(page, story.flickMountPrism);
  for (const item of ['focusing-prism', 'monocle', 'watering-can']) {
    await takeItem(page, item);
    await page.locator('.lens-socket').click();
    await says(page, fixture.dialogue.refs.mismatch[`${item}:lens-socket`] ?? story.wrongMount);
  }
  await expect(page.locator('.case-count')).toHaveText('6');
  await toolCase(page).click();
  await assembleLens(page, true); // Monocle first: the reverse of the recipe order.
  await page.locator('.lens-socket').click();
  await expect(page.locator('.case-count')).toHaveText('4');
  await finishStory(page, 'workshop.install-lens');
  await page.locator('.lens-socket').click();
  const tiles = page.locator('.circuit-board button');
  await expect(tiles).toHaveCount(15);
  await tiles.nth(2).click();
  await page.locator('.close-board').click();
  await leave(page);
  await resume(page);
  await enter(page, 'Workshop and Fabricator');
  await page.locator('.lens-socket').click();
  await expect(tiles.nth(2).locator('.glimmer-pipe')).toHaveClass(/on/);
  await page.locator('.wire-assist').click();
  await expect(page.locator('.circuit-panel')).toContainText('has power again');
  await expect(page.locator('.circuit-panel')).toHaveCount(0);
  await finishStory(page, 'workshop.sender-powered');
  // Nothing is sent by itself.
  await expect(page.locator('.objective')).toHaveText('Talk to the ship at the transmitter.');
  await expect(page.locator('.send-greeting')).toHaveCount(0);
});

test.describe('the ending with a finger while muted, in German', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });
  test('the player finds the drafts, may wait, sends once and says what the reply sounded like', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const ui = fixture.ui.de;
    const { beats, drafts } = fixture.lowerDeck;
    const back = async () => {
      await page.reload();
      await page.getByRole('button', { name: ui.resume }).tap();
    };
    const reply = number => page.locator('.choices button').nth(number - 1);
    const line = id => page.locator(`.scene-dialogue[data-line="stillgrund.${id}"] .speech-bubble`);
    /** A tap right after the one on the reply would count as a double tap. */
    const hear = async (id) => {
      await expect(line(id)).toBeVisible();
      await page.waitForTimeout(600);
      await endLine(line(id), 'tap');
    };
    const send = page.locator('.send-greeting');
    const desk = page.getByRole('button', { name: drafts.label.de });
    await page.goto('/');
    await page.locator('#playtest-language').selectOption('de');
    await openStepIn(page, 'send');
    await page.locator('.switches button').first().tap();
    await page.getByRole('checkbox').first().check();
    await page.keyboard.press('Escape');
    await page.locator('.talk-target').tap();
    await finishStory(page, beats.dodge, 'tap');
    await expect(page.locator('.objective')).toHaveText(ui.visitDeck);
    await expect(send).toHaveCount(0);
    // The player walks to the deck. Nobody confesses until the drafts have been read and the ship has been named.
    await page.locator('.leave-area').tap();
    await page.getByRole('button', { name: fixture.texts.de.rooms['observation-deck'], exact: true }).tap();
    await finishStory(page, beats.caught, 'tap');
    await expect(page.locator('.objective')).toHaveText(ui.drafts);
    await desk.tap();
    const papers = page.locator('.drafts');
    for (const { de } of [...drafts.sheets, drafts.note]) await expect(papers.getByText(de)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(line('deck.pip-who-did-it')).toBeVisible();
    await back();
    await readDrafts(page, 'tap');
    await reply(2).tap();
    await hear('deck.pip-goat-neat');
    await reply(1).tap();
    await hear('workshop.ship-missing-suspect');
    await expect(desk).toHaveCount(0);
    await finishStory(page, beats.confession, 'tap');

    await expect(page.locator('.choices button')).toHaveCount(3);
    await reply(2).tap();
    await hear('workshop.ship-wait');
    await expect(send).toHaveCount(0);
    await back();
    // The confession is not repeated.
    await page.locator('.talk-target').tap();
    await expect(page.locator('.speech-card')).toHaveCount(0);
    await reply(1).tap();
    await hear('workshop.ship-needs-beat');
    await expect(page.locator('.objective')).toHaveText(ui.wind);
    await expect(send).toHaveCount(0);
    await windBeetle(page, 'tap', 'de');
    await expect(send).toHaveText(ui.sendButton);
    await back();
    const shutters = page.locator('.deck-light.lit .shutters');
    await expect(shutters).not.toHaveClass(/open/);
    await send.tap();
    await finishStory(page, beats.send, 'tap');
    await expect(shutters).toHaveClass(/open/);
    // A reload in the middle of the ending goes on where it was.
    await back();
    await line('workshop.pip-sending').tap();
    // Song and reply are visible and named without sound. Then it is quiet, and nobody explains anything.
    const signal = page.locator('.signal-exchange');
    await expect(signal).toHaveAttribute('data-phase', 'song');
    await expect(signal).toHaveText(ui.shipSong);
    await expect(signal).toHaveAttribute('data-phase', 'reply', { timeout: 10_000 });
    await expect(signal).toHaveText(ui.reply);
    await expect(signal.locator('.ring')).toHaveCount(3);
    await expect(signal).toHaveAttribute('data-phase', 'quiet', { timeout: 6000 });
    await expect(signal).toHaveText('');
    // The replies come by themselves, again after a reload, and without a way around them.
    await expect(page.locator('.choices button')).toHaveCount(3);
    await back();
    await expect(page.locator('.choices button')).toHaveCount(3);
    await reply(3).tap();
    await hear('act1.ship-piano');
    await finishStory(page, beats.farewell, 'tap');
    await page.locator('.closing-screen').getByRole('button', { name: closing.ui.de.stay }).tap();
    await expect(page.locator('.objective')).toHaveText(ui.finished);
    await expect(shutters).toHaveClass(/open/);
    await expect(send).toHaveCount(0);
    const carried = await page.locator('.case-count').textContent();
    await page.locator('.memory-replay').tap();
    await page.locator('.closing-screen').getByRole('button', { name: closing.ui.de.toCredits }).tap();
    await page.locator('.closing-screen').getByRole('button', { name: closing.ui.de.replay }).tap();
    await finishStory(page, 'act1.ending.reply', 'tap');
    await expect(page.locator('.scene-dialogue')).toHaveCount(0);
    await expect(page.locator('.case-count')).toHaveText(carried);
    expect(errors).toEqual([]);
  });
});

test('the real workshop image gates dialogue and input even when the blur is ready', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route('**/rooms/workshop/scene.webp', async route => {
    await waiting;
    await route.continue();
  });
  await page.goto('/');
  await page.locator('summary').click();
  await page.locator('[data-checkpoint=workshop]').click();
  await page.locator('dialog[open] .btn-primary').click();
  await page.locator('.hatch').click();
  await expect(page.locator('.room-opening')).toContainText('opening the hatch');
  await expect(page.locator('.glimmer-scene')).not.toBeVisible();
  await expect(page.locator('.glimmer-subs, .debug-skip')).toHaveCount(0);
  release();
  await expect(page.locator('.glimmer-scene')).toBeVisible();
  await expect(page.locator('.glimmer-subs')).toContainText(spoken('stillgrund.workshop.flick-intro'));
  await expect(page.locator('.room-opening')).toHaveCount(0);
});

test('failed backgrounds fall back in resolution and allow a fresh attempt without losing the arrival', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route('**/rooms/core/scene.webp', route => route.abort());
  await page.route('**/rooms/cabinet/scene*.webp', route => route.abort());
  await page.goto('/');
  await start(page, 'Start fresh');
  await expect(page.locator('.location-control .lucide-rocket')).toBeVisible();
  await enter(page, 'The Core');
  await expect(page.locator('.glimmer-subs')).toContainText(spoken('stillgrund.core.ship-welcome'));
  await finishStory(page, 'core.first-visit');
  await expect(page.locator('.location-control')).toContainText('You are here');
  await expect(page.locator('.guide strong')).toHaveText('Current objective');
  await leave(page);
  await page.locator('.door').first().click();
  await expect(page.locator('.room-opening[role=alert]')).toBeVisible();
  await expect(page.locator('.glimmer-subs')).toHaveCount(0);
  // Without pictures the player can turn back, and is welcomed on the next visit.
  await leave(page);
  await page.locator('.door').first().click();
  await expect(page.locator('.room-opening[role=alert]')).toBeVisible();
  await page.unroute('**/rooms/cabinet/scene*.webp');
  await page.getByRole('button', { name: 'Try again' }).click();
  await finishStory(page, 'cabinet.first-visit');
  await expect(page.locator('.objective')).toHaveText('Talk to Register or open the inventory list.');
});
