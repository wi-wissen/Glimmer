import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { generate, isSolved, rotateTile } from '../../src/engine/minigames/conduits.js';
import { PARAMS } from '../../src/engine/minigames/tuning.js';
import { cell, corridor, scanner, vestibule } from '../../tools/playtest-p1/arrival.js';
import { endLine, finishArrivalLines, finishStory, readDrafts } from './arrivalRoute.js';

export const { fixture } = loadFixture();
const { goal, echo, garden, transfer, circuit, recipe, winding, rooms } = fixture;
const { beats, events } = fixture.lowerDeck;
/** The last words of the mission. */
export const lastLine = events[beats.farewell].lines.at(-1);
const [resonance] = rooms[echo.room].laterSearches;
const [light] = rooms[transfer.room].laterSearches;
const [grille, panel] = fixture.lowerDeck.lift.fixtures;
const prerequisite = {
  [goal.room]: 'Reach the lower corridor.',
  [echo.room]: 'Reach the lower corridor.',
  [transfer.source]: 'Unlock the lift and take it to the upper deck.',
  [transfer.room]: 'Unlock the lift and take it to the upper deck.',
  [circuit.room]: 'Unlock the lift and take it to the upper deck.',
};

const step = (action, requires, details = {}) => ({ action, requires, ...details });
const enter = room => step('enter', prerequisite[room], { room });
const leave = room => step('leave', 'Enter the room before leaving it.', { room });
const find = (room, item) => step('find', 'Enter the room and expose the item before collecting it.', { room, item });
const finds = (room, items = rooms[room].items) => items.map(({ id }) => find(room, id));
const spot = (action, room, interaction, requires, details) => step(action, requires, { room, interaction, ...details });
const select = item => step('take', 'Earn the item and open the tool case before taking it.', { item });

const story = event => step('story', 'Reach the story beat ' + event + '.', { event });

function circuitTurns() {
  let board = generate(circuit.grid);
  const steps = [];
  for (const [r, row] of board.solution.entries()) {
    for (const [c, target] of row.entries()) {
      while (board.tiles[r][c] !== target) {
        board = rotateTile(board, r, c);
        steps.push(step('wire', 'Install the lens and open the unsolved circuit.', { room: circuit.room, tile: { r, c } }));
        if (isSolved(board)) return steps;
      }
    }
  }
  throw new Error('The configured circuit has no unsolved route to replay.');
}

const clue = spot('inspect', goal.room, goal.interaction, 'Clear all three cover objects to expose the sound console.');

