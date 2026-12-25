import { chooseReply, finishLine, openChoices, startDialogue } from '../../src/engine/dialogue.js';
import { interactionsAvailable, roomForVisit } from '../../src/engine/roomVisit.js';
import { cell, corridor, vestibule } from './arrival.js';
import { factsOf, storyTalkOf } from './objective.js';
import { pipTalkOf } from './pipTalk.js';
import { checkpoint, exampleRun } from './runs.js';

/**
 * Entries into the game from a script passage. A passage is known by its place in the script: the lines of
 * the validated run in order, then the remaining catalogue lines. Its plan names how much of the recorded
 * run comes first (`until`) or which speaker example to open, and the `steps` left to the player. The game
 * reaches the entry by repeating the recorded actions through the same guarded transitions as player input.
 */
export const gameUrl = 'http://localhost:4401/';
export const readerUrl = 'http://localhost:4402/';

/** The line of the story beat which is being spoken. */
function beatLine(fixture, { story }) {
  return story.playing && fixture.lowerDeck.events[story.playing.id].lines[story.playing.line];
}

/** The line the hall or a room speaks by itself when the game opens in this state. */
function openingLine(fixture, { save }) {
  const { sequences } = fixture.arrival;
  const beat = beatLine(fixture, save);
  if (beat) return beat;
  return save.location ? null : sequences[save.arrival.phase]?.[save.arrival.line] ?? null;
}

/** A heard line moves the arrival or its story beat on. */
function hear(fixture, store, lineId) {
  const { state } = store;
  const { arrival, location } = state.save;
  if (beatLine(fixture, state.save) === lineId) {
    const { id, line } = state.save.story.playing;
    store.advanceBeat(id, line);
    return;
  }
  if (!location && fixture.arrival.sequences[arrival.phase]?.[arrival.line] === lineId) {
    store.arrival({ type: 'advance', phase: arrival.phase, line: arrival.line });
    return;
  }
  // The answer to some replies leads into a story beat.
  const { beats } = fixture.lowerDeck;
  const replies = storyTalkOf(fixture, factsOf(fixture, state))?.dialogue.nodes.questions.choices ?? [];
  const { effect } = replies.find(({ response }) => response?.lineId === lineId) ?? {};
  if (Object.hasOwn(beats, effect ?? '')) store.playBeat(beats[effect]);
}

/** What the player does before the replies appear. After the reply from Stillgrund they come by themselves. */
const opening = ({ opens, speaker }) => (opens === 'reply' ? [] : [opens ? { do: 'inspect', interaction: opens } : { do: 'talk', speaker }]);

/** Repeat one recorded action. False when the game no longer accepts it. */
function perform(fixture, store, cue) {
  const { state } = store;
  const { room, item } = cue;
  switch (cue.action) {
    case 'enter':
      if (room === vestibule) return state.save.arrival.inside || store.arrival({ type: 'return' });
      return room === corridor ? store.arrival({ type: 'enter' }) : store.visit(room);
    case 'leave': return store.leave();
    case 'search': return room === vestibule ? state.save.arrival.phase === 'search' : store.search();
    case 'find': return room === vestibule ? store.arrival({ type: 'find', item }) : store.markFound(room, { id: item });
    case 'inspect': store.inspect(room, cue.interaction); return true;
    case 'use': {
      if (room === vestibule) return store.arrival({ type: 'install', item });
      if (room === fixture.lowerDeck.lift.place) return store.useFixture(cue.interaction, item);
      store.select(item);
      const accepted = store.useInteraction(room, { id: cue.interaction }, state.selected);
      store.select(null);
      return accepted;
    }
    case 'combine': return store.combine(...cue.items);
    case 'tune': return store.tune(cue.mode, cue.values);
    case 'acknowledge-tuning': return store.acknowledgeTuning();
    case 'send': return store.send();
    case 'wire': return store.wire(cue.mode, cue.tile);
    case 'lift': return store.takeLift() && state.upper === (cue.to === 'upper');
    case 'take': return state.save.inventory.some(entry => entry.id === item);
    // Panels, the tool case, hints and conversations open again at the player's hand.
    case 'start': case 'open-case': case 'close-case': case 'hint': case 'talk': case 'talk-ship': case 'choose-reply':
    case 'open-tuning': case 'close-tuning': case 'open-circuit': case 'close-circuit': return true;
    default: return false;
  }
}

