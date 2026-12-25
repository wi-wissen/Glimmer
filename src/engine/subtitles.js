/**
 * Subtitles for spoken lines. A voiced line has audio/voice/<lang>/<line-id>.words.json: an array of
 * { w, start, end } (seconds) from the voice generator. Without it the full line is shown and the game
 * moves on after a reading time computed from the text length.
 */

/** Normalize a words.json document; anything unusable yields []. Accepts `w`, `word` or `text`. */
export function parseWords(data) {
  if (!Array.isArray(data)) return [];
  return data
    .map((d) => ({ w: String(d?.w ?? d?.word ?? d?.text ?? '').trim(), start: Number(d?.start), end: Number(d?.end) }))
    .filter((d) => d.w && Number.isFinite(d.start) && Number.isFinite(d.end) && d.end >= d.start)
    .sort((a, b) => a.start - b.start);
}

/**
 * Word cues for display: the line text (the source of truth) split into words, each with the timing of the
 * matching spoken word. If the counts differ (the voice text was edited), the spoken words are shown.
 * @returns {Array<{text:string,start:number,end:number}>}
 */
export function wordCues(text, words) {
  const tokens = String(text ?? '').split(/\s+/).filter(Boolean);
  if (!words.length) return tokens.map((t) => ({ text: t, start: 0, end: 0 }));
  if (tokens.length === words.length) return tokens.map((t, i) => ({ text: t, start: words[i].start, end: words[i].end }));
  return words.map((w) => ({ text: w.w, start: w.start, end: w.end }));
}

/** Index of the last word that has started at time t (seconds); -1 before the first. */
export function activeWord(cues, t) {
  let idx = -1;
  for (let i = 0; i < cues.length; i++) if (cues[i].start <= t) idx = i;
  return idx;
}

export const READING = { baseMs: 1500, perCharMs: 55, minMs: 2500, maxMs: 14000 };

/** How long an unvoiced line stays on screen. */
export function readingTimeMs(text, r = READING) {
  const chars = String(text ?? '').trim().length;
  return Math.round(Math.min(r.maxMs, Math.max(r.minMs, r.baseMs + chars * r.perCharMs)));
}

/** Spoken length of a voiced line in ms (end of its last word). */
export function spokenMs(words) {
  return words.length ? Math.round(words[words.length - 1].end * 1000) : 0;
}

/**
 * How long a line stays before the cutscene moves on by itself. Voiced lines use the word timings plus a
 * short pause, so progress never waits for audio events (blocked autoplay or a missing file change nothing).
 */
export function lineDurationMs(text, words, pauseMs = 900) {
  return words.length ? spokenMs(words) + pauseMs : readingTimeMs(text);
}

/** A word that ends a sentence, also inside quotation marks. */
const SENTENCE_END = /[.!?…:][“”"’»)]*$/;

/** For every word the number of its sentence, counted from 0. */
export function sentenceNumbers(words) {
  let number = 0;
  return words.map((word) => (SENTENCE_END.test(word) ? number++ : number));
}

/** The pace of words without a recording: longer words take longer, and a short sentence gets a moment before it. */
export const PACE = { wordMs: 75, letterMs: 33, commaMs: 150, stopMs: 330, punchMs: 650, punchWords: 3 };

/** When each word starts and ends, in ms from the start of the line. */
export function revealTimes(words, pace = PACE) {
  const sentence = sentenceNumbers(words);
  const lengthOf = (number) => sentence.filter((value) => value === number).length;
  let at = 0;
  return words.map((word, i) => {
    const start = at;
    const end = start + pace.wordMs + pace.letterMs * word.length;
    const last = sentence[i + 1] !== sentence[i];
    at = end + (last ? (lengthOf(sentence[i + 1]) <= pace.punchWords ? pace.punchMs : pace.stopMs) : /[,;–]$/.test(word) ? pace.commaMs : 0);
    return { start, end };
  });
}
