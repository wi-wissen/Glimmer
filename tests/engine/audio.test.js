import { describe, it, expect } from 'vitest';
import { PAUSE_RANGES, DUCK_FACTOR, pauseMs, nextTrack, gain, mix, fadeValue } from '../../src/engine/audio.js';

describe('audio rules', () => {
  it('keeps pauses inside the range of each setting', () => {
    for (const [k, [lo, hi]] of Object.entries(PAUSE_RANGES)) {
      expect(pauseMs(k, () => 0)).toBe(lo * 1000);
      expect(pauseMs(k, () => 0.999999)).toBeLessThanOrEqual(hi * 1000);
      expect(pauseMs(k, () => 0.5)).toBe(((lo + hi) / 2) * 1000);
    }
    expect(PAUSE_RANGES.off).toEqual([2, 4]);
    expect(PAUSE_RANGES.long).toEqual([150, 300]);
    expect(pauseMs('nonsense', () => 0)).toBe(PAUSE_RANGES.normal[0] * 1000);
  });
  it('never repeats a track immediately', () => {
    const tracks = ['a', 'b', 'c'];
    for (let i = 0; i < 50; i++) expect(nextTrack(tracks, 'b', Math.random)).not.toBe('b');
    expect(nextTrack(['solo'], 'solo')).toBe('solo');
    expect(nextTrack([], null)).toBeNull();
    expect(nextTrack(tracks, null, () => 0.999999)).toBe('c');
  });
  it('uses a squared volume curve', () => {
    expect(gain(0.5)).toBe(0.25);
    expect(gain(1)).toBe(1);
    expect(gain(2)).toBe(1);
    expect(gain(-1)).toBe(0);
    expect(gain(0.8, true)).toBe(0);
  });
  it('ducks music under voices and mutes everything', () => {
    const s = { music: 1, voice: 0.5, sfx: 1, muted: false };
    expect(mix(s).music).toBe(1);
    expect(mix(s, { voiceActive: true }).music).toBeCloseTo(DUCK_FACTOR);
    expect(mix(s).voice).toBe(0.25);
    expect(mix({ ...s, muted: true })).toEqual({ music: 0, voice: 0, sfx: 0 });
  });
  it('silences the music while a story line is shown', () => {
    const s = { music: 1, voice: 1, sfx: 1, muted: false };
    expect(mix(s, { storyActive: true }).music).toBe(0);
    expect(mix(s, { storyActive: true, voiceActive: true }).voice).toBe(1);
  });
  it('fades linearly', () => {
    expect(fadeValue(0, 1, 50, 100)).toBe(0.5);
    expect(fadeValue(0, 1, 200, 100)).toBe(1);
    expect(fadeValue(1, 0, 0, 0)).toBe(0);
  });
});
