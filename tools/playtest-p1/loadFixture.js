import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cell, corridor } from './arrival.js';
import { mergeMissionText, textFiles } from '../../src/engine/missionText.js';
import { validTuning } from '../../src/engine/visitTuning.js';
import { createDialogueCatalogue } from './dialogueCatalogue.js';
import { speakers } from './dialogues.js';
import { readDialogueJson as readJson } from './readDialogueJson.js';

function select(entries, ids, path) {
  if (new Set(ids).size !== ids.length) throw new Error(`${path}: duplicate selection`);
  return ids.map((id) => {
    const entry = entries.find((candidate) => candidate.id === id);
    if (!entry) throw new Error(`${path}: missing ${id}`);
    return entry;
  });
}

const fixturePath = fileURLToPath(new URL('./fixture.json', import.meta.url));
const defaultPublic = fileURLToPath(new URL('../../public', import.meta.url));

/** Both decks write their story into one: entries of the same name are put together. */
function joinDecks(lower, upper) {
  const joined = { ...lower };
  for (const [key, value] of Object.entries(upper)) {
    joined[key] = { ...lower[key] };
    for (const [id, entry] of Object.entries(value)) {
      if (Array.isArray(entry)) joined[key][id] = [...lower[key]?.[id] ?? [], ...entry];
      else if (Object.hasOwn(joined[key], id)) throw new Error(`upperDeck.json: duplicate ${key}.${id}`);
      else joined[key][id] = entry;
    }
  }
  return joined;
}

/**
 * Targets the preview painted itself (`cabinet/items.json`): new ones with their names, and released ones whose
 * place was painted again, with their own box and patch. Their pictures come with `Playtest.vue`. An entry without a
 * patch only says where the item's new sprite starts its flight (`repaints/<room>/items.json`).
 */
function withPainted(room, file, read, names) {
  if (!file) return room;
  const { items: entries } = read(fileURLToPath(new URL(`./${file}`, import.meta.url)));
  const ids = new Set(room.items.map(item => item.id));
  const painted = ({ name, ...entry }) => ({ ...entry, ...(entry.patch && { painted: true }) });
  const items = room.items.map(item => {
    const entry = entries.find(candidate => candidate.id === item.id);
    return entry ? { ...item, ...painted(entry) } : item;
  });
  for (const entry of entries.filter(candidate => !ids.has(candidate.id))) {
    if (!entry.name?.en || !entry.name?.de) throw new Error(`${file}: ${entry.id} needs a name in both languages`);
    names[entry.id] = entry.name;
    items.push({ inventory: false, key: false, ...painted(entry) });
  }
  return { ...room, items };
}

