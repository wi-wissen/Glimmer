/**
 * What the figures feel while a line is spoken. `moods.json` holds the moods of a line, sentence by sentence:
 *
 *     "accuse, flick surprised | , flick caught"
 *
 * `|` separates the sentences (`sentenceNumbers`). A mood alone belongs to the speaker, one with a name in front to a
 * listener. A mood lasts until the line gives the same figure another one. Where German and English divide a line into
 * different sentences, it has one text per language. The moods of a figure are poses: `poses.js`, Flick's in `flick.js`.
 */
import script from './moods.json' with { type: 'json' };

/** Both voices of the ship move the same figure. */
export const actorOf = (speaker) => (speaker === 'small-voice' ? 'ship' : speaker);

/** The moods of every sentence of a line: `[{ pip: 'accuse', flick: 'surprised' }, …]`, or [] for a line without any. */
export function moodsOf({ id, speaker }, lang) {
  const text = script[id]?.[lang] ?? script[id];
  if (!text) return [];
  let now = {};
  return text.split('|').map((sentence) => {
    for (const entry of sentence.split(',')) {
      const [mood, listener = null] = entry.trim().split(' ').reverse();
      if (mood) now = { ...now, [listener ?? actorOf(speaker)]: mood };
    }
    return now;
  });
}

/** Everyone who speaks or reacts in these lines. */
export const companyOf = (lines) => [...new Set(lines.flatMap(line => [line.speaker, ...moodsOf(line, 'de').flatMap(Object.keys)]))];

/** The moods while word `active` of a line is spoken. `sentences`: the sentence of each word. */
export function moodsAt(moods, sentences, active) {
  const word = Math.min(Math.max(active, 0), sentences.length - 1);
  return moods[Math.min(sentences[word] ?? 0, moods.length - 1)] ?? calm;
}
const calm = {};

/** The lines with moods, for the tests. */
export const scripted = Object.keys(script);