export const playthroughRoute = [
  step('start', 'Open the fresh-start launcher.'),
  step('search', 'Finish Pip’s introduction.', { room: vestibule }),
  ...fixture.arrival.tools.map(tool => find(vestibule, tool.id)),
  step('arrival-line', 'Let Pip explain where the cell was.', { phase: 'found' }),
  select(cell),
  spot('use', vestibule, scanner, 'Take the scanner cell from the case and use it on Pip.', { item: cell }),
  step('arrival-line', 'Complete the visitor registration.', { phase: 'registered' }),
  step('enter', 'Register with Pip and open the vestibule hatch.', { room: corridor }),
  step('arrival-line', 'Hear the ship’s reason for asking for help.', { phase: 'welcome' }),
  step('talk-ship', 'Open the optional conversation in the lower corridor.'),
  step('choose-reply', 'Ask Pip about tempting the crew with cake.', { choice: 'cake', number: 3 }),
  step('choose-reply', 'Finish talking and explore the ship.', { choice: 'start', number: 3 }),
  enter(goal.room),
  story('core.first-visit'),
  step('search', 'Enter the Core and open its console cover.', { room: goal.room }),
  ...finds(goal.room),
  story('core.console-cleared'),
  clue,
  clue,
  leave(goal.room),
  enter(echo.room),
  story('cabinet.first-visit'),
  step('talk', 'Meet Register before addressing it.', { room: echo.room }),
  step('choose-reply', 'Learn from the console that the tuning fork is missing.', { conversation: 'cabinet.register-talk', choice: 'fork', number: 1 }),
  step('choose-reply', 'Ask Register for the inventory list.', { conversation: 'cabinet.register-talk', choice: 'search', number: 2 }),
  step('hint', 'Start the Cabinet search to ask Pip for a target.', { room: echo.room }),
  ...finds(echo.room),
  story('cabinet.catalogue-complete'),
  leave(echo.room),
  spot('inspect', corridor, panel.id, 'Return to the lower corridor and look at the lift.'),
  story('lift.first-inspection'),
  spot('inspect', corridor, grille.id, 'Look at the lift up close.'),
  select(grille.needs),
  spot('use', corridor, grille.id, 'Borrow the lodestone and take it from the case.', { item: grille.needs }),
  story('lift.retrieve-key'),
  select(panel.needs),
  spot('use', corridor, panel.id, 'Pull out the service key and take it from the case.', { item: panel.needs }),
  story('lift.unlock-lift'),
  step('step-back', 'Unlock the lift.'),
  enter(goal.room),
  select(goal.needs),
  spot('use', goal.room, goal.interaction, 'Clear the console cover and take the tuning fork from the case.', { item: goal.needs }),
  story(beats.insert),
  spot('open-tuning', goal.room, goal.interaction, 'Install the tuning fork and hear the ship’s request.'),
  ...PARAMS.map((parameter, index) => step('tune', 'Install the tuning fork and open the unsolved tuning panel.', { room: goal.room, parameter, index })),
  step('close-tuning', 'Match the reference wave to enable Continue.', { room: goal.room }),
  story('core.sound-ready'),
  leave(goal.room),
  enter(echo.room),
  story('cabinet.echo-visit'),
  step('talk', 'Hear why Register needs help.', { room: echo.room }),
  step('choose-reply', 'Ask what was in the back compartments.', { conversation: 'cabinet.register-resonance-talk', choice: 'compartments', number: 1 }),
  step('choose-reply', 'Ask Register for the new list.', { conversation: 'cabinet.register-resonance-talk', choice: 'search', number: 1 }),
  ...finds(echo.room, resonance.items),
  story(beats.echo),
  story('cabinet.monocle-return'),
  leave(echo.room),
  step('lift', 'Unlock the lift and return to the corridor.', { to: 'upper' }),
  story('upper.arrival'),
  enter(garden.room),
  story('arboretum.first-visit'),
  find(garden.room, garden.needs),
  story('arboretum.can-found'),
  ...finds(garden.room, rooms[garden.room].items.filter(({ id }) => id !== garden.needs)),
  story('arboretum.search-complete'),
  step('talk', 'Tidy up before addressing Ranke.', { room: garden.room }),
  step('choose-reply', 'Ask Ranke about the bloom.', { conversation: 'arboretum.ranke-talk', choice: 'bloom', number: 1 }),
  step('end-talk', 'Leave Ranke with a question unasked.', { room: garden.room }),
  select(garden.needs),
  spot('use', garden.room, garden.interaction, 'Find the watering can and take it from the case.', { item: garden.needs }),
  story('arboretum.water-plant'),
  leave(garden.room),
  enter(transfer.room),
  story('observation-deck.first-visit'),
  spot('inspect', transfer.room, transfer.interaction, 'Enter the dark Observation Deck.'),
  story('observation-deck.inspect-untidy-corner'),
  ...finds(transfer.room).flatMap(entry => fixture.dialogue.refs.finds[entry.item] ? [entry, step('remark', 'Find something worth a word.', { item: entry.item })] : [entry]),
  story('observation-deck.tidied'),
  spot('inspect', transfer.room, transfer.interaction, 'Tidy up the bright half of the Observation Deck.'),
  story('observation-deck.inspect-dark-corner-with-bloom'),
  select(transfer.needs),
  spot('use', transfer.room, transfer.interaction, 'Bring the lantern bloom into the Observation Deck.', { item: transfer.needs }),
  story('observation-deck.place-bloom'),
  ...finds(transfer.room, light.items),
  story('observation-deck.find-prism'),
  leave(transfer.room),
  enter(circuit.room),
  story('workshop.first-visit-with-list'),
  ...finds(circuit.room),
  story('workshop.bench-cleared'),
  spot('inspect', circuit.room, circuit.interaction, 'Tidy up the workshop to expose the empty lens mount.'),
  story('workshop.inspect-empty-mount-with-prism'),
  step('combine', 'Help Register for the monocle and recover the focusing prism before combining them.', { room: circuit.room, items: recipe.inputs }),
  select(recipe.output),
  spot('use', circuit.room, circuit.interaction, 'Tidy up the workshop, assemble the lens and take it from the case.', { item: recipe.output }),
  story('workshop.install-lens'),
  spot('open-circuit', circuit.room, circuit.interaction, 'Install the resonance lens before opening the circuit.'),
  ...circuitTurns(),
  story('workshop.sender-powered'),
  spot('inspect', circuit.room, circuit.interaction, 'Connect the circuit, then go to the ready transmitter.'),
  story(beats.dodge),
  step('talk', 'Hear the ship change the subject before addressing Flick.', { room: circuit.room }),
  leave(circuit.room),
  enter(transfer.room),
  story(beats.caught),
  spot('inspect', transfer.room, 'drafts', 'Let the ship mention its desk on the Observation Deck.'),
  step('choose-reply', 'Read the excuses and suspect the goat.', { conversation: 'observation-deck.drafts-talk', choice: 'goat', number: 2 }),
  step('choose-reply', 'Read the excuses and suspect Flick.', { conversation: 'observation-deck.drafts-talk', choice: 'flick', number: 2 }),
  step('choose-reply', 'Read the excuses and name the ship.', { conversation: 'observation-deck.drafts-talk', choice: 'ship', number: 1 }),
  story(beats.confession),
  step('choose-reply', 'Hear the ship’s confession.', { conversation: 'observation-deck.ready-to-send-talk', choice: 'goat', number: 3 }),
  step('choose-reply', 'Ask the ship whether it wants to try.', { conversation: 'observation-deck.ready-to-send-talk', choice: 'send', number: 1 }),
  step('combine', 'Hear the confession, then open the case on the Observation Deck.', { room: transfer.room, items: winding }),
  story(beats.wind),
  step('send', 'Wind up the beetle for the ship.', { room: transfer.room }),
  story(beats.send),
  story(beats.reply),
  step('choose-reply', 'Hear the reply from Stillgrund.', { conversation: 'observation-deck.reply-talk', choice: 'off-key', number: 1 }),
  story(beats.farewell),
];

