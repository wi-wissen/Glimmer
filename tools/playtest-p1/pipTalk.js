import { factsOf } from './objective.js';

/** The conversation about hints. It is never saved: Pip looks at the run anew each time. */
export const PIP_TALK = 'pip-talk';

/** Problems which Pip puts into words himself. The replies offer every open one. */
const SPOKEN = 2;

/**
 * When a stage of a problem in `pipTalk.json` is the one the player is at. Of each problem at most one stage applies,
 * so a tip never sends the player for something that is already in the case, or to a list that is already complete.
 * Only what the player has come across counts as a problem.
 */
function stagesOf(fixture) {
  const { goal, echo, garden, transfer, circuit, recipe, lowerDeck: { lift } } = fixture;
  const magnet = lift.fixtures.find(({ id }) => id === 'lift-grille').needs;
  const fork = goal.needs;
  const prism = transfer.target;
  const ring = recipe.inputs.find(id => id !== prism);
  const lit = facts => facts.used(transfer.room).includes(transfer.interaction);
  const untuned = facts => !facts.soundDone;
  const forkMissing = facts => untuned(facts) && facts.forkNeeded && !facts.owned(fork);
  const keyTrapped = facts => !facts.liftReady && facts.liftInspected && facts.keyTrapped;
  const senderUnknown = facts => facts.liftReady && !facts.prismKnown && !facts.owned(recipe.output);
  const prismMissing = facts => facts.liftReady && !facts.prismFound && Boolean(prismVariant(fixture, facts));
  const inTheDark = facts => prismMissing(facts) && facts.searchDone(transfer.room) && !lit(facts);
  const ringMissing = facts => facts.prismKnown && !facts.owned(ring);
  const bloomDry = facts => facts.gardenSeen && !facts.watered;
  return {
    'sound.cover': facts => untuned(facts) && !facts.searchDone(goal.room),
    'sound.console': facts => untuned(facts) && facts.searchDone(goal.room) && !facts.forkNeeded,
    'sound.search-fork': facts => forkMissing(facts) && !facts.searchDone(echo.room),
    'sound.ask-fork': facts => forkMissing(facts) && facts.searchDone(echo.room),
    'sound.insert-fork': facts => untuned(facts) && facts.forkNeeded && facts.carries(fork),
    'sound.tune': facts => untuned(facts) && facts.used(goal.room).includes(goal.interaction),
    'lift.look': facts => !facts.liftReady && !facts.liftInspected,
    'lift.search-magnet': facts => keyTrapped(facts) && !facts.carries(magnet),
    'lift.use-magnet': facts => keyTrapped(facts) && facts.carries(magnet),
    'lift.key': facts => !facts.liftReady && !facts.keyTrapped,
    'sender.bench': facts => senderUnknown(facts) && !facts.searchDone(circuit.room),
    'sender.mount': facts => senderUnknown(facts) && facts.searchDone(circuit.room),
    'prism.deck': facts => prismMissing(facts) && !facts.searchDone(transfer.room),
    'prism.garden': facts => inTheDark(facts) && !facts.watered && !facts.searchDone(garden.room),
    'prism.water': facts => inTheDark(facts) && !facts.watered && facts.searchDone(garden.room),
    'prism.light': facts => inTheDark(facts) && facts.watered,
    'prism.collect': facts => prismMissing(facts) && facts.searchDone(transfer.room) && lit(facts),
    'ring.sound': facts => ringMissing(facts) && untuned(facts),
    'ring.cabinet': facts => ringMissing(facts) && facts.soundDone,
    'cabinet.rattle': facts => facts.soundDone && !facts.prismKnown && !facts.owned(ring),
    'bloom.garden': facts => bloomDry(facts) && !facts.searchDone(garden.room),
    'bloom.water': facts => bloomDry(facts) && facts.searchDone(garden.room),
    'lens.assemble': facts => facts.carries(prism) && facts.carries(ring),
    'lens.bench': facts => facts.carries(recipe.output) && !facts.searchDone(circuit.room),
    'lens.mount': facts => facts.carries(recipe.output) && facts.searchDone(circuit.room),
    'lens.wiring': facts => facts.used(circuit.room).includes(circuit.interaction) && !facts.senderDone,
    'ending.ask-ship': facts => facts.senderDone && !facts.dodged,
    'ending.deck': facts => facts.dodged && !facts.confessed && facts.location !== transfer.room,
    'ending.drafts': facts => facts.dodged && !facts.confessed && facts.location === transfer.room,
    'ending.wind': facts => facts.confessed && !facts.wound,
    'ending.send': facts => facts.wound,
  };
}