function replay(fixture, events, afterEach) {
  const store = checkpoint(fixture, 'arrival');
  for (const [index, event] of events.entries()) {
    if (event.type === 'dialogue') hear(fixture, store, event.lineId);
    else if (!perform(fixture, store, event)) throw new Error(`event ${index}: ${event.action}`);
    afterEach?.(store.state);
  }
  return store;
}

const snapshot = ({ save, upper }) => ({ save, upper: Boolean(upper) });

/** Every state of the recorded run as far as the current game accepts it. `states[n]` follows the first n events. */
function runStates(fixture, events) {
  const states = [snapshot(checkpoint(fixture, 'arrival').state)];
  let problem = null;
  try { replay(fixture, events, state => states.push(snapshot(state))); }
  catch (error) { problem = error.message; }
  return { states, problem };
}

/** Panel and grille are only within reach in front of the lift. */
const atLift = (fixture, interaction) => fixture.lowerDeck.lift.fixtures.some(({ id }) => id === interaction) ? [{ do: 'open-lift' }] : [];

/** Steps for a cue which has to happen before the player's eyes, right before the line is heard. */
function stepsFor(fixture, cue, lineId) {
  const { item, interaction } = cue;
  switch (cue.action) {
    case 'take': return [{ do: 'open-case' }, { do: 'take', item }];
    case 'use': return [...atLift(fixture, interaction), { do: 'open-case' }, { do: 'take', item }, { do: 'use', item, interaction }];
    case 'combine': return [{ do: 'open-case' }, { do: 'combine', items: cue.items }];
    case 'choose-reply': {
      const { questions, conversations } = fixture.dialogue;
      for (const talk of [...Object.values(conversations), { ...questions, scene: corridor, speaker: 'ship' }]) {
        const choice = talk.scene === cue.room && talk.nodes.questions.choices.find(({ id, labelId }) => id === cue.choice && labelId === lineId);
        if (choice) return [...opening(talk), { do: 'choose', lineId: choice.labelId }];
      }
      return null;
    }
    case 'talk': return [{ do: 'talk', speaker: cue.speaker }];
    case 'send': return [{ do: 'press', button: 'sendButton' }];
    case 'talk-ship': return [{ do: 'talk', speaker: 'ship' }];
    case 'find': return [{ do: 'find', item }];
    case 'inspect': case 'open-tuning': case 'open-circuit': return [...atLift(fixture, interaction), { do: 'inspect', interaction }];
    case 'open-case': case 'hint': return [{ do: cue.action }];
    default: return null;
  }
}

function planRun(fixture, events, states) {
  const plans = [];
  let previous = -1;
  for (const [index, { type, lineId, parameters }] of events.entries()) {
    if (type !== 'dialogue') continue;
    const last = plans.at(-1);
    let until = index;
    while (until > previous && !(states[until] && openingLine(fixture, states[until]) === lineId)) until -= 1;
    const trigger = events[index - 1];
    // The state after the trigger exists only if the game accepted it.
    // What a find makes someone say follows from the new state.
    const live = trigger.action !== 'find' || fixture.dialogue.refs.finds[trigger.item]?.includes(lineId);
    const steps = trigger.type === 'cue' && live && states[index] ? stepsFor(fixture, trigger, lineId) : null;
    if (until > previous) plans.push({ lineId, parameters, until, steps: [] });
    // Without an action in between, the line follows the one before it.
    else if (trigger.type === 'dialogue' && states[index] && last.steps) plans.push({ ...last, lineId, parameters, follows: true });
    else if (steps) plans.push({ lineId, parameters, until: index - 1, steps });
    else plans.push({ lineId, reason: 'run' });
    previous = index;
  }
  return plans;
}

const pipTalks = new WeakMap();

/** What Pip says and offers in a state, and what he says instead of his summary when asked `again`. Every line of the talk asks for it. */
function pipTalkAt(fixture, state) {
  if (!pipTalks.has(state)) {
    const { success, dialogue } = pipTalkOf(fixture, state) ?? {};
    const said = Object.values(dialogue?.nodes ?? {}).flatMap(({ line, choices = [], farewellId }) =>
      [line?.lineId, farewellId, ...choices.flatMap(({ labelId, response }) => [labelId, response.lineId])]);
    pipTalks.set(state, {
      dialogue, said: new Set([...said, dialogue?.farewellId]),
      again: dialogue && pipTalkOf(fixture, state, success).dialogue.nodes.recap.line.lineId,
    });
  }
  return pipTalks.get(state);
}

