import { describe, it, expect } from 'vitest';
import { parseWords, wordCues, activeWord, readingTimeMs, spokenMs, lineDurationMs, READING, sentenceNumbers, revealTimes, PACE } from '../../src/engine/subtitles.js';

const words = [
  { w: 'Fast', start: 0.3, end: 0.4 },
  { w: 'alles?', start: 0.48, end: 1.04 },
  { w: 'Ja.', start: 1.2, end: 1.6 },
];

describe('subtitles', () => {
  it('parses words.json and drops broken entries', () => {
    expect(parseWords(null)).toEqual([]);
    expect(parseWords([{ word: 'b', start: 1, end: 2 }, { w: 'a', start: 0, end: 0.5 }, { w: '', start: 0, end: 1 }, { w: 'x', start: 'no', end: 1 }]))
      .toEqual([{ w: 'a', start: 0, end: 0.5 }, { w: 'b', start: 1, end: 2 }]);
  });
  it('uses the line text with spoken timings when the words match', () => {
    const cues = wordCues('Fast alles? Ja!', words);
    expect(cues.map((c) => c.text)).toEqual(['Fast', 'alles?', 'Ja!']);
    expect(cues[2].start).toBe(1.2);
  });
  it('falls back to the spoken words when counts differ, and to plain text without timings', () => {
    expect(wordCues('Fast alles', words).map((c) => c.text)).toEqual(['Fast', 'alles?', 'Ja.']);
    expect(wordCues('Hallo Welt', [])).toEqual([{ text: 'Hallo', start: 0, end: 0 }, { text: 'Welt', start: 0, end: 0 }]);
  });
  it('finds the active word', () => {
    const cues = wordCues('a b c', words);
    expect(activeWord(cues, 0)).toBe(-1);
    expect(activeWord(cues, 0.5)).toBe(1);
    expect(activeWord(cues, 9)).toBe(2);
  });
  it('computes reading times within bounds', () => {
    expect(readingTimeMs('')).toBe(READING.minMs);
    expect(readingTimeMs('x'.repeat(5000))).toBe(READING.maxMs);
    expect(readingTimeMs('x'.repeat(100))).toBe(READING.baseMs + 100 * READING.perCharMs);
    expect(readingTimeMs('a'.repeat(120))).toBeGreaterThan(readingTimeMs('a'.repeat(60)));
  });
  it('uses word timings for voiced lines', () => {
    expect(spokenMs(words)).toBe(1600);
    expect(lineDurationMs('whatever', words, 500)).toBe(2100);
    expect(lineDurationMs('short text', [])).toBe(readingTimeMs('short text'));
  });
  it('numbers the sentences of a line, also behind quotation marks', () => {
    expect(sentenceNumbers('Hier steht: „Sehr geehrter Planet“. Das war … ach so.'.split(' '))).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
    expect(sentenceNumbers([])).toEqual([]);
  });
  it('gives longer words more time and pauses between sentences, longest before a short one', () => {
    const times = revealTimes('Ich hatte zu tun, ja. Siebzehn Hüte. Die sind heute alle für dich.'.split(' '));
    const gap = (i) => times[i + 1].start - times[i].end;
    expect(times[0]).toEqual({ start: 0, end: PACE.wordMs + 3 * PACE.letterMs });
    expect([gap(0), gap(3), gap(4), gap(6)]).toEqual([0, PACE.commaMs, PACE.punchMs, PACE.stopMs]);
  });
});
