import { describe, it, expect } from 'vitest';
import { distance, isTuned, closeness, normalizeConfig, waveform, wavePath, DEFAULTS } from '../../../src/engine/minigames/tuning.js';
import { rng } from '../../../src/engine/minigames/conduits.js';

const target = { pitch: 0.5, warmth: 0.3, volume: 0.8 };

describe('tuning', () => {
  it('measures the largest slider distance', () => {
    expect(distance(target, target)).toBe(0);
    expect(distance({ ...target, warmth: 0.5 }, target)).toBeCloseTo(0.2);
  });
  it('accepts values within the tolerance', () => {
    expect(isTuned({ pitch: 0.55, warmth: 0.26, volume: 0.84 }, target, 0.06)).toBe(true);
    expect(isTuned({ pitch: 0.6, warmth: 0.3, volume: 0.8 }, target, 0.06)).toBe(false);
    expect(isTuned({ pitch: 0.56, warmth: 0.3, volume: 0.8 }, target, 0.06)).toBe(true);
  });
  it('maps closeness to 0…1', () => {
    expect(closeness(target, target)).toBe(1);
    expect(closeness({ pitch: 1, warmth: 1, volume: 0 }, target)).toBe(0);
  });
  it('raises the meter for every slider moved towards its target, not only the worst one', () => {
    const off = { pitch: 0.9, warmth: 0.6, volume: 0.8 };
    expect(closeness({ ...off, warmth: 0.4 }, target)).toBeGreaterThan(closeness(off, target));
  });
  it('makes every slider visible: a step beyond the tolerance changes the curve clearly', () => {
    const gap = (a, b) => Math.max(...waveform(a).map((p, i) => Math.abs(p.y - waveform(b)[i].y)));
    for (const t of [{ pitch: 0.2, warmth: 0.2, volume: 0.3 }, target, { pitch: 0.8, warmth: 0.8, volume: 0.6 }]) {
      for (const p of ['pitch', 'warmth', 'volume']) {
        const step = { ...t, [p]: t[p] + DEFAULTS.tolerance + 0.02 };
        // Relative to the curve's height, as the player sees it.
        expect(gap(t, step) / (0.15 + 0.85 * t.volume), p).toBeGreaterThan(0.04);
      }
    }
  });
  it('counts curves that look the same as solved', () => {
    const gap = (a, b) => Math.max(...waveform(a).map((p, i) => Math.abs(p.y - waveform(b)[i].y)));
    const r = rng(7);
    for (let k = 0; k < 400; k++) {
      const t = { pitch: 0.15 + r() * 0.7, warmth: 0.15 + r() * 0.7, volume: 0.15 + r() * 0.7 };
      const p = { pitch: t.pitch + (r() - 0.5) * 0.3, warmth: t.warmth + (r() - 0.5) * 0.3, volume: t.volume + (r() - 0.5) * 0.3 };
      if (gap(p, t) < 0.04) expect(isTuned(p, t)).toBe(true);
    }
  });
  it('fills an empty config and never starts tuned', () => {
    for (let s = 1; s < 50; s++) {
      const cfg = normalizeConfig({}, rng(s));
      expect(cfg.tolerance).toBe(DEFAULTS.tolerance);
      expect(isTuned(cfg.start, cfg.target, cfg.tolerance)).toBe(false);
      for (const v of [...Object.values(cfg.start), ...Object.values(cfg.target)]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
  it('keeps given values and clamps the tolerance', () => {
    const cfg = normalizeConfig({ target, tolerance: 5, start: { pitch: 0, warmth: 0, volume: 0 } });
    expect(cfg.target).toEqual(target);
    expect(cfg.tolerance).toBe(0.2);
    expect(cfg.start).toEqual({ pitch: 0, warmth: 0, volume: 0 });
  });
  it('draws different waves for different settings', () => {
    const a = waveform(target, 50), b = waveform({ ...target, pitch: 0.9 }, 50);
    expect(a).toHaveLength(50);
    expect(a.every((p) => Math.abs(p.y) <= 1)).toBe(true);
    expect(a).not.toEqual(b);
    const quiet = Math.max(...waveform({ ...target, volume: 0 }).map((p) => Math.abs(p.y)));
    const loud = Math.max(...waveform({ ...target, volume: 1 }).map((p) => Math.abs(p.y)));
    expect(loud).toBeGreaterThan(quiet);
    expect(wavePath(a, 100, 40)).toMatch(/^M0\.0,/);
  });
});
