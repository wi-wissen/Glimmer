import { resolveDialogue } from '../../src/engine/dialogue.js';
import { cell, corridor, vestibule } from '../playtest-p1/arrival.js';
import { planPassages } from '../playtest-p1/passages.js';
import { describeSteps } from '../playtest-p1/passageText.js';
import { passageVersion } from '../playtest-p1/passageVersion.js';

export const traceSource = 'tools/playtest-p1/validatedPlaythrough.json';
const languages = ['de', 'en'];

/** The rooms a line belongs to according to its triggers. Help and tool case lines can occur anywhere and have none. */
function lineRooms(line, fixture) {
  const { goal, echo, garden, transfer, circuit, lowerDeck: { lift }, rooms } = fixture;
  const spots = Object.values(rooms).flatMap(room => room.interactions.map(spot => [spot.id, room.id]));
  const byInteraction = Object.fromEntries(spots);
  const byEvent = {
    'inspect-console-with-fork': goal.room, 'inspect-mount-with-lens': circuit.room,
  };
  const byTopic = { sliders: goal.room, wiring: circuit.room };
  const byReaction = {
    needFork: goal.room, haveFork: goal.room, wrongSlot: goal.room,
    grille: lift.place, liftLocked: lift.place, wrongGrille: lift.place, wrongPanel: lift.place,
    dryPlant: garden.room, cornerAgain: transfer.room, wrongCorner: transfer.room, emptyMount: circuit.room, wrongMount: circuit.room,
    circuitStart: circuit.room, flickMount: circuit.room,
    flickPanel: circuit.room, flickDone: circuit.room,
  };
  const inVestibule = ({ event, key, item }) => item === cell
    || (event === 'arrival-reaction' && ['registered', 'unpowered'].includes(key));
  // The corridor is the scene of the examples outside a room.
  const roomOf = trigger => trigger.room ?? byInteraction[trigger.interaction] ?? byEvent[trigger.event]
    ?? (trigger.event === 'story-reaction' ? byReaction[trigger.key] : null) ?? byTopic[trigger.topic] ?? (inVestibule(trigger) ? vestibule : null)
    ?? (trigger.event === 'speaker-example' ? corridor : null);
  return [...new Set(line.triggers.map(roomOf).filter(Boolean))];
}

/** Project the recorded events and catalogue onto a read-only document. */
export function createReader(fixture, trace) {
  const { dialogue, mission, texts } = fixture;
  if (trace.version !== 1 || trace.mission !== mission.id || !Array.isArray(trace.events)) {
    throw new Error(`${traceSource}: invalid trace version, mission or event list`);
  }
  const lines = dialogue.lines;
  const spoken = new Set();
  const events = trace.events.map((event, index) => {
    const location = `${traceSource}#/events/${index}`;
    if (event.type === 'cue') return event;
    if (event.type !== 'dialogue') throw new Error(`${location}: unsupported event type ${event.type}`);
    const line = Object.hasOwn(lines, event.lineId) ? lines[event.lineId] : null;
    if (!line) throw new Error(`${location}: missing dialogue ID "${event.lineId}" in the shared catalogue`);
    if (event.speaker !== line.speaker) throw new Error(`${location}: speaker changed for "${line.id}"`);
    const text = Object.fromEntries(languages.map(lang => {
      const values = event.parameters?.[lang] ?? {};
      if (line.parameters.some(key => typeof values[key] !== 'string')) {
        throw new Error(`${location}: missing ${lang} parameters for "${line.id}" (source: ${line.source[lang]})`);
      }
      return [lang, resolveDialogue(lines, line.id, lang, values).text];
    }));
    const repeated = spoken.has(line.id);
    spoken.add(line.id);
    return { ...event, line, text, repeated };
  });
  // A complete run ends with the farewell after the reply.
  const { events: beats, beats: { farewell } } = fixture.lowerDeck;
  const last = beats[farewell].lines.at(-1);
  const first = events.find(event => event.type === 'dialogue');
  if (events[0]?.action !== 'start' || !first || events.at(-1)?.lineId !== last) {
    throw new Error(`${traceSource}: expected a fresh run ending with "${last}"`);
  }
  const other = Object.values(lines).filter(line => !spoken.has(line.id));
  const rooms = Object.fromEntries(other.map(line => [line.id, lineRooms(line, fixture)]));
  // Entries into the game, in the order in which the passages are numbered on the page.
  const { plans } = planPassages(fixture, trace);
  const entries = plans.map(({ lineId, reason, steps, follows }, index) => ({
    lineId, reason, follows, number: index + 1,
    steps: steps && Object.fromEntries(languages.map(lang => [lang, describeSteps(fixture, plans[index], lang)])),
  }));
  return { events, rooms, entries, version: passageVersion(fixture, trace), other, inRun: spoken.size, total: spoken.size + other.length, cast: mission.cast, names: texts };
}
