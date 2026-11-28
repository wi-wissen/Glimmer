/**
 * Progress rules of a mission: which rooms are open, which items can be collected, what comes next.
 * Works on plain data (mission.json, room.json, a save from save.js); no Vue, no DOM.
 *
 * Flow of a mission: intro cutscene → room 1 (enter cutscene → find items → mini-game → leave cutscene)
 * → room 2 … → outro cutscene → epilogue.
 */

/** A room can be entered once every room before it is finished. */
export function isRoomUnlocked(save, index) {
  return index >= 0 && index <= save.room;
}

export function isRoomFinished(save, index) {
  return index >= 0 && index < save.room;
}

export function isMissionFinished(save, mission) {
  return save.room >= mission.rooms.length;
}

/** Index of the room the player continues with, or null when the mission is finished. */
export function currentRoomIndex(save, mission) {
  return isMissionFinished(save, mission) ? null : Math.max(0, save.room);
}

/** The interaction that has to be used before an item can be collected, or null. */
export function lockingInteraction(room, itemId) {
  return (room.interactions ?? []).find((i) => i.unlocks === itemId) ?? null;
}

/** An item that is "unlocked" by an interaction cannot be collected before that interaction was used. */
export function isCollectable(room, itemId, usedIds = []) {
  const lock = lockingInteraction(room, itemId);
  return !lock || usedIds.includes(lock.id);
}

/** Unfound items that can be collected right now, in room order. */
export function collectableItems(room, foundIds = [], usedIds = []) {
  return room.items.filter((it) => !foundIds.includes(it.id) && isCollectable(room, it.id, usedIds)).map((it) => it.id);
}

/** Interactions not used yet. */
export function openInteractions(room, usedIds = []) {
  return (room.interactions ?? []).filter((i) => !usedIds.includes(i.id));
}

export function allItemsFound(room, foundIds = []) {
  return room.items.every((it) => foundIds.includes(it.id));
}

/** A room is done when every item is found AND every interaction spot has been used. */
export function roomComplete(room, foundIds = [], usedIds = []) {
  return allItemsFound(room, foundIds) && (room.interactions ?? []).every((i) => usedIds.includes(i.id));
}

/**
 * What happens when the player clicks an interaction spot.
 * @returns {'use'|'without'|'done'} use: the selected inventory item fits and is used now;
 *   without: the spot needs something the player has not selected (play lineWithout);
 *   done: it was used before (play lineDone again).
 */
export function interactionOutcome(interaction, usedIds = [], selectedItemId = null) {
  if (usedIds.includes(interaction.id)) return 'done';
  return selectedItemId === interaction.needs ? 'use' : 'without';
}

/**
 * The next step inside a room once its state changes.
 * @returns {'enter'|'play'|'minigame'|'leave'|'next'}
 */
export function roomStep(room, { found = [], used = [], minigameDone = false, seen = [] } = {}) {
  if (room.enter && !seen.includes(room.enter) && found.length === 0) return 'enter';
  if (!roomComplete(room, found, used)) return 'play';
  if (room.minigame && !minigameDone) return 'minigame';
  if (room.leave && !seen.includes(room.leave)) return 'leave';
  return 'next';
}

/** After room `index` is finished: the next room, or the outro. */
export function afterRoom(mission, index) {
  return index + 1 < mission.rooms.length ? { step: 'room', index: index + 1 } : { step: 'outro' };
}

/** Where "Start" / "Continue" leads. */
export function missionStep(save, mission) {
  if (!save.seenScenes.includes(mission.intro)) return { step: 'intro' };
  if (isMissionFinished(save, mission)) return { step: 'outro' };
  return { step: 'room', index: currentRoomIndex(save, mission) };
}

/** Found items over all rooms, for progress displays. */
export function foundCount(save) {
  return Object.values(save.found).reduce((n, ids) => n + ids.length, 0);
}