/** Situations of the run in which a line outside of it can be heard: a test for the state, and what is left to do. */
function situations(fixture, trigger, line) {
  const { goal, garden, transfer, circuit, recipe, dialogue: { refs } } = fixture;
  const holds = (save, id) => save.inventory.some(entry => entry.id === id);
  const { lift } = fixture.lowerDeck;
  const [grille, panel] = lift.fixtures;
  const settled = ({ save }) => save.arrival.phase === 'settled';
  const inCorridor = state => settled(state) && !state.save.location && !state.save.arrival.inside && !state.upper;
  const unusedSpot = (state, room, interaction) => state.save.location === room
    && interactionsAvailable(fixture.rooms[room], state.save.found[room]) && !state.save.used[room]?.includes(interaction);
  /** A spot that waits until its room is tidy. */
  const tooEarly = ({ room, interaction }) => ({
    when: ({ save }) => save.location === room && !interactionsAvailable(fixture.rooms[room], save.found[room]),
    steps: () => [{ do: 'inspect', interaction }],
  });
  const inspectSpot = [{ do: 'inspect', interaction: circuit.interaction }];
  /** Using any item which the spot rejects with this line. */
  const wrongItem = (room, interaction, only) => ({
    when: state => unusedSpot(state, room, interaction),
    steps: ({ save }) => {
      const item = save.inventory.map(entry => entry.id).find(id => only ? id === only
        : !fixture.rooms[room].interactions.some(spot => spot.needs === id) && !refs.mismatch[`${id}:${interaction}`]);
      return item && [{ do: 'open-case' }, { do: 'take', item }, { do: 'use', item, interaction }];
    },
  });
  /** Hold an item out to someone. */
  const showing = (speaker, reachable, itemOf) => ({
    when: state => reachable(state) && itemOf(state),
    steps: state => [{ do: 'open-case' }, { do: 'take', item: itemOf(state) }, { do: 'show', item: itemOf(state), speaker }],
  });
  const carried = id => ({ save }) => holds(save, id) && id;
  const magnetExplained = (state) => {
    const facts = factsOf(fixture, state);
    return facts.liftInspected && facts.keyTrapped;
  };
  /** Try an item at the lift where it does not belong. */
  const wrongAtLift = ({ id, needs }) => {
    const itemOf = ({ save }) => save.inventory.map(entry => entry.id).find(item => item !== needs);
    return {
      when: state => inCorridor(state) && !state.save.used[lift.place]?.includes(id) && itemOf(state),
      steps: state => [{ do: 'open-lift' }, { do: 'open-case' }, { do: 'take', item: itemOf(state) }, { do: 'use', item: itemOf(state), interaction: id }],
    };
  };
  const reactions = {
    flickReady: () => ({
      when: state => state.save.location === circuit.room && factsOf(fixture, state).dodged, steps: () => [{ do: 'talk', speaker: 'flick' }],
    }),
    pipLodestoneAfterInspection: () => showing('pip', state => inCorridor(state) && magnetExplained(state), carried(grille.needs)),
    wrongGrille: () => wrongAtLift(grille),
    wrongPanel: () => wrongAtLift(panel),
    haveFork: () => ({
      when: state => unusedSpot(state, goal.room, goal.interaction) && holds(state.save, goal.needs),
      steps: () => [{ do: 'inspect', interaction: goal.interaction }],
    }),
    wrongSlot: () => wrongItem(goal.room, goal.interaction),
    untidyGarden: () => tooEarly(garden),
    untidyDeck: () => tooEarly(transfer),
    dryPlant: () => ({ when: state => unusedSpot(state, garden.room, garden.interaction), steps: () => [{ do: 'inspect', interaction: garden.interaction }] }),
    wrongCorner: () => wrongItem(transfer.room, transfer.interaction),
    wrongMount: () => wrongItem(circuit.room, circuit.interaction),
    beetleEarly: () => ({
      when: state => settled(state) && fixture.winding.every(id => holds(state.save, id))
        && !(state.save.location === transfer.room && factsOf(fixture, state).confessed),
      steps: () => [{ do: 'open-case' }, { do: 'combine', items: fixture.winding }],
    }),
  };
  /** The help button is there while no list of targets is open. */
  const canAsk = (state) => {
    const { save } = state;
    if (!settled(state) || save.arrival.inside && !save.location) return false;
    if (!save.location || !save.searching) return true;
    const room = roomForVisit(fixture.rooms[save.location], save);
    return (room.targets ?? room.items).every(item => save.found[room.id]?.includes(item.id));
  };
  /** A line of the conversation about hints. Nothing new to sum up is only said when the player asks again. */
  const pipSaysIt = {
    when: canAsk,
    steps(state) {
      const press = { do: 'press', button: 'help' };
      const { dialogue, said, again } = pipTalkAt(fixture, state);
      if (said.has(line.id)) return conversationSteps(dialogue, line.id, press);
      return again === line.id ? [press, { do: 'choose', lineId: dialogue.nodes.question.farewellId }, press] : null;
    },
  };
  const { event, item, topic, level } = trigger;
  const ask = ['help', 'nextHint', 'solution'].slice(0, (level ?? 0) + 1).map(button => ({ do: 'press', button }));
  switch (event) {
    case 'story-reaction': return reactions[trigger.key]?.() ?? null;
    case 'find-remark': return {
      when: ({ save }) => save.location === trigger.room && save.searching && !save.found[trigger.room]?.includes(item),
      steps: () => [{ do: 'find', item }],
    };
    case 'story-questions': return {
      when: state => storyTalkOf(fixture, factsOf(fixture, state))?.id === trigger.key,
      steps(state) {
        const { dialogue } = storyTalkOf(fixture, factsOf(fixture, state));
        const { questions } = dialogue.nodes;
        const talk = opening(dialogue);
        if (questions.line?.lineId === line.id) return talk;
        const choice = questions.choices.find(entry => [entry.labelId, entry.response?.lineId].includes(line.id));
        return choice && !choice.hidden && [...talk, { do: 'choose', lineId: choice.labelId }];
      },
    };
    case 'wrong-item-alternate': return wrongItem(
      trigger.interaction === circuit.interaction ? circuit.room : trigger.interaction === transfer.interaction ? transfer.room : goal.room,
      trigger.interaction, item);
    case 'inspect-mount-with-lens': return {
      when: state => unusedSpot(state, circuit.room, circuit.interaction) && holds(state.save, recipe.output), steps: () => inspectSpot,
    };
    case 'inspect-case-item': return {
      when: state => holds(state.save, item) && (item === cell ? state.save.arrival.phase === 'carry' : settled(state)),
      steps: () => [{ do: 'open-case' }, { do: 'examine', item }],
    };
    case 'failed-combination': return {
      when: state => settled(state) && trigger.items.every(id => holds(state.save, id)),
      steps: () => [{ do: 'open-case' }, { do: 'combine', items: trigger.items }],
    };
    case 'repeated-combination': return {
      when: settled,
      steps({ save }) {
        // The pair's own remark comes first, then the varied ones in order.
        const items = Object.keys(refs.case.pairs).map(key => key.split(':')).find(ids => ids.every(id => holds(save, id)));
        return items && [{ do: 'open-case' }, { do: 'combine', items, times: trigger.index + 2 }];
      },
    };
    case 'show-item': case 'show-other-item': return showing(trigger.speaker,
      state => settled(state) && (!trigger.room || (trigger.room === corridor ? inCorridor(state) : state.save.location === trigger.room))
        && (item !== grille.needs || trigger.speaker !== 'pip' || !magnetExplained(state)),
      ({ save }) => save.inventory.map(entry => entry.id).find(id => (item ? id === item : !refs.shown[trigger.speaker][id])));
    case 'arrival-reaction': return {
      registered: { when: ({ save }) => save.arrival.phase === 'hatch', steps: () => [{ do: 'talk', speaker: 'pip' }] },
    }[trigger.key] ?? null;
    case 'ask-pip':
      if (topic === 'sliders') return {
        when: ({ save }) => save.location === goal.room && save.puzzle && !save.puzzle.result,
        steps: () => [{ do: 'inspect', interaction: goal.interaction }, ...ask],
      };
      if (topic === 'wiring') return {
        when: ({ save }) => save.location === circuit.room && save.used[circuit.room]?.includes(circuit.interaction) && !save.circuit?.result,
        steps: () => [{ do: 'inspect', interaction: circuit.interaction }, ...ask],
      };
      return pipSaysIt;
    case 'pip-talk': case 'pip-recap': case 'pip-problem': return pipSaysIt;
    default: return null;
  }
}

