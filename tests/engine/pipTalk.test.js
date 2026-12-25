import { describe, expect, it } from 'vitest';
import { chooseReply, finishLine, openChoices, startDialogue } from '../../src/engine/dialogue.js';
import { roomForVisit } from '../../src/engine/roomVisit.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { factsOf } from '../../tools/playtest-p1/objective.js';
import { openProblems, pipTalkOf } from '../../tools/playtest-p1/pipTalk.js';
import { checkpoint, finishBeat } from '../../tools/playtest-p1/runs.js';

const { fixture } = loadFixture();
const { goal, echo, garden, transfer, circuit, recipe, winding, tuning, lowerDeck: { beats } } = fixture;
const { lines, pipTalk: { shared } } = fixture.dialogue;
const store = checkpoint(fixture, 'start');
const { state } = store;
const facts = () => factsOf(fixture, state);
const problems = () => openProblems(fixture, state);

/** Go somewhere (null: the corridor of the lift), do something there and hear every line about it. */
const at = (room, act = () => {}) => () => {
  while (state.save.location) store.leave();
  const upper = [garden, transfer, circuit].some(place => place.room === room);
  if (upper !== Boolean(state.upper)) {
    if (!store.takeLift()) return;
    finishBeat(store);
  }
  if (room) store.visit(room);
  finishBeat(store);
  act();
  finishBeat(store);
};
const findAll = (room) => at(room, () => {
  if (!state.save.searching) store.search();
  if (!state.save.searching) return;
  const { targets, items } = roomForVisit(store.rooms[room], state.save);
  for (const item of targets ?? items) {
    store.markFound(room, item);
    finishBeat(store);
  }
});
const use = ({ room, interaction, needs }) => at(room, () => {
  if (!facts().carries(needs)) return;
  store.select(needs);
  store.useInteraction(room, { id: interaction }, needs);
  store.select(null);
});
const inspect = ({ room, interaction }) => at(room, () => { if (room !== circuit.room || facts().searchDone(room)) store.inspect(room, interaction); });
const atLift = id => at(null, () => { if (facts().liftInspected) store.useFixture(id, store.lift.fixtures.find(spot => spot.id === id).needs); });
const tune = at(goal.room, () => { if (store.tune('change', tuning.target)) store.acknowledgeTuning(); });

/** What the third tip of each stage tells the player to do, and what the case must or must not hold for its words to fit. */
const solutions = {
  'sound.cover': { act: findAll(goal.room) },
  'sound.console': { act: at(goal.room, () => { if (facts().searchDone(goal.room)) store.inspect(goal.room, goal.interaction); }) },
  'sound.search-fork': { act: findAll(echo.room), without: [goal.needs] },
  'sound.ask-fork': { act: at(echo.room, () => { if (facts().forkToAsk) store.playBeat(beats.lend); }), without: [goal.needs] },
  'sound.insert-fork': { act: use(goal), with: [goal.needs] },
  'sound.tune': { act: tune },
  'lift.look': { act: at(null, () => { if (!facts().liftReady) store.inspect(store.lift.place, 'lift-panel'); }) },
  'lift.search-magnet': { act: findAll(echo.room), without: ['lodestone'] },
  'lift.use-magnet': { act: atLift('lift-grille'), with: ['lodestone'] },
  'lift.key': { act: atLift('lift-panel'), with: ['lift-service-key'] },
  'sender.bench': { act: findAll(circuit.room) },
  'sender.mount': { act: inspect(circuit) },
  'prism.deck': { act: findAll(transfer.room), without: [transfer.target] },
  'prism.garden': { act: findAll(garden.room), without: [transfer.needs] },
  'prism.water': { act: use(garden), with: [garden.needs], without: [transfer.needs] },
  'prism.light': { act: use(transfer), with: [transfer.needs] },
  'prism.collect': { act: findAll(transfer.room), without: [transfer.target] },
  // Leads to the stage of another problem.
  'ring.sound': { act: null, without: ['monocle'] },
  'ring.cabinet': { act: findAll(echo.room), without: ['monocle'] },
  'cabinet.rattle': { act: findAll(echo.room), without: ['monocle'] },
  'bloom.garden': { act: findAll(garden.room), without: [transfer.needs] },
  'bloom.water': { act: use(garden), with: [garden.needs], without: [transfer.needs] },
  'lens.assemble': { act: () => store.combine(...recipe.inputs), with: recipe.inputs },
  'lens.bench': { act: findAll(circuit.room), with: [recipe.output] },
  'lens.mount': { act: use(circuit), with: [recipe.output] },
  'lens.wiring': { act: at(circuit.room, () => store.wire('assist')) },
  'ending.ask-ship': { act: inspect(circuit) },
  'ending.deck': { act: at(transfer.room) },
  'ending.drafts': { act: at(transfer.room, () => { if (facts().caught && !facts().confessed) { store.inspect(transfer.room, 'drafts'); finishBeat(store); store.playBeat(beats.confession); } }) },
  'ending.wind': { act: at(transfer.room, () => { if (facts().confessed) store.combine(...winding); }), with: winding },
  'ending.send': { act: at(transfer.room, () => store.send()) },
};
/** What a player may do besides, in any order. Tidying up needs no problem first. */
const detours = [
  at(garden.room), at(circuit.room), at(transfer.room), at(null),
  ...[goal, echo, garden, circuit, transfer].map(({ room }) => findAll(room)),
  inspect(transfer), inspect(circuit), atLift('lift-panel'),
  // The can alone: the case holds it although the list is not done.
  at(garden.room, () => { if (state.save.searching) store.markFound(garden.room, { id: garden.needs }); }),
];

