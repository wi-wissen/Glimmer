/**
 * Speaking one story line: subtitles with word highlighting when a voice exists, plain text otherwise.
 * The returned duration comes from the word timings or the reading time, never from audio events.
 */
import { parseWords, wordCues, activeWord, lineDurationMs, revealTimes } from '../engine/subtitles.js';

const wordsCache = new Map();

/** words.json of a voiced line, or [] when there is none (a 404 is the normal case before voices exist). */
export function loadWords(base, lang, lineId) {
  const url = `${base}audio/voice/${lang}/${lineId}.words.json`;
  if (!wordsCache.has(url)) {
    wordsCache.set(url, fetch(url)
      .then((r) => (r.ok ? r.json() : []))
      .then(parseWords)
      .catch(() => []));
  }
  return wordsCache.get(url);
}

/** How long a line without a recording at least stays once its last word is lit. */
const READ_ON_MS = 1200;
/** A gap between two words from which on the mouth rests. */
const PAUSE_S = .15;

/**
 * Light up the words of a line without a recording at the pace of speech. Calls `onTick(activeIndex, quiet)`.
 * @returns {{doneMs:number, stayMs:number, stop:Function}} `doneMs`: when the last word lights up; `stayMs`: how long the
 * line needs at least.
 */
export function revealWords(words, onTick) {
  const times = revealTimes(words);
  const timers = times.flatMap(({ start, end }, i) => [
    ...(i ? [setTimeout(() => onTick(i, false), start)] : []),
    ...(times[i + 1]?.start - end > PAUSE_S * 1000 ? [setTimeout(() => onTick(i, true), end)] : []),
  ]);
  onTick(0, false);
  const doneMs = times.at(-1)?.start ?? 0;
  return { doneMs, stayMs: doneMs + READ_ON_MS, stop: () => timers.forEach(clearTimeout) };
}

/**
 * Start a line. `onTick(activeIndex, quiet)` is called while it plays; activeIndex = cues.length means "show all",
 * `quiet` that the speaker pauses.
 * @returns {Promise<{cues:Array, durationMs:number, voiced:boolean, stop:Function}>}
 */
export async function speakLine({ base, lang, lineId, text, audio, onTick, hasVoice = true, isCurrent = () => true }) {
  // Missions list the languages that have recordings; without them, no request is made at all.
  const words = hasVoice ? await loadWords(base, lang, lineId) : [];
  let el = null;
  if (words.length && audio?.unlocked && isCurrent()) el = await audio.playVoice(`${base}audio/voice/${lang}/${lineId}.mp3`);
  const voiced = Boolean(el);
  const cues = wordCues(text, voiced ? words : []);
  let raf = null;
  if (voiced) {
    const tick = () => {
      const t = el.currentTime;
      const index = activeWord(cues, t);
      onTick?.(el.ended ? cues.length : index, el.ended || index < 0 || t > cues[index].end + PAUSE_S);
      if (!el.ended && !el.paused) raf = requestAnimationFrame(tick);
      else onTick?.(cues.length, true);
    };
    onTick?.(-1, true);
    raf = requestAnimationFrame(tick);
  } else {
    onTick?.(cues.length);
  }
  return {
    cues,
    voiced,
    durationMs: lineDurationMs(text, voiced ? words : []),
    stop() {
      cancelAnimationFrame(raf);
      if (voiced) audio.stopVoice();
    },
  };
}
