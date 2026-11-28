/**
 * Speaking one story line: subtitles with word highlighting when a voice exists, plain text otherwise.
 * The returned duration comes from the word timings or the reading time, never from audio events.
 */
import { parseWords, wordCues, activeWord, lineDurationMs } from '../engine/subtitles.js';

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

/**
 * Start a line. `onTick(activeIndex)` is called while it plays; activeIndex = cues.length means "show all".
 * @returns {Promise<{cues:Array, durationMs:number, voiced:boolean, stop:Function}>}
 */
export async function speakLine({ base, lang, lineId, text, audio, onTick, hasVoice = true }) {
  // Missions list the languages that have recordings; without them, no request is made at all.
  const words = hasVoice ? await loadWords(base, lang, lineId) : [];
  let el = null;
  if (words.length && audio?.unlocked) el = await audio.playVoice(`${base}audio/voice/${lang}/${lineId}.mp3`);
  const voiced = Boolean(el);
  const cues = wordCues(text, voiced ? words : []);
  let raf = null;
  if (voiced) {
    const tick = () => {
      const t = el.currentTime;
      onTick?.(el.ended ? cues.length : activeWord(cues, t));
      if (!el.ended && !el.paused) raf = requestAnimationFrame(tick);
      else onTick?.(cues.length);
    };
    onTick?.(-1);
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
