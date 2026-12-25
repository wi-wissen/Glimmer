import { allItemsFound } from '../../src/engine/progress.js';
import { openChoices, startDialogue } from '../../src/engine/dialogue.js';
import { laterSearch } from '../../src/engine/roomVisit.js';

/** Search orders shown at once; the rest of a longer search waits its turn. */
export const OPEN_ORDERS = 6;

const liftSpots = fixture => Object.fromEntries(fixture.lowerDeck.lift.fixtures.map(spot => [spot.id, spot]));

/** What the preview knows about a run: the facts its next task, its helpers and its script entries depend on. */
export function factsOf(fixture, { save, upper }) {
  const { goal, echo, garden, transfer, circuit, lowerDeck: { lift, beats, events } } = fixture;
  const { story } = save;
  const { 'lift-grille': grille, 'lift-panel': panel } = liftSpots(fixture);
  const owned = [...save.inventory, ...save.consumed].map(({ id }) => id);
  const facts = {
    upper: Boolean(upper),
    location: save.location,
    found: id => save.found[id] ?? [],
    used: id => save.used[id] ?? [],
    carries: id => save.inventory.some(entry => entry.id === id),
    owned: id => owned.includes(id),
    searchDone: id => allItemsFound(fixture.rooms[id], save.found[id] ?? []),
    soundDone: Boolean(save.puzzle?.result),
    senderDone: Boolean(save.circuit?.result),
    forkNeeded: story.inspected.includes(goal.interaction),
    /** The ship has changed the subject in the Workshop, and was found on the deck with its drafts. */
    dodged: story.heard.includes(beats.dodge),
    caught: story.heard.includes(beats.caught),
    confessed: story.heard.includes(beats.confession),
    /** The beetle ticks, so the ship dares to begin. */
    wound: story.heard.includes(beats.wind),
    /** Pressing Send cannot be undone. The mission is complete once the reply and the farewell are over. */
    sent: story.heard.includes(beats.send) || [beats.send, beats.reply].includes(story.playing?.id),
    /** Stillgrund has answered, and the ship waits for what the player says about it. */
    replied: story.heard.includes(beats.reply),
    complete: story.heard.includes(beats.farewell),
    /** Flick has said that the lens needs a prism, and where something sparkles. */
    prismKnown: story.inspected.includes(circuit.interaction),
    darknessKnown: story.inspected.includes(transfer.interaction),
    /** Everything in the light is found, and Pip puts the prism into the case. */
    prismFound: laterSearch(fixture.rooms[transfer.room], save, transfer.search).finished,
    watered: Boolean(save.used[garden.room]?.includes(garden.interaction)),
    liftInspected: lift.fixtures.some(({ id }) => story.inspected.includes(id)),
  };
  facts.liftReady = facts.used(lift.place).includes(panel.id);
  facts.keyTrapped = !facts.used(lift.place).includes(grille.id);
  /** The key still lies behind the grille, and the player has seen it. */
  facts.liftStuck = facts.liftInspected && facts.keyTrapped;
  facts.listClosed = !facts.searchDone(echo.room);
  facts.listDone = !facts.listClosed;
  /** Register is still looking for the fork, too. */
  facts.forkMissing = facts.forkNeeded && facts.listClosed;
  /** Nobody has shown the player round the Core, or anything else on board. */
  facts.consoleUnknown = !story.heard.some(id => events[id].room === goal.room);
  facts.justArrived = !story.heard.length;
  // The sound has changed the room, and what fell out is not collected yet.
  const later = laterSearch(fixture.rooms[echo.room], save, echo.search);
  facts.changed = later.open && !later.finished && !story.quiet;
  // The list is done, but nobody knew yet what the fork is for. Now the player can ask Register for it.
  facts.forkToAsk = facts.forkNeeded && story.heard.includes(beats.early) && !facts.owned(goal.needs);
  // Register hands the fork over a few lines after the last find. The task moves on with the find.
  facts.forkComing = facts.forkNeeded && facts.searchDone(echo.room) && !facts.forkToAsk && !facts.owned(goal.needs) && !story.quiet;
  return facts;
}