export async function collectPlaythroughEvents(page) {
  await page.addInitScript(() => {
    window.playthroughEvents = [];
    document.addEventListener('glimmer:playthrough', event => {
      window.playthroughEvents.push(structuredClone(event.detail));
    });
  });
}

export const readPlaythroughEvents = page => page.evaluate(() => window.playthroughEvents);

export const searchReward = page => page.locator('.handover-flight[data-kind="search"]');

export async function finishSearchRewards(page, touch = false) {
  const reward = searchReward(page);
  let fromLeft = true;
  while (await reward.count()) {
    const item = await reward.getAttribute('data-item');
    await expect(reward).toHaveAttribute('data-phase', 'waiting');
    if (touch) {
      // Consecutive taps at one point are a double tap, which must not spend two confirmations.
      const { width, height } = await reward.boundingBox();
      await reward.tap({ position: { x: width * (fromLeft ? .2 : .8), y: height / 2 } });
      fromLeft = !fromLeft;
    } else await reward.click();
    await expect(reward.and(page.locator(`[data-item="${item}"]`))).toHaveCount(0);
  }
}

/** Where the game finds an item's hit mask: the mission pack, or for a target the preview painted, its own file. */
export function maskSource(room, item) {
  if (!item.painted) return `/missions/${fixture.mission.id}/rooms/${room}/items/${item.id}/mask.png`;
  const file = new URL(`../../tools/playtest-p1/${room}/items/${item.id}/mask.png`, import.meta.url);
  return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
}

export async function clickItem(page, room, id, touch = false) {
  const item = [rooms[room], ...(rooms[room].laterSearches ?? [])].flatMap(({ items }) => items).find(entry => entry.id === id);
  const { bbox } = item;
  const path = maskSource(room, item);
  const position = await page.evaluate(async ({ path, bbox }) => {
    const image = new Image();
    image.src = path;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const [x0, y0, x1, y1] = bbox.map(value => Math.floor(value / 2));
    const width = x1 - x0 + 1;
    const { data } = context.getImageData(x0, y0, width, y1 - y0 + 1);
    const painted = Array.from({ length: data.length / 4 }, (_, index) => index).filter(index => data[index * 4] === 255);
    // The middle one, as a player would: the outer edges of neighbouring masks can overlap.
    const pixel = painted[painted.length >> 1];
    if (pixel === undefined) throw new Error(`No painted pixel in ${path}`);
    return [(x0 + pixel % width + 0.5) / canvas.width, (y0 + Math.floor(pixel / width) + 0.5) / canvas.height];
  }, { path, bbox });

  // Click where the item is now: wait until the picture holds still and nothing lies over that point.
  // Targets at the bottom edge of a picture (the Cabinet's toy drum) are the first to be missed otherwise.
  let x, y;
  await expect.poll(async () => {
    const box = await page.locator('.glimmer-scene').boundingBox();
    [x, y] = [box.x + box.width * position[0], box.y + box.height * position[1]];
    return page.evaluate(([x, y, before]) => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      const scene = document.querySelector('.glimmer-scene');
      const now = scene.getBoundingClientRect();
      resolve(now.x === before.x && now.y === before.y && now.width === before.width && now.height === before.height
        && Boolean(document.elementFromPoint(x, y)?.closest('.glimmer-scene')));
    }))), [x, y, box]);
  }).toBe(true);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  // A target painted into a room change leaves with that change when it was the last one.
  const removed = page.locator(`.glimmer-patch[data-item="${id}"]`);
  // Read in one go: a patch that leaves between two questions would keep the second one waiting.
  await expect.poll(() => removed.evaluateAll(patches => patches.every(patch => patch.classList.contains('on')))).toBe(true);
  await finishSearchRewards(page, touch);
}

