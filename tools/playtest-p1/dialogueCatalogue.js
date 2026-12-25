import { checkDialogue, freezeDialogue } from '../../src/engine/dialogue.js';
import { lineFile } from '../../src/engine/missionText.js';
import { cell, corridor, vestibule } from './arrival.js';
import { residents } from './figures/stage.js';
import { pointer } from './readDialogueJson.js';

const langs = ['en', 'de'];
const localized = (read) => Object.fromEntries(langs.map(lang => [lang, read(lang)]));
const fixtureAt = (...parts) => 'tools/playtest-p1/fixture.json#' + pointer(parts);
const guidanceAt = (...parts) => 'tools/playtest-p1/guidance.json#' + pointer(parts);
const exampleAt = (...parts) => 'tools/playtest-p1/dialogues.json#' + pointer(parts);
const arrivalAt = (...parts) => 'tools/playtest-p1/arrival.json#' + pointer(parts);
const reactionAt = (...parts) => 'tools/playtest-p1/reactions.json#' + pointer(parts);
const pipTalkAt = (...parts) => 'tools/playtest-p1/pipTalk.json#' + pointer(parts);
const roomView = 'src/game/screens/Room.vue#';
const toolCase = 'tools/playtest-p1/ToolCase.vue#';
const help = 'tools/playtest-p1/PipAdvice.vue';
const kebab = (key) => key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
const spokenText = (text) => text.trim().replace(/\s+/g, ' ');
const params = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map(([, key]) => key))].sort();
const keys = (read) => new Set(langs.flatMap(lang => Object.keys(read(lang) ?? {})));

