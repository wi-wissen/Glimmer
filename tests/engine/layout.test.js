import { describe, it, expect } from 'vitest';
import { roomLayout, stageLayout, SCENE_RATIO } from '../../src/engine/layout.js';

const sizes = [[1920, 1080], [1366, 768], [2560, 1440], [1440, 900], [1180, 820], [1200, 1000], [1920, 950], [2560, 1080], [800, 600]];

describe('room layout', () => {
  it('always fits into the window and keeps the scene at 16:9', () => {
    for (const coarse of [false, true]) {
      for (const [w, h] of sizes) {
        const l = roomLayout(w, h, { coarse });
        expect(l.stageW).toBeLessThanOrEqual(w);
        expect(l.stageH).toBeLessThanOrEqual(h);
        expect(Math.abs(l.sceneW / l.sceneH - SCENE_RATIO)).toBeLessThan(0.01);
        expect(l.fontPx).toBeGreaterThanOrEqual(10);
      }
    }
  });
  it('puts the bar below on 16:9 and taller windows', () => {
    for (const [w, h] of [[1920, 1080], [1366, 768], [2560, 1440], [1440, 900], [1180, 820], [1200, 1000]]) {
      expect(roomLayout(w, h).mode).toBe('bottom');
    }
  });
  it('puts the bar on the side when the window is wider', () => {
    const l = roomLayout(2560, 1080);
    expect(l.mode).toBe('side');
    expect(l.sceneH).toBe(1080);
    expect(roomLayout(1920, 950).mode).toBe('side');
  });
  it('fills the full width or height (no needless margins)', () => {
    const full = roomLayout(1440, 900);
    expect(full.stageH).toBe(900);
    const tall = roomLayout(1200, 1000);
    expect(tall.sceneW).toBe(1200);
    expect(tall.barH).toBeGreaterThan(0);
    const hd = roomLayout(1920, 1080);
    expect(hd.stageH).toBeGreaterThanOrEqual(1079);
  });
  it('gives touch screens a taller bar', () => {
    expect(roomLayout(1180, 820, { coarse: true }).barH).toBeGreaterThanOrEqual(124);
  });
  it('letterboxes the other screens at 16:9', () => {
    expect(stageLayout(1920, 1200)).toMatchObject({ stageW: 1920, stageH: 1080 });
    expect(stageLayout(2560, 1080).stageW).toBe(1920);
  });
});

describe('room layout with a croppable top strip', () => {
  it('fills the full width when enough of the top may be cut off', () => {
    const l = roomLayout(1366, 768, { cropTop: 0.2 });
    expect(l.mode).toBe('bottom');
    expect(l.sceneW).toBe(1366);
    expect(l.offsetY).toBeGreaterThan(0);
    expect(l.offsetY).toBeLessThanOrEqual(0.2 * l.imgH + 1);
    expect(l.stageH).toBeLessThanOrEqual(768);
  });
  it('keeps black margins rather than cutting into items', () => {
    const l = roomLayout(1366, 768, { cropTop: 0 });
    expect(l.offsetY).toBe(0);
    expect(l.sceneW).toBeLessThan(1366);
  });
});