export class BrokenPlaythroughStep extends Error {
  constructor(index, step, cause) {
    const target = step.item ?? step.interaction ?? step.room;
    super(`Step ${index + 1} (${step.action}${target ? ' ' + target : ''}): ${step.requires}`, { cause });
    this.name = 'BrokenPlaythroughStep';
    this.stepNumber = index + 1;
    this.action = step.action;
    this.prerequisite = step.requires;
  }
}

/**
 * Drive a single fresh browser run. Return events only after the complete route succeeds. `launch` starts it
 * from the published page, which records no events: there every step only has to work on screen.
 */
export async function runPlaythrough(page, route = playthroughRoute, lang = 'en', launch = null) {
  const { ui, texts, dialogue, tuning } = fixture;
  const text = texts[lang];
  const labels = ui[lang];
  const button = name => page.getByRole('button', { name, exact: true });
  const scene = page.locator('.glimmer-scene');
  const dialog = page.locator('.case-dialog[open]');
  const itemButton = id => dialog.locator('.case-item').filter({ hasText: text.items[id] });
  const spotButton = room => scene.locator({ [transfer.room]: '.dark-area', [garden.room]: '.plant' }[room] ?? '.scene-inspect');
  const lineText = id => dialogue.lines[id].text[lang];
  const bubble = (id, timeout = 5_000) => expect(page.locator('.glimmer-subs').filter({ hasText: lineText(id) }))
    .toBeVisible({ timeout });
  const openCase = async () => {
    if (!await dialog.count()) await page.locator('.tool-case').click();
    await expect(dialog).toBeVisible();
  };

  const handlers = {
    async start() {
      if (launch) await launch();
      else {
        await page.locator('#playtest-language').selectOption(lang);
        await button(labels.start).click();
        await page.getByRole('dialog').getByRole('button', { name: labels.start, exact: true }).click();
      }
      await expect(page.locator('.vestibule')).toBeVisible();
      await page.locator('.switches button').first().click();
      await page.getByRole('checkbox').first().check();
      await page.keyboard.press('Escape');
    },
    async enter({ room }) {
      if (room === corridor) {
        await page.locator('.inner-hatch').click();
        return;
      }
      const door = button(text.rooms[room]);
      await expect(door).toBeVisible();
      await door.click();
      await expect(scene.locator('img').first()).toHaveAttribute('alt', text.rooms[room]);
      await expect(scene).toBeVisible();
    },
    async leave() {
      await page.locator('.leave-area, .scene-door').click();
      await expect(page.locator('.door')).toHaveCount(2);
    },
    async search({ room }) {
      if (room === vestibule) {
        await finishArrivalLines(page, 'intro');
        return;
      }
      await page.locator('.scene-search').click();
      await expect(page.locator('.finds')).toBeVisible();
    },
    async find({ room, item }) {
      if (room === vestibule) {
        const target = page.locator(`[data-tool="${item}"]`);
        await target.click();
        await expect(target).toHaveCount(0);
      } else await clickItem(page, room, item);
    },
    async 'arrival-line'({ phase }) { await finishArrivalLines(page, phase); },
    async 'talk-ship'() { await page.locator('.ship-talk').click(); },
    /** Let a remark about a find come to its end instead of clicking on. */
    async remark({ item }) {
      for (const id of dialogue.refs.finds[item]) await bubble(id, 20_000);
      await expect(page.locator('.glimmer-subs')).toHaveCount(0, { timeout: 20_000 });
    },
    async story({ event }) { await finishStory(page, event); },
    async talk() { await page.locator('.talk-place').click(); },
    async 'end-talk'() {
      await page.locator('.choices .farewell').click();
      await expect(page.locator('.scene-dialogue')).toHaveCount(0);
    },
    async 'step-back'() {
      await page.locator('.step-back').click();
      await expect(page.locator('.door')).toHaveCount(2);
    },
    async 'choose-reply'({ number, choice, conversation = null }) {
      await page.locator('.choices button').nth(number - 1).click();
      const { labelId, response, next } = (conversation ? dialogue.conversations[conversation] : dialogue.questions).nodes.questions.choices.find(entry => entry.id === choice);
      if (!response) return expect(page.locator('.choices button', { hasText: lineText(labelId) })).toHaveCount(0);
      const card = page.locator(`.scene-dialogue[data-line="${response.lineId}"] .speech-bubble`);
      await endLine(card);
      // A closing reply first ends the conversation, then the search it asked for begins.
      if (next === null) await expect(card).toHaveCount(0);
    },
    async inspect({ room, interaction }) {
      if (interaction === 'drafts') return readDrafts(page);
      if (interaction === panel.id) return page.locator('.lift').click();
      if (interaction === grille.id) {
        await page.locator(`[data-spot="${grille.id}"]`).click();
        const card = page.locator(`.scene-dialogue[data-line="${dialogue.refs.story.grille}"] .speech-bubble`);
        await endLine(card);
        return expect(card).toHaveCount(0);
      }
      await spotButton(room).click();
      // Upstairs the first look starts a story beat.
      if (room !== goal.room) return;
      await bubble(rooms[room].interactions[0].lineWithout);
    },
    async hint() {
      await page.locator('.pip-companion').click();
      await expect(page.locator('.objective')).toContainText(text.items[goal.needs]);
    },
    async take({ item }) {
      await openCase();
      await itemButton(item).click();
      await expect(itemButton(item)).toHaveAttribute('aria-pressed', 'true');
      await dialog.getByRole('button', { name: labels.toScene, exact: true }).click();
      await expect(dialog).toHaveCount(0);
    },
    async use({ room, interaction }) {
      if (room === corridor) return page.locator(`[data-spot="${interaction}"]`).click();
      if (room === vestibule) {
        await page.locator('.pip-companion').click();
        return;
      }
      await spotButton(room).click();
      await expect(scene.locator('.installed-part, .glimmer-light, .deck-light.lit, .unlit.lit').first()).toBeVisible();
    },
    // The console opens by itself after the ship's request.
    async 'open-tuning'() { await expect(page.locator('.tuning-console')).toBeVisible(); },
    async tune({ parameter, index }) {
      await page.locator('.tuning-console input[type=range]').nth(index).fill(String(tuning.target[parameter] * 1000));
    },
    async 'close-tuning'() {
      await page.locator('.tuning-close.is-continue').click();
      // The browser reports a closed dialog only with the next frame, and the game records it then.
      await expect(page.locator('.tuning-console')).toHaveCount(0);
    },
    async combine({ items }) {
      await openCase();
      for (const item of items) await itemButton(item).click();
      // The beetle ticks on the deck.
      if (items === winding) return expect(dialog).toHaveCount(0);
      await expect(dialog.locator('.case-success .spoken-words')).toHaveText(lineText(dialogue.refs.case.assemblyResult));
      await expect(itemButton(recipe.output)).toBeVisible();
    },
    async 'open-circuit'({ room }) {
      await spotButton(room).click();
      await bubble(dialogue.refs.story.circuitStart);
    },
    async wire({ tile: { r, c } }) {
      await page.locator('.circuit-board button').nth(r * circuit.grid.cols + c).click();
    },
    async send() { await page.locator('.send-greeting').click(); },
    async lift() {
      await page.locator('.lift').click();
      await expect(page.locator('.passage')).toHaveClass(/\bupper\b/);
    },
  };

  for (const [index, action] of route.entries()) {
    try {
      // The console opens by itself with the last click of the story beat before it.
      const before = launch || action.action === 'open-tuning' ? 0 : (await readPlaythroughEvents(page)).length;
      await handlers[action.action](action);
      if (!launch && !['arrival-line', 'story', 'remark', 'step-back', 'end-talk'].includes(action.action)) {
        const events = (await readPlaythroughEvents(page)).slice(before);
        const accepted = events.some(event => event.type === 'cue' && event.action === action.action &&
          (action.room === undefined || event.room === action.room) &&
          (action.item === undefined || event.item === action.item) &&
          (action.interaction === undefined || event.interaction === action.interaction));
        if (!accepted) throw new Error('The game did not accept the requested action.');
      }
    } catch (error) {
      throw new BrokenPlaythroughStep(index, action, error);
    }
  }
  if (launch) return null;
  const events = await readPlaythroughEvents(page);
  if (events.at(-1)?.lineId !== lastLine) {
    throw new BrokenPlaythroughStep(route.length, playthroughRoute.at(-1), new Error('The route ended before the farewell.'));
  }
  return events;
}
