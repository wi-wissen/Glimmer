/**
 * Audio rules: music playlist with pauses between tracks (as in Kronland), loudness curve, ducking of the
 * music under voices. Pure functions; the player in src/game/audioPlayer.js applies them.
 */

/** Silence between two music tracks, in seconds, per setting. */
export const PAUSE_RANGES = { off: [2, 4], short: [20, 45], normal: [60, 120], long: [150, 300] };

/** Music level while a voice is speaking (factor on the music gain). */
export const DUCK_FACTOR = 0.3;

/** Pause before the next track in ms; `rand` returns 0…1. Unknown settings count as normal. */
export function pauseMs(setting, rand = Math.random) {
  const [lo, hi] = PAUSE_RANGES[setting] ?? PAUSE_RANGES.normal;
  return Math.round((lo + (hi - lo) * rand()) * 1000);
}

/** Next track id: random, never the one that just played (unless there is only one). */
export function nextTrack(tracks, lastId = null, rand = Math.random) {
  if (!tracks?.length) return null;
  const pool = tracks.length > 1 ? tracks.filter((t) => t !== lastId) : tracks;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}

/** Perceived loudness: a slider value v (0…1) becomes gain v². */
export function gain(volume, muted = false) {
  if (muted) return 0;
  const v = Math.min(1, Math.max(0, Number(volume) || 0));
  return v * v;
}

/**
 * Gains of the three channels for the current settings. While a story line is shown (cutscene or speech
 * bubble, voiced or not) the music is silent; it fades back in afterwards.
 */
export function mix(settings, { voiceActive = false, storyActive = false } = {}) {
  const muted = Boolean(settings?.muted);
  return {
    music: storyActive ? 0 : gain(settings?.music, muted) * (voiceActive ? DUCK_FACTOR : 1),
    voice: gain(settings?.voice, muted),
    sfx: gain(settings?.sfx, muted),
  };
}

/** One step of a linear fade from `from` to `to` over `durationMs`, at `elapsedMs`. */
export function fadeValue(from, to, elapsedMs, durationMs) {
  if (durationMs <= 0 || elapsedMs >= durationMs) return to;
  return from + (to - from) * Math.max(0, elapsedMs) / durationMs;
}