/** Check fixture selections against the shipped pack and collect only their media. */
export function loadFixture(publicDir = defaultPublic, definition = readJson(fixturePath)) {
  const base = `missions/${definition.mission}`;
  const source = (path) => join(publicDir, base, path);
  const assets = new Map();
  const sources = new Set([fixturePath]);
  function readSource(file) {
    sources.add(file);
    return readJson(file);
  }
  function include(path) {
    const url = `${base}/${path}`;
    const file = source(path);
    if (!statSync(file).isFile()) throw new Error(`${file}: expected a file`);
    assets.set(url, file);
  }

  const manifestPath = source('mission.json');
  const { id, theme, helper, cast, voices, rooms: roomIds } = readSource(manifestPath);
  const mission = { id, theme, helper, cast: { ...speakers, ...cast }, voices, music: { tracks: definition.music } };
  const { tuning, echo } = definition;
  const arrival = readSource(fileURLToPath(new URL('./arrival.json', import.meta.url)));
  if (arrival.tools.length === 0 || new Set(arrival.tools.map(tool => tool.id)).size !== arrival.tools.length) {
    throw new Error('arrival.json: expected distinct search targets');
  }
  const decks = Object.fromEntries(['lowerDeck.json', 'upperDeck.json'].map(file => [file, readSource(fileURLToPath(new URL(`./${file}`, import.meta.url)))]));
  const lowerDeck = joinDecks(...Object.values(decks));
  const loans = Object.values(lowerDeck.events).flatMap(({ room, grants = [] }) => grants.map(({ itemId }) => `${room}/${itemId}`));
  if (!definition.rooms[echo?.room]?.laterSearches?.some(({ id }) => id === echo.search)) throw new Error('fixture.json: invalid echo');
  if (!validTuning(tuning)) throw new Error('fixture.json: invalid tuning configuration');
  const rooms = {};
  const items = new Map();
  const interactions = [];
  if (helper) include(helper.image);

  const paintedNames = {};
  for (const [roomId, selection] of Object.entries(definition.rooms)) {
    const roomFolder = `rooms/${roomId}`;
    const path = source(`${roomFolder}/room.json`);
    const room = withPainted(readSource(path), selection.painted, readSource, paintedNames);
    if (roomId === definition.goal.room && room.minigame?.type !== tuning.type) throw new Error(`${path}: expected tuning`);
    const selected = select(room.items, selection.items, path);
    const keep = select(selected, selection.keep ?? [], path);
    const activate = (item) => {
      const loan = loans.includes(`${roomId}/${item.id}`);
      // What goes into the case is this story's choice, not the pack's.
      return { ...item, inventory: loan || keep.includes(item), ...(loan && { inventorySource: 'dialogue' }) };
    };
    const activeItems = selected.map(activate);
    // Handed over in a conversation: painted in the room, but never part of a search.
    const [handoverItem] = select(room.items, selection.handover ? [selection.handover] : [], path).map(activate);
    if (handoverItem && !handoverItem.inventorySource) throw new Error(`${path}: nobody hands over ${handoverItem.id}`);
    // Painted objects of a later chapter: patched over, never listed or collectable.
    const hidden = select(room.items, selection.hidden ?? [], path).map(({ id, patch }) => ({ id, patch }));
    const exit = selection.exit ? select(room.interactions, [selection.exit], path)[0] : null;
    const activeSpots = select(room.interactions ?? [], selection.interactions, path);
    rooms[roomId] = { id: room.id, scene: room.scene, exitBox: exit?.bbox ?? null, exitShape: exit?.shape, searchOnRequest: Boolean(selection.searchOnRequest), hidden, items: activeItems, interactions: activeSpots, searchFirst: Boolean(selection.searchFirst), ...(handoverItem && { handoverItem }) };
    if (room.id !== roomId) throw new Error(`${path}: expected room ${roomId}`);

    include(`${roomFolder}/scene.webp`);
    include(`${roomFolder}/scene-1376.webp`);
    const laterSearches = selection.laterSearches?.map(({ items, ...search }) => ({ ...search, items: select(room.items, items, path).map(activate) }));
    if (laterSearches) rooms[roomId].laterSearches = laterSearches;
    const mediaItems = [...activeItems, ...(handoverItem ? [handoverItem] : []), ...(laterSearches ?? []).flatMap(({ items }) => items)];
    for (const { id } of hidden) include(`${roomFolder}/items/${id}/patch.webp`);
    for (const item of mediaItems) {
      if (items.has(item.id)) throw new Error(`${path}: duplicate item ${item.id}`);
      items.set(item.id, item);
      const lock = room.interactions?.find((spot) => spot.unlocks === item.id);
      if (lock && !activeSpots.includes(lock)) throw new Error(`${path}: ${item.id} requires inactive ${lock.id}`);
      // Pictures painted for the preview come with its own code (Playtest.vue), not from the mission pack.
      if (item.painted) continue;
      for (const media of ['mask.png', 'patch.webp', 'sprite.webp', 'icon.webp']) {
        include(`${roomFolder}/items/${item.id}/${media}`);
      }
    }
    for (const spot of activeSpots) {
      if (spot.unlocks && !mediaItems.some((item) => item.id === spot.unlocks)) {
        throw new Error(`${path}: ${spot.id} unlocks inactive ${spot.unlocks}`);
      }
      interactions.push({ spot, path, room: roomId, index: room.interactions.indexOf(spot) });
    }
  }

  const plant = definition.garden;
  if (!items.get(plant.needs)?.inventory || !rooms[plant.room]?.handoverItem) throw new Error('fixture.json: invalid garden');
  rooms[plant.room].interactions.push({ id: plant.interaction, bbox: plant.bbox, needs: plant.needs, keep: true });

  const { lift } = lowerDeck;
  const [grille, panel] = lift.fixtures;
  if (lift.place !== corridor || !items.get(grille.needs)?.inventory || !grille.keep || panel.needs !== grille.grants || items.has(panel.needs)) {
    throw new Error('lowerDeck.json: invalid lift repair');
  }
  const consumed = new Set();
  for (const { spot, path } of interactions) {
    if (!items.get(spot.needs)?.inventory) throw new Error(`${path}: ${spot.id} requires missing inventory item ${spot.needs}`);
    if (consumed.has(spot.needs)) throw new Error(`${path}: multiple interactions consume ${spot.needs}`);
    consumed.add(spot.needs);
  }

  const { source: garden, room: deck, interaction } = definition.transfer;
  const lock = rooms[deck]?.interactions.find(spot => spot.id === interaction);
  if (!lock?.unlocks || rooms[garden]?.handoverItem?.id !== lock.needs) {
    throw new Error('fixture.json: invalid transfer');
  }
  // The search that begins once the light is on brings the target.
  const search = rooms[deck].laterSearches?.find(({ after, items }) => after.interaction === interaction && items.some(({ id }) => id === lock.unlocks));
  if (!search) throw new Error('fixture.json: nothing to find in the light');
  const transfer = { ...definition.transfer, needs: lock.needs, target: lock.unlocks, search: search.id };
  for (const id of [garden, deck]) rooms[id].requires = { room: lift.place, interaction: panel.id };

  const { recipe } = definition;
  if (!recipe.output || items.has(recipe.output) || recipe.inputs.length !== 2 ||
      new Set(recipe.inputs).size !== 2 || !recipe.inputs.includes(transfer.target) ||
      !recipe.inputs.every(id => items.get(id)?.inventory && !consumed.has(id))) {
    throw new Error('fixture.json: invalid lens recipe');
  }
  const { winding } = definition;
  if (new Set(winding).size !== 2 || !winding.every(id => items.get(id)?.inventory && !consumed.has(id) && !recipe.inputs.includes(id))) {
    throw new Error('fixture.json: invalid winding pair');
  }
  const circuit = { ...definition.circuit, needs: recipe.output };
  const workshop = rooms[circuit.room];
  if (!workshop?.searchFirst
    || !Number.isInteger(circuit.grid.seed)) throw new Error('fixture.json: invalid circuit');
  workshop.requires = rooms[deck].requires;
  workshop.interactions.push({ id: circuit.interaction, bbox: circuit.bbox, shape: circuit.shape, needs: circuit.needs, circuit: true });

  const goal = definition.goal;
  const goalSpot = rooms[goal.room]?.interactions.find((spot) => spot.id === goal.interaction);
  if (!goalSpot) throw new Error(`${source(`rooms/${goal.room}/room.json`)}: missing active goal ${goal.interaction}`);

  for (const track of definition.music) include(`audio/music/${track}.mp3`);
  const languages = ['en', 'de'];
  const textSources = Object.fromEntries(textFiles(roomIds).map(file => [file, readSource(source(`text/${file}.json`))]));
  const sourceTexts = Object.fromEntries(languages.map(lang => [lang, mergeMissionText(textSources, roomIds, lang)]));
  const uiTexts = Object.fromEntries(languages.map(lang => [
    lang, readSource(fileURLToPath(new URL(`../../src/i18n/${lang}.json`, import.meta.url))),
  ]));
  const inventory = [...items.values()].filter(item => item.inventory).map(item => item.id).concat(panel.needs, recipe.output);
  const guidance = readSource(fileURLToPath(new URL('./guidance.json', import.meta.url)));
  const pipTalk = readSource(fileURLToPath(new URL('./pipTalk.json', import.meta.url)));
  const examples = readSource(fileURLToPath(new URL('./dialogues.json', import.meta.url)));
  const reactions = readSource(fileURLToPath(new URL('./reactions.json', import.meta.url)));
  const dialogue = createDialogueCatalogue({
    definition, mission, roomIds, texts: sourceTexts, uiTexts, interactions, inventory, guidance, pipTalk, examples, arrival, lowerDeck, decks, reactions,
    voiceWords(lang, lineId) {
      const base = source(`audio/voice/${lang}/${lineId}`);
      const timing = `${base}.words.json`;
      sources.add(timing);
      if (!existsSync(timing) || !existsSync(`${base}.mp3`)) return null;
      return readSource(timing).map(word => word.w).join(' ');
    },
  });
  for (const grant of Object.values(dialogue.handovers)) {
    const { items, laterSearches = [], handoverItem } = rooms[grant.room] ?? { items: [] };
    if (![...items, ...(handoverItem ? [handoverItem] : []), ...laterSearches.flatMap(search => search.items)].some(item => item.id === grant.itemId && item.inventory)) {
      throw new Error(`${grant.source}: expected ${grant.itemId} in ${grant.room}'s inventory items`);
    }
  }
  const events = Object.fromEntries(Object.entries(lowerDeck.events).map(([id, event]) =>
    [id, { ...event, ...(event.grants && { grants: event.grants.map(({ eventId }) => dialogue.handovers[eventId]) }) }]));
  // What a spot answers without its item and to a wrong one. A story beat speaks when the right one is used.
  const { story, room: { mountReady } } = dialogue.refs;
  const spotLines = {
    [goal.interaction]: { lineWithout: story.needFork, lineWrong: story.wrongSlot },
    [plant.interaction]: { lineWithout: story.dryPlant, lineWrong: story.dryPlant, lineCovered: story.untidyGarden },
    [transfer.interaction]: { lineWithout: story.cornerAgain, lineWrong: story.wrongCorner, lineCovered: story.untidyDeck },
    [circuit.interaction]: { lineWithout: story.emptyMount, lineOwning: { [transfer.target]: story.flickMountPrism }, lineWrong: story.wrongMount, lineReady: mountReady },
  };
  for (const room of Object.values(rooms)) {
    room.interactions = room.interactions.map(spot => ({ ...spot, ...spotLines[spot.id], lineDone: null }));
  }
  const texts = {};
  for (const lang of languages) {
    const path = source('text/names.json');
    const text = sourceTexts[lang];
    for (const line of Object.values(dialogue.lines)) {
      if (!line.voice.includes(lang)) continue;
      include(`audio/voice/${lang}/${line.id}.mp3`);
      include(`audio/voice/${lang}/${line.id}.words.json`);
    }
    for (const roomId of Object.keys(rooms)) {
      if (!text.rooms[roomId]) throw new Error(`${path}: missing ${lang} room name ${roomId}`);
    }
    const itemName = itemId => paintedNames[itemId]?.[lang] ?? text.items[itemId];
    for (const itemId of items.keys()) {
      if (!itemName(itemId)) throw new Error(`${path}: missing ${lang} item name ${itemId}`);
    }
    texts[lang] = {
      items: {
        ...Object.fromEntries([...items.keys()].map(itemId => [itemId, itemName(itemId)])),
        ...Object.fromEntries(arrival.tools.map(tool => [tool.id, tool.name[lang]])),
        ...Object.fromEntries(Object.entries(lowerDeck.itemNames).map(([itemId, name]) => [itemId, name[lang]])),
        [recipe.output]: definition.ui[lang].circuitTitle,
        [cell]: arrival.cellName[lang],
      },
      rooms: {
        ...Object.fromEntries(Object.keys(rooms).map(roomId => [roomId, text.rooms[roomId]])),
        ...Object.fromEntries(Object.entries({ ...arrival.roomNames, ...lowerDeck.roomNames }).map(([roomId, name]) => [roomId, name[lang]])),
      },
    };
  }

  return {
    assets, sources,
    fixture: {
      mission,
      rooms, recipe, winding, tuning, echo, garden: plant, transfer, circuit, dialogue,
      arrival: { tools: arrival.tools, ui: arrival.ui, sequences: arrival.sequences, spotlights: arrival.spotlights, reactions: arrival.reactions },
      lowerDeck: { events, triggers: lowerDeck.triggers, beats: lowerDeck.beats, lift, ui: lowerDeck.ui, drafts: lowerDeck.drafts },
      goal: { ...goal, needs: goalSpot.needs }, texts, ui: definition.ui,
    },
  };
}
