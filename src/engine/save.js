/**
 * Save games in localStorage: one versioned JSON document per mission. Storage can be missing or throw
 * (private mode, blocked site data), so every access is guarded and the game works without it.
 */
export const SAVE_VERSION = 1;

/** Migrations from an older version to the next one: MIGRATIONS[n] turns version n into n + 1. */
const MIGRATIONS = {};

/**
 * One mission's progress.
 * - room: index of the current room in mission.rooms (= number of finished rooms; rooms.length when done)
 * - found: room id → item ids found there
 * - inventory: items carried to later rooms, as { room, id }; removed again when used
 * - consumed: inventory items used up, as { room, id, by } (by = room where used), so a room can be restarted
 * - used: room id → interaction ids already used there
 * - minigames: room ids whose mini-game is finished (solved or skipped)
 * - seenScenes: cutscene ids watched (or skipped)
 * New fields are added here with a default; migrate() fills them in for older documents of the same version.
 */
export function emptySave(missionId) {
  return { version: SAVE_VERSION, missionId, room: 0, found: {}, inventory: [], consumed: [], shards: [], seenScenes: [], used: {}, minigames: [] };
}

/** Bring a stored document to the current version; unknown or broken data yields a fresh save. */
/**
 * Restart one room: forget what was found and used there, give back the inventory items used up in it and
 * take back the ones that came from it. Pure: returns a new save.
 */
export function resetRoom(save, roomId) {
  const fromHere = (e) => e.room === roomId;
  const usedHere = save.consumed.filter((e) => e.by === roomId).map(({ room, id }) => ({ room, id }));
  const found = { ...save.found }; delete found[roomId];
  const used = { ...save.used }; delete used[roomId];
  return {
    ...save,
    found,
    used,
    inventory: [...save.inventory.filter((e) => !fromHere(e)), ...usedHere.filter((e) => !fromHere(e))],
    consumed: save.consumed.filter((e) => e.by !== roomId && !fromHere(e)),
    minigames: save.minigames.filter((r) => r !== roomId),
  };
}

/**
 * Play a room again: only its found items and its mini-game are forgotten. Used spots, inventory and progress
 * stay, so a finished room can be replayed without breaking the rooms after it.
 */
export function replayRoom(save, roomId) {
  const found = { ...save.found }; delete found[roomId];
  return { ...save, found, minigames: save.minigames.filter((r) => r !== roomId) };
}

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
  if (doc.version !== SAVE_VERSION) return emptySave(missionId);
  return sanitize({ ...emptySave(missionId), ...doc });
}

/** Drop malformed parts of a stored save (edited by hand or written by an old build) instead of crashing the game. */
function sanitize(doc) {
  const strings = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []);
  const map = (o) => (o && typeof o === 'object' && !Array.isArray(o)
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, strings(v)])) : {});
  return {
    ...doc,
    room: Number.isInteger(doc.room) && doc.room >= 0 ? doc.room : 0,
    found: map(doc.found),
    used: map(doc.used),
    inventory: Array.isArray(doc.inventory)
      ? doc.inventory.filter((e) => e && typeof e.id === 'string' && typeof e.room === 'string') : [],
    consumed: Array.isArray(doc.consumed)
      ? doc.consumed.filter((e) => e && typeof e.id === 'string' && typeof e.room === 'string' && typeof e.by === 'string') : [],
    shards: strings(doc.shards),
    seenScenes: strings(doc.seenScenes),
    minigames: strings(doc.minigames),
  };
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

/**
 * Player settings, shared by all missions. Volumes are linear 0…1 (the audio rules apply the curve).
 * Music is quiet background music by default. `rev` 2: settings stored before it with the old music
 * default (0.6) get the new default.
 */
export const MUSIC_PAUSES = ['off', 'short', 'normal', 'long'];
export const SETTINGS_REV = 2;
const OLD_MUSIC_DEFAULT = 0.6;
export function defaultSettings() {
  return { music: 0.3, voice: 1, sfx: 0.8, musicPause: 'normal', muted: false, rev: SETTINGS_REV };
}

const SETTINGS_KEY = 'glimmer:settings';
const clamp01 = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

/** Clean up stored settings: unknown fields are dropped, broken values fall back to the defaults. */
export function normalizeSettings(data) {
  const d = defaultSettings();
  if (!data || typeof data !== 'object') return d;
  const oldDefault = data.rev !== SETTINGS_REV && data.music === OLD_MUSIC_DEFAULT;
  return {
    music: oldDefault ? d.music : clamp01(data.music, d.music),
    voice: clamp01(data.voice, d.voice),
    sfx: clamp01(data.sfx, d.sfx),
    musicPause: MUSIC_PAUSES.includes(data.musicPause) ? data.musicPause : d.musicPause,
    muted: typeof data.muted === 'boolean' ? data.muted : d.muted,
    rev: SETTINGS_REV,
  };
}

/** @param {Storage|undefined} storage */
export function loadSettings(storage) {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSettings();
  }
}

/** @returns {boolean} whether the settings were written */
export function writeSettings(storage, settings) {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
    return Boolean(storage);
  } catch {
    return false;
  }
}