const copy = value => JSON.parse(JSON.stringify(value));
const restore = ({ save, upper }) => { state.save = copy(save); state.upper = upper; };
const sorted = value => Object.entries(value).map(([key, ids]) => [key, [...ids].sort()]).sort();
/** Everything the talk can depend on. Where the player is only matters once the ship has made its excuse. */
function keyOf({ save, upper }) {
  const { story } = save;
  return JSON.stringify([
    facts().dodged && [upper, save.location], sorted(save.found), sorted(save.used), save.inventory.map(({ id }) => id).sort(), save.consumed.length,
    [...story.inspected].sort(), [...story.heard].filter(id => id.endsWith('first-visit') || Object.values(beats).includes(id)).sort(),
    Boolean(save.puzzle?.result), Boolean(save.circuit?.result),
  ]);
}

/**
 * Every state which players can bring about by following a tip or doing something else first. `check` gets each state
 * and the open problems in it; `unsolved` hears of every problem which its own solution leaves as it was.
 */
function explore(check, unsolved) {
  const known = new Set();
  const queue = [];
  const add = () => {
    const key = keyOf(state);
    if (known.has(key)) return;
    known.add(key);
    queue.push({ save: copy(state.save), upper: state.upper });
  };
  add();
  while (queue.length) {
    const from = queue.shift();
    restore(from);
    const open = problems().map(({ id }) => id);
    check(open);
    for (const id of open) {
      const { act } = solutions[id];
      if (!act) continue;
      restore(from);
      act();
      if (problems().some(problem => problem.id === id)) unsolved(id);
      add();
    }
    for (const act of detours) {
      restore(from);
      act();
      add();
    }
  }
  return known.size;
}

/** Every line and reply the player can come across in a talk. */
function linesOf(dialogue) {
  const heard = new Set();
  const queue = [startDialogue(dialogue)];
  const seen = new Set();
  while (queue.length) {
    const now = queue.shift();
    if (seen.has(now.node)) continue;
    seen.add(now.node);
    const node = dialogue.nodes[now.node];
    if (node.line) heard.add(node.line.lineId);
    const choices = openChoices(dialogue, now);
    if (choices.length) heard.add(node.farewellId ?? dialogue.farewellId);
    else queue.push(finishLine(dialogue, now));
    for (const { index, choice } of choices) {
      heard.add(choice.labelId).add(choice.response.lineId);
      queue.push(finishLine(dialogue, chooseReply(dialogue, now, index)));
    }
  }
  return heard;
}

describe('Pip’s talk about hints', () => {
  // Owner requirement: a tip always fits the state of the game, in whatever order the player does things.
  it('names every open problem and gives tips that fit and help, in every state', () => {
    const heard = new Set();
    const faults = new Set();
    const states = explore((ids) => {
      const known = facts();
      if (known.sent !== !ids.length) faults.add(`${known.sent ? 'help after sending' : 'nothing open'}: ${ids}`);
      if (new Set(ids.map(id => id.split('.')[0])).size !== ids.length) faults.add(`one problem twice: ${ids}`);
      for (const id of ids) {
        const { with: needed = [], without = [] } = solutions[id];
        for (const item of needed) if (!known.carries(item)) faults.add(`${id}: ${item} is not in the case`);
        for (const item of without) if (known.owned(item)) faults.add(`${id}: ${item} is already there`);
      }
      for (const told of [null, 'registered']) {
        const talk = pipTalkOf(fixture, state, told);
        if (talk) for (const id of linesOf(talk.dialogue)) heard.add(id);
      }
    }, id => faults.add(`${id}: the solution changes nothing`));
    expect([...faults]).toEqual([]);
    expect(states).toBeGreaterThan(500);
    // `ask` is left out where the problem is always the only one.
    expect(heard).not.toContain(undefined);
    // A line nobody can hear is a mistake in its conditions.
    expect(Object.keys(lines).filter(id => id.startsWith('adventure.pip-talk.') && !heard.has(id))).toEqual([]);
  }, 60_000);

  it('sums up once, asks about one problem directly and offers all of several', () => {
    restore({ save: copy(checkpoint(fixture, 'start').state.save), upper: false });
    const first = pipTalkOf(fixture, state);
    expect(first.dialogue.nodes.question.line.lineId).toBe(shared.which);
    expect(first.dialogue.nodes.question.choices).toHaveLength(2);
    expect(pipTalkOf(fixture, state, first.success).dialogue.nodes.recap.line.lineId).toBe(shared.again);
    restore({ save: copy(checkpoint(fixture, 'send').state.save), upper: true });
    const { question } = pipTalkOf(fixture, state).dialogue.nodes;
    expect(question).toMatchObject({ line: { lineId: shared.offer }, farewellId: shared.decline });
    expect(question.choices.map(({ labelId }) => labelId)).toEqual([shared.accept]);
  });
});