/** What the player should do next. It picks the task in the bar. Pip helps with every open one (pipTalk.js). */
export function objectiveOf(fixture, state) {
  const facts = factsOf(fixture, state);
  const { goal, echo } = fixture;
  if (facts.sent) return facts.replied ? 'finished' : 'sending';
  // The lens needs the tuned sound, so a sender with power has nothing left to repair.
  if (facts.senderDone) {
    if (!facts.dodged) return 'askShip';
    if (facts.confessed) return facts.wound ? 'send' : 'wind';
    return facts.location === fixture.transfer.room ? 'drafts' : 'visitDeck';
  }
  if (facts.upper) return upperObjective(fixture, facts);
  if (facts.location === echo.room) {
    if (facts.changed) return state.save.searching ? 'resonance' : 'resonanceTalk';
    if (facts.listClosed) return state.save.searching ? 'cabinet' : 'cabinetTalk';
  }
  // The sound and the lift are independent. In the corridor a lift that was looked at comes first.
  const atLift = !facts.liftReady && facts.location !== goal.room && facts.liftInspected;
  if (facts.changed && !atLift) return 'cabinetChanged';
  if (atLift || (facts.soundDone && !facts.liftReady)) return facts.carries(liftSpots(fixture)['lift-panel'].needs) ? 'liftKey' : facts.liftInspected ? 'lift' : 'liftLocked';
  if (facts.soundDone) return 'ascend';
  return soundObjective(fixture, facts, state.save.searching);
}

function soundObjective({ goal: { room, interaction, needs } }, facts, searching) {
  const { location } = facts;
  const carrying = facts.carries(needs) || facts.forkComing;
  if (facts.used(room).includes(interaction)) return 'tune';
  const missing = facts.forkToAsk ? 'askFork' : facts.forkNeeded ? 'need' : null;
  if (location !== room) return carrying ? (location ? 'returnWith' : 'carry') : missing ?? 'intro';
  if (!facts.searchDone(room)) return searching ? 'search' : 'explore';
  return carrying ? 'use' : missing ?? 'uncovered';
}

function upperObjective(fixture, facts) {
  const { garden, transfer, circuit, recipe } = fixture;
  const { location } = facts;
  if (location === circuit.room) {
    if (facts.used(circuit.room).includes(circuit.interaction)) return 'connect';
    if (!facts.searchDone(circuit.room)) return 'clearBench';
  }
  const ring = missingRing(fixture, facts);
  if (ring) return ring;
  if (facts.prismFound) {
    return location !== circuit.room ? 'transferDone' : facts.carries(recipe.output) ? 'socket' : 'assemble';
  }
  if (location === circuit.room && !facts.prismKnown) return 'emptyMount';
  if (facts.used(transfer.room).includes(transfer.interaction)) return 'prism';
  if (location === transfer.room && !facts.searchDone(transfer.room)) return 'tidyDeck';
  if (facts.carries(transfer.needs)) return location === transfer.room ? 'light' : facts.prismKnown ? 'fetchPrism' : 'bringLight';
  if (location === garden.room) return facts.searchDone(garden.room) ? 'water' : 'garden';
  if (location === transfer.room) return 'dark';
  // Whoever has seen the dark corner knows that the prism needs light first.
  return facts.prismKnown && !facts.darknessKnown ? 'seekPrism' : 'seekLight';
}

/** Everything else for the lens is ready. The ring turns up in the Cabinet, once the sound has shaken it. */
function missingRing({ circuit, recipe: { inputs } }, facts) {
  const missing = facts.prismFound && facts.searchDone(circuit.room) && !inputs.every(facts.owned);
  return missing ? (facts.soundDone ? 'missingRing' : 'missingRingSound') : null;
}

/** The replies that fit what the player has seen and done. The others stay out of the conversation. */
export function knownReplies(dialogue, facts) {
  const { questions } = dialogue.nodes;
  const choices = questions.choices.map(choice => ({ ...choice, hidden: Boolean(choice.when) && !facts[choice.when] }));
  const prompt = Object.keys(dialogue.prompts ?? {}).find(fact => facts[fact]);
  const line = prompt ? dialogue.prompts[prompt] : questions.line;
  return { ...dialogue, nodes: { questions: { ...questions, line, choices } } };
}

/** Is there still something to say, after what was said before (`saved`)? */
export const repliesLeft = (dialogue, saved) => openChoices(dialogue, startDialogue(dialogue, saved)).some(({ choice }) => !choice.hidden);

/** The conversation someone offers in this state, with the replies that fit. */
export function storyTalkOf({ goal, echo, garden, transfer, dialogue: { conversations } }, facts) {
  let id = null;
  if (facts.location === goal.room && !facts.soundDone) id = 'core.ship-talk';
  else if (facts.location === echo.room) id = facts.changed ? 'cabinet.register-resonance-talk' : 'cabinet.register-talk';
  else if (facts.location === garden.room && facts.searchDone(garden.room)) id = 'arboretum.ranke-talk';
  else if (facts.location === transfer.room && facts.caught) {
    if (!facts.confessed) id = 'observation-deck.drafts-talk';
    else if (!facts.wound) id = 'observation-deck.ready-to-send-talk';
    else if (facts.replied && !facts.complete) id = 'observation-deck.reply-talk';
  }
  return id && { id, dialogue: knownReplies(conversations[id], facts) };
}
