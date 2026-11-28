/**
 * Reactive game state of one mission around src/engine/save.js. Every change is written to localStorage
 * right away; without storage the game still runs (progress is then lost on reload).
 */
import { reactive } from 'vue';
import { loadSave, writeSave, emptySave, resetRoom, replayRoom, loadSettings, writeSettings, normalizeSettings } from '../engine/save.js';

function storage() {
  try { return window.localStorage; } catch { return undefined; }
}

export function createStore(missionId) {
  const state = reactive({
    save: loadSave(storage(), missionId),
    settings: loadSettings(storage()),
  });
  const persist = () => writeSave(storage(), state.save);
  const list = (obj, roomId) => (obj[roomId] ??= []);

  return {
    state,
    found(roomId) { return state.save.found[roomId] ?? []; },
    used(roomId) { return state.save.used[roomId] ?? []; },
    hasSeen(sceneId) { return state.save.seenScenes.includes(sceneId); },
    minigameDone(roomId) { return state.save.minigames.includes(roomId); },

    /** @param {{id:string, inventory?:boolean}} item */
    markFound(roomId, item) {
      const ids = list(state.save.found, roomId);
      if (ids.includes(item.id)) return;
      ids.push(item.id);
      const known = state.save.inventory.some((e) => e.id === item.id) || state.save.consumed.some((e) => e.id === item.id);
      if (item.inventory && !known) state.save.inventory.push({ room: roomId, id: item.id });
      persist();
    },
    /** Use an interaction with the inventory item it needs; the item leaves the inventory. */
    useInteraction(roomId, interaction) {
      const ids = list(state.save.used, roomId);
      if (!ids.includes(interaction.id)) ids.push(interaction.id);
      const spent = state.save.inventory.find((e) => e.id === interaction.needs);
      if (spent) state.save.consumed.push({ ...spent, by: roomId });
      state.save.inventory = state.save.inventory.filter((e) => e.id !== interaction.needs);
      persist();
    },
    finishMinigame(roomId) {
      if (!state.save.minigames.includes(roomId)) state.save.minigames.push(roomId);
      persist();
    },
    markSeen(sceneId) {
      if (sceneId && !state.save.seenScenes.includes(sceneId)) state.save.seenScenes.push(sceneId);
      persist();
    },
    /** Room `index` is finished: the next one opens. */
    finishRoom(index) {
      state.save.room = Math.max(state.save.room, index + 1);
      persist();
    },
    /** Start one room again (found items, used spots and its mini-game are forgotten). */
    resetRoom(roomId) {
      state.save = resetRoom(state.save, roomId);
      persist();
    },
    replayRoom(roomId) {
      state.save = replayRoom(state.save, roomId);
      persist();
    },
    reset() {
      state.save = emptySave(missionId);
      persist();
    },
    setSettings(patch) {
      state.settings = normalizeSettings({ ...state.settings, ...patch });
      writeSettings(storage(), state.settings);
    },
  };
}