/** Walk effective content and playback bindings without simulating player actions. */
export function createDialogueCatalogue({ definition, mission, roomIds, texts, uiTexts, interactions, inventory, guidance, pipTalk, examples, arrival, lowerDeck, decks, reactions, voiceWords }) {
  const issues = [];
  const recordedIds = new Set();
  const lines = Object.create(null);
  const handovers = Object.create(null);
  const pack = `public/missions/${mission.id}`;
  /** The deck file that holds an entry. Entries of both files are joined in `lowerDeck`. */
  const deckAt = (section, id, ...parts) => {
    const file = Object.keys(decks).find(name => Object.hasOwn(decks[name][section] ?? {}, id));
    return `tools/playtest-p1/${file}#${pointer([section, id, ...parts])}`;
  };
  const refs = {
    guidance: {}, inspect: {}, mismatch: {}, case: {}, room: {}, hint: {}, story: {}, shown: {}, finds: {},
  };

  function add(id, speaker, text, source, recording = localized(lang => recordingOf(id, text, lang))) {
    if (Object.hasOwn(lines, id)) {
      issues.push(`${source.en}: duplicate line ID ${id}; first at ${lines[id].source.en}`);
      return;
    }
    const missing = langs.filter(lang => typeof text[lang] !== 'string' || !text[lang].trim());
    for (const lang of missing) issues.push(`${source[lang]}: missing ${lang} translation for ${id}`);
    if (!Object.hasOwn(mission.cast, speaker)) issues.push(`${source.en}: unknown speaker ${speaker} for ${id}`);
    const parameters = missing.length ? [] : params(text.en);
    if (!missing.length && parameters.join() !== params(text.de).join()) {
      issues.push(`${source.de}: parameters do not match ${source.en} for ${id}`);
    }
    const voice = langs.filter(lang => recording[lang] === 'current');
    lines[id] = { id, speaker, text, source, voice, recording, parameters, triggers: [] };
  }

  function bind(id, event, source, details = {}) {
    if (!Object.hasOwn(lines, id)) {
      issues.push(`${source}: unresolved line reference ${id}`);
      return;
    }
    lines[id].triggers.push({ event, source, ...details });
    return id;
  }

  /** 'current' or 'stale' when a recording exists: after a text change the old one is not played. */
  function recordingOf(id, text, lang) {
    if (typeof text[lang] !== 'string' || !mission.voices?.includes(lang)) return undefined;
    const words = voiceWords(lang, id);
    if (!words) return undefined;
    return spokenText(text[lang]) === spokenText(words) ? 'current' : 'stale';
  }

  function recorded(id, event, source, details) {
    const record = localized(lang => texts[lang].lines[id]);
    const locations = localized(lang => `${pack}/text/${lineFile(id, roomIds)}.json#${pointer(['lines', id, 'text', lang])}`);
    if (!recordedIds.has(id) && record.en) {
      recordedIds.add(id);
      const text = localized(lang => record[lang]?.text);
      add(id, record.en.speaker, text, locations, localized(lang => recordingOf(id, text, lang) ?? 'missing'));
    }
    if (!record.en && Object.hasOwn(lines, id)) {
      issues.push(`${source}: unresolved recorded line reference ${id}`);
      return;
    }
    return bind(id, event, source, details);
  }

  function pip(id, value, location, event, source, details) {
    add(id, 'pip', localized(value), localized(location));
    return bind(id, event, source, details);
  }

  function draft(id, path, event, source, details) {
    return pip(id, lang => path.reduce((value, key) => value?.[key], definition.ui[lang]),
      lang => fixtureAt('ui', lang, ...path), event, source, details);
  }

  refs.room.mountReady = draft('adventure.room.mount-ready', ['mountReady'], 'inspect-mount-with-lens', roomView + 'interact');
  const spotIds = new Set([...interactions.map(({ spot }) => spot.id), definition.circuit.interaction]);
  for (const key of keys(lang => definition.ui[lang]?.mismatches)) {
    const [item, interaction] = key.split(':');
    if (!item || !interaction || key !== `${item}:${interaction}`) {
      issues.push(`${fixtureAt('ui', 'en', 'mismatches', key)}: expected item:interaction`);
      continue;
    }
    if (!inventory.includes(item) || !spotIds.has(interaction)) {
      issues.push(`${fixtureAt('ui', 'en', 'mismatches', key)}: unresolved item or interaction in ${key}`);
    }
    refs.mismatch[key] = draft(`adventure.mismatch.${item}.${interaction}`, ['mismatches', key],
      'wrong-item-alternate', roomView + 'interact', { item, interaction });
  }
  for (const [field, event, method] of [
    ['combineHint', 'holding-case-item', 'feedback'],
    ['inspectHint', 'open-case-with-items', 'feedback'],
  ]) {
    refs.case[field] = draft(`adventure.case.${kebab(field)}`, [field], event, toolCase + method);
  }
  for (const item of inventory) {
    if (Object.hasOwn(lowerDeck.inspect, item)) continue;
    refs.inspect[item] = draft(`adventure.inspect.${item}`, ['descriptions', item], 'inspect-case-item',
      toolCase + 'inspect', { item });
  }

  const stages = ['suggestion', 'clue', 'solution'];
  for (const topic of keys(lang => guidance[lang])) {
    refs.guidance[topic] = stages.map((stage, level) =>
      pip(`adventure.guidance.${kebab(topic)}.${stage}`, lang => guidance[lang]?.[topic]?.[stage],
        lang => guidanceAt(lang, topic, stage), 'ask-pip', help, { topic, level }));
  }
  // The conversation in which Pip sums up and offers his tips (pipTalk.js). Stages of one problem share lines.
  for (const [id, { speaker, text }] of Object.entries(pipTalk.lines)) {
    add(id, speaker, text, localized(lang => pipTalkAt('lines', id, 'text', lang)));
  }
  for (const [key, id] of Object.entries(pipTalk.shared)) bind(id, 'pip-talk', pipTalkAt('shared', key));
  for (const [key, id] of Object.entries(pipTalk.recaps)) bind(id, 'pip-recap', pipTalkAt('recaps', key), { key });
  pipTalk.stages.forEach(({ id: topic, tips, ...said }, index) => {
    for (const [part, value] of Object.entries(said)) {
      // How the player knows about a problem can change its words.
      for (const [variant, id] of typeof value === 'string' ? [[null, value]] : Object.entries(value)) {
        bind(id, 'pip-problem', pipTalkAt('stages', index, part, ...(variant ? [variant] : [])), { topic });
      }
    }
    tips.forEach((id, level) => bind(id, 'ask-pip', pipTalkAt('stages', index, 'tips', level), { topic, level }));
  });
  for (const [target, uiKey] of Object.entries({ item: 'game.hintTarget', spot: 'game.hintSpot' })) {
    refs.hint[target] = pip(`adventure.hint.${target}`, lang => uiTexts[lang][uiKey],
      lang => `src/i18n/${lang}.json#${pointer([uiKey])}`, 'search-hint-target', roomView + 'hintTargetText', { target });
  }

  const compiledExamples = Object.fromEntries(Object.entries(examples).map(([id, example]) => {
    const problems = checkDialogue(example, {
      speakers: Object.keys(mission.cast), langs,
      lineSpeaker: lineId => texts.en.lines[lineId]?.speaker,
    });
    if (problems.length) {
      issues.push(...problems.map(problem => `${exampleAt(id)}: ${problem}`));
      return [id, example];
    }

    const details = { example: example.title, room: example.scene === 'hall' ? undefined : example.scene };
    function register(line, speaker, suffix, ...path) {
      const source = exampleAt(id, ...path);
      if (line.lineId) return recorded(line.lineId, 'speaker-example', source, details);
      const lineId = `adventure.encounter.${id}.${suffix}`;
      add(lineId, line.speaker ?? speaker, localized(lang => line[lang]), localized(lang => exampleAt(id, ...path, lang)));
      return bind(lineId, 'speaker-example', source, details);
    }

    let handoverId;
    function registerGrant(line, lineId, ...path) {
      if (!line.itemGrant) return undefined;
      const source = exampleAt(id, ...path, 'itemGrant');
      const { eventId, itemId, sourceSpeakerId, searchRequired } = line.itemGrant;
      if (handoverId || !/^[a-z][a-z0-9.-]*$/.test(eventId ?? '') || Object.hasOwn(handovers, eventId)) {
        issues.push(`${source}: expected one uniquely named handover per example`);
        return undefined;
      }
      if (!inventory.includes(itemId) || lines[lineId]?.speaker !== sourceSpeakerId
          || sourceSpeakerId === 'visitor' || typeof searchRequired !== 'boolean') {
        issues.push(`${source}: invalid inventory item, giver or search prerequisite`);
        return undefined;
      }
      handoverId = eventId;
      const handover = { eventId, itemId, sourceSpeakerId, searchRequired, room: example.scene, afterLineId: lineId, source };
      handovers[eventId] = handover;
      bind(lineId, 'dialogue-handover', source, handover);
      return eventId;
    }

    const { farewell, ...definition } = example;
    const farewellId = register(farewell, 'visitor', 'farewell', 'farewell');
    const again = { speaker: example.again.speaker, lineId: register(example.again, example.speaker, 'again', 'again') };
    const nodes = Object.fromEntries(Object.entries(example.nodes).map(([name, node]) => {
      const speaker = node.speaker ?? example.speaker;
      const path = ['nodes', name];
      const linePath = [...path, 'line'];
      const lineId = register(node.line, speaker, kebab(name), ...linePath);
      const line = { speaker: node.line.speaker, lineId, handoverId: registerGrant(node.line, lineId, ...linePath) };
      const choices = node.choices?.map((choice, index) => {
        const choicePath = [...path, 'choices', index];
        const suffix = `${kebab(name)}-${index + 1}`;
        const labelId = register(choice.label, 'visitor', `${suffix}-choice`, ...choicePath, 'label');
        const responsePath = [...choicePath, 'response'];
        const lineId = register(choice.response, speaker, `${suffix}-reply`, ...responsePath);
        const response = { speaker: choice.response.speaker, lineId, handoverId: registerGrant(choice.response, lineId, ...responsePath) };
        return { labelId, response, next: choice.next, repeat: choice.repeat };
      });
      return [name, { ...node, line, choices }];
    }));

    return [id, { ...definition, farewellId, again, nodes, handoverId }];
  }));

  for (const [id, { speaker, text }] of Object.entries(arrival.lines)) {
    add(id, speaker, text, localized(lang => arrivalAt('lines', id, 'text', lang)));
  }
  for (const phase of ['intro', 'found', 'registered', 'welcome']) {
    const ids = arrival.sequences[phase];
    if (!Array.isArray(ids) || !ids.length) {
      issues.push(`${arrivalAt('sequences', phase)}: expected one or more lines`);
      continue;
    }
    const room = phase === 'welcome' ? corridor : vestibule;
    ids.forEach((id, index) => bind(id, 'arrival-beat', arrivalAt('sequences', phase, index), { room, key: phase === 'intro' ? 'arrival-intro' : phase }));
  }
  for (const [reaction, id] of Object.entries(arrival.reactions)) {
    bind(id, 'arrival-reaction', arrivalAt('reactions', reaction), { key: reaction });
  }
  refs.inspect[cell] = bind('stillgrund.opening.pip-cell-inspect', 'inspect-case-item', toolCase + 'inspect', { item: cell });

  for (const [id, { speaker, text }] of Object.entries(lowerDeck.lines)) {
    add(id, speaker, text, localized(lang => deckAt('lines', id, 'text', lang)));
  }
  for (const [id, { room, lines: sequence, grants = [] }] of Object.entries(lowerDeck.events)) {
    sequence.forEach((lineId, index) => {
      // Lines of the published mission keep their text and their recording.
      const say = Object.hasOwn(lowerDeck.lines, lineId) ? bind : recorded;
      say(lineId, 'story-beat', deckAt('events', id, 'lines', index), { room, key: id });
    });
    grants.forEach((grant, index) => {
      const source = deckAt('events', id, 'grants', index);
      const { eventId, itemId, sourceSpeakerId, afterLineId, searchRequired = true } = grant;
      if (Object.hasOwn(handovers, eventId) || !inventory.includes(itemId) || !sequence.includes(afterLineId)
          || lines[afterLineId]?.speaker !== sourceSpeakerId) {
        issues.push(`${source}: invalid handover event, item, giver or line`);
        return;
      }
      handovers[eventId] = { eventId, itemId, sourceSpeakerId, searchRequired, room, afterLineId, source };
      bind(afterLineId, 'dialogue-handover', source, handovers[eventId]);
    });
  }
  for (const [moment, ids] of Object.entries(lowerDeck.triggers)) {
    for (const id of ids) if (!Object.hasOwn(lowerDeck.events, id)) issues.push(`${deckAt('triggers', moment)}: unknown event ${id}`);
  }
  for (const [reaction, id] of Object.entries(lowerDeck.reactions)) {
    refs.story[reaction] = bind(id, 'story-reaction', deckAt('reactions', reaction), { key: reaction });
  }
  // Said about a find while the search goes on. Nothing waits for it.
  const foundIn = item => Object.keys(definition.rooms).find(room => [definition.rooms[room], ...definition.rooms[room].laterSearches ?? []].some(({ items }) => items.includes(item)));
  for (const [item, ids] of Object.entries(lowerDeck.finds)) {
    const room = foundIn(item);
    if (!room) issues.push(`${deckAt('finds', item)}: nobody searches for ${item}`);
    refs.finds[item] = ids.map((id, index) => bind(id, 'find-remark', deckAt('finds', item, index), { room, item }));
  }
  refs.case.assemblyResult = refs.story.assembled;
  for (const [key, id] of Object.entries(lowerDeck.mismatches)) {
    const [item, interaction] = key.split(':');
    refs.mismatch[key] = bind(id, 'wrong-item-alternate', deckAt('mismatches', key), { item, interaction });
  }
  for (const [item, id] of Object.entries(lowerDeck.inspect)) {
    refs.inspect[item] = bind(id, 'inspect-case-item', toolCase + 'inspect', { item });
  }
  const conversations = Object.fromEntries(Object.entries(lowerDeck.conversations).map(([id, { scene, speaker, opens, prompt, prompts, choices }]) => {
    const line = (lineId, ...path) => ({ speaker: lines[lineId]?.speaker, lineId: bind(lineId, 'story-questions', deckAt('conversations', id, ...path), { room: scene, key: id }) });
    return [id, {
      scene, speaker, start: 'questions', ...(opens && { opens }),
      // What is said instead of the prompt once a fact is true (`knownReplies`). The first one counts.
      ...(prompts && { prompts: Object.fromEntries(Object.entries(prompts).map(([fact, lineId]) => [fact, line(lineId, 'prompts', fact)])) }),
      nodes: {
        questions: {
          // Without a prompt the replies appear at once.
          line: prompt && line(prompt, 'prompt'),
          choices: choices.map((choice, index) => {
            const { label, response, closes = false, ...rest } = choice;
            const labelId = line(label, 'choices', index, 'label').lineId;
            if (lines[labelId]?.speaker !== 'visitor') issues.push(`${deckAt('conversations', id, 'choices', index)}: expected visitor reply`);
            return { ...rest, labelId, response: response && line(response, 'choices', index, 'response'), next: closes ? null : 'questions', repeat: closes };
          }),
        },
      },
    }];
  }));
  for (const [id, { speaker, text }] of Object.entries(reactions.lines)) {
    add(id, speaker, text, localized(lang => reactionAt('lines', id, 'text', lang)));
  }
  // The parts of the recipe have their own line; other pairs get a remark first and a varied one afterwards.
  const recipe = [...definition.recipe.inputs].sort().join(':');
  refs.case.pairs = {};
  for (const [key, id] of Object.entries(reactions.pairs)) {
    const items = key.split(':');
    const source = reactionAt('pairs', key);
    if (items.length !== 2 || items[0] === items[1] || !items.every(item => inventory.includes(item))
        || [...items].sort().join(':') === recipe || Object.hasOwn(refs.case.pairs, key)) {
      issues.push(`${source}: expected two different inventory items which do nothing together, once per pair`);
      continue;
    }
    bind(id, 'failed-combination', source, { items });
    refs.case.pairs[key] = refs.case.pairs[[...items].reverse().join(':')] = id;
  }
  if (!reactions.retry.length) issues.push(`${reactionAt('retry')}: expected one or more lines`);
  refs.case.retry = reactions.retry.map((id, index) => bind(id, 'repeated-combination', reactionAt('retry', index), { index }));
  for (const [speaker, answers] of Object.entries(reactions.shown)) {
    if (!answers.default) issues.push(`${reactionAt('shown', speaker)}: expected a default line`);
    // Pip is at hand everywhere; everyone else reacts where they have a figure.
    const rooms = Object.keys(residents).filter(scene => residents[scene][speaker]).map(scene => (scene === 'hall' ? corridor : scene));
    refs.shown[speaker] = {};
    for (const [item, answer] of Object.entries(answers)) {
      const source = reactionAt('shown', speaker, item);
      const ids = [answer].flat();
      if (item !== 'default' && !inventory.includes(item)) issues.push(`${source}: unresolved item ${item}`);
      if (lines[ids[0]]?.speaker !== speaker) issues.push(`${source}: expected a line of ${speaker}`);
      const details = item === 'default' ? { speaker } : { speaker, item };
      const event = item === 'default' ? 'show-other-item' : 'show-item';
      for (const id of ids) for (const room of rooms.length ? rooms : [undefined]) bind(id, event, source, { ...details, room });
      refs.shown[speaker][item] = ids;
    }
  }

  const { prompt, choices } = arrival.questions;
  const choiceIds = new Set(choices.map(choice => choice.id));
  if (choiceIds.size !== choices.length || !choiceIds.has('start')) {
    issues.push(`${arrivalAt('questions', 'choices')}: expected distinct reply IDs and a start reply`);
  }
  const questionLine = (id, path) => {
    bind(id, 'arrival-questions', arrivalAt(...path), { room: corridor });
    return { lineId: id, speaker: lines[id]?.speaker };
  };
  const questions = {
    start: 'questions',
    nodes: {
      questions: {
        line: questionLine(prompt, ['questions', 'prompt']),
        choices: choices.map(({ id, label, response, when }, index) => {
          const labelLine = questionLine(label, ['questions', 'choices', index, 'label']);
          if (labelLine.speaker !== 'visitor') issues.push(`${arrivalAt('questions', 'choices', index)}: expected visitor reply`);
          return {
            id, when, labelId: labelLine.lineId,
            response: questionLine(response, ['questions', 'choices', index, 'response']),
            next: id === 'start' ? null : 'questions',
            repeat: id === 'start',
          };
        }),
      },
    },
  };

  if (issues.length) throw new Error(issues.join('\n'));
  const { shared, recaps, stages: problems } = pipTalk;
  return freezeDialogue({ lines, refs, examples: compiledExamples, questions, conversations, pipTalk: { shared, recaps, stages: problems }, handovers });
}
