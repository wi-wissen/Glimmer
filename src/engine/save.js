/**
 * Save games in localStorage: one versioned JSON document per mission. Storage can be missing or throw
 * (private mode, blocked site data), so every access is guarded and the game works without it.
 */
export const SAVE_VERSION = 1;

/** Migrations from an older version to the next one: MIGRATIONS[n] turns version n into n + 1. */
const MIGRATIONS = {};

export function emptySave(missionId) {
  return { version: SAVE_VERSION, missionId, room: 0, found: {}, inventory: [], shards: [], seenScenes: [] };
}

/** Bring a stored document to the current version; unknown or broken data yields a fresh save. */
export function migrate(data, missionId) {
  if (!data || typeof data !== 'object' || data.missionId !== missionId || !Number.isInteger(data.version)) {
    return emptySave(missionId);
  }
  let doc = data;
  while (doc.version < SAVE_VERSION) {
    const step = MIGRATIONS[doc.version];
    if (!step) return emptySave(missionId);
    doc = step(doc);
  }
  return doc.version === SAVE_VERSION ? { ...emptySave(missionId), ...doc } : emptySave(missionId);
}

const key = (missionId) => `glimmer:save:${missionId}`;

/** @param {Storage|undefined} storage */
export function loadSave(storage, missionId) {
  try {
    const raw = storage?.getItem(key(missionId));
    return migrate(raw ? JSON.parse(raw) : null, missionId);
  } catch {
    return emptySave(missionId);
  }
}

/** @returns {boolean} whether the save was written */
export function writeSave(storage, save) {
  try {
    storage?.setItem(key(save.missionId), JSON.stringify(save));
    return Boolean(storage);
  } catch {
    return false;
  }
}