/** How the player knows about the prism: Flick has `told` them, they have `seen` a sparkle, or they only carry the `bloom`. */
function prismVariant({ transfer }, facts) {
  if (facts.prismKnown) return 'told';
  if (facts.darknessKnown || facts.used(transfer.room).includes(transfer.interaction)) return 'seen';
  return facts.carries(transfer.needs) ? 'bloom' : null;
}

/** The problems the player can work on now, each with the lines that fit: `{ id, problem, ask, tips }`. */
export function openProblems(fixture, state) {
  const facts = { ...factsOf(fixture, state), gardenSeen: state.save.story.heard.includes('arboretum.first-visit') };
  if (facts.sent) return [];
  const applies = stagesOf(fixture);
  const variant = prismVariant(fixture, facts);
  const fitting = line => (typeof line === 'object' ? line[variant] : line);
  return fixture.dialogue.pipTalk.stages.filter(({ id }) => applies[id](facts))
    .map(({ problem, ask, ...stage }) => ({ ...stage, problem: fitting(problem), ask: fitting(ask) }));
}

/** What the player has achieved last, as a key of the recaps. */
export function lastSuccess(fixture, { save }) {
  const { recaps } = fixture.dialogue.pipTalk;
  const { recipe } = fixture;
  const last = save.story.heard.findLast(id => Object.hasOwn(recaps, id)) ?? 'registered';
  // Putting the lens together has no scene of its own.
  return save.inventory.some(({ id }) => id === recipe.output) ? 'lens' : last;
}

/**
 * Pip sums up, names what is open and asks what to help with. Each problem has three tips, one step more helpful each time,
 * and after a tip the player can turn to another problem. `told`: the success he has already talked about.
 */
export function pipTalkOf(fixture, state, told = null) {
  const open = openProblems(fixture, state);
  if (!open.length) return null;
  const { shared, recaps } = fixture.dialogue.pipTalk;
  const success = lastSuccess(fixture, state);
  const say = lineId => ({ speaker: 'pip', lineId });
  const single = open.length === 1;
  const spoken = open.slice(0, SPOKEN);
  const tip = ({ id, tips }, level, labelId) => ({ id: `${id}.${level + 1}`, labelId, response: say(tips[level]), next: `${id}.${level + 1}`, repeat: true });
  const about = problem => tip(problem, 0, single ? shared.accept : problem.ask);
  const nodes = {
    recap: { line: say(success === told ? shared.again : recaps[success]), next: 'problem-1' },
    question: {
      line: say(single ? shared.offer : open.length > SPOKEN ? shared.whichMore : shared.which),
      choices: open.map(about), farewellId: single ? shared.decline : shared.leave,
    },
  };
  spoken.forEach(({ problem }, index) => {
    nodes[`problem-${index + 1}`] = { line: say(problem), next: index + 1 < spoken.length ? `problem-${index + 2}` : 'question' };
  });
  for (const problem of open) {
    const others = open.filter(other => other !== problem).map(about);
    // After a tip the replies follow without another line.
    problem.tips.forEach((_, level) => {
      const further = level + 1 < problem.tips.length ? [tip(problem, level + 1, level ? shared.solution : shared.more)] : [];
      nodes[`${problem.id}.${level + 1}`] = { choices: [...further, ...others] };
    });
  }
  return { success, dialogue: { speaker: 'pip', scene: state.save.location ?? 'hall', start: 'recap', farewellId: shared.thanks, nodes } };
}