/** The shortest way through a conversation to one of its lines. */
function conversationSteps(dialogue, lineId, talk) {
  const queue = [{ state: startDialogue(dialogue), steps: [talk] }];
  const seen = new Set();
  let end = null;
  while (queue.length) {
    const { state, steps } = queue.shift();
    if (seen.has(state.node)) continue;
    seen.add(state.node);
    const node = dialogue.nodes[state.node];
    if (node.line?.lineId === lineId) return steps;
    const choices = openChoices(dialogue, state);
    const farewell = [...steps, { do: 'choose', lineId: node.farewellId ?? dialogue.farewellId }];
    if (node.farewellId === lineId) return farewell;
    if (!node.next && node.next !== null && !node.farewellId) end ??= farewell;
    if (!choices.length && node.next) queue.push({ state: finishLine(dialogue, state), steps });
    for (const { index, choice } of choices) {
      const chosen = [...steps, { do: 'choose', lineId: choice.labelId }];
      if ([choice.labelId, choice.response.lineId].includes(lineId)) return chosen;
      if (choice.next !== null) queue.push({ state: finishLine(dialogue, chooseReply(dialogue, state, index)), steps: chosen });
    }
  }
  if (end && lineId === dialogue.farewellId) return end;
  if (end && lineId === dialogue.again?.lineId) return [...end, talk];
  return null;
}

/** The moments of the run in which the player can start something else. */
function freeMoments(states) {
  // While someone speaks or the solved console is still open, nothing can be started.
  const free = [...states.entries()].filter(([, { save }]) => !save.story.playing && (!save.puzzle?.result || save.announced));
  return [
    ...free.map(([until, state]) => ({ until, state })),
    // Some help is only offered after stepping back into the corridor.
    ...free.filter(([, { save }]) => save.location)
      .map(([until, state]) => ({ until, leave: true, state: { ...state, save: { ...state.save, location: null, searching: false } } })),
  ];
}

function planOther(fixture, line, states, moments) {
  const { examples, questions } = fixture.dialogue;
  for (const trigger of line.triggers) {
    if (trigger.event === 'speaker-example') {
      const [example, dialogue] = Object.entries(examples).find(([, { title }]) => title.en === trigger.example.en);
      const steps = conversationSteps(dialogue, line.id, { do: 'talk', speaker: dialogue.speaker });
      if (steps) return { example, steps };
      continue;
    }
    if (trigger.event === 'arrival-questions') {
      const until = states.findIndex(({ save }) => save.arrival.phase === 'settled');
      const steps = conversationSteps(questions, line.id, { do: 'talk', speaker: 'ship' });
      if (until >= 0 && steps) return { until, steps };
      continue;
    }
    const situation = situations(fixture, trigger, line);
    if (!situation) continue;
    for (const { until, leave, state } of moments) {
      const steps = situation.when(state) && situation.steps(state);
      if (steps) return { until, ...(leave && { leave }), steps };
    }
  }
  return { reason: 'situation' };
}

/** One plan per script passage, in script order. A plan with a `reason` has no entry into the game. */
export function planPassages(fixture, { events }) {
  const { states, problem } = runStates(fixture, events);
  const run = planRun(fixture, events, states);
  const spoken = new Set(run.map(plan => plan.lineId));
  const moments = freeMoments(states);
  const other = Object.values(fixture.dialogue.lines).filter(line => !spoken.has(line.id))
    .map(line => ({ lineId: line.id, ...planOther(fixture, line, states, moments) }));
  return { plans: [...run, ...other], problem };
}

/** Build a fresh run at the entry of a plan. Throws when an action or prerequisite is no longer valid. */
export function openPassage(fixture, events, plan) {
  if (!plan.steps) throw new Error('passage without entry');
  if (plan.example) return exampleRun(fixture, plan.example, true);
  const store = replay(fixture, events.slice(0, plan.until));
  if (plan.leave) {
    while (store.state.save.location) if (!store.leave()) throw new Error('leave');
  }
  const opening = openingLine(fixture, store.state);
  if (!plan.steps.length && !plan.follows && opening !== plan.lineId) throw new Error(`expected ${plan.lineId}`);
  // Only the selected passage should speak. A line which the room would speak first counts as heard.
  if (plan.steps.length && opening) hear(fixture, store, opening);
  return store;
}
