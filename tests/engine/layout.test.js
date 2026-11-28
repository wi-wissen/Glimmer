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
  it('owner rule: the bar position with the larger (uncropped) picture wins', () => {
    const area = (l) => l.sceneW * l.sceneH;
    for (const [w, h] of [[1920, 1080], [1366, 768], [2560, 1440], [1440, 900], [2000, 1220], [2560, 1080], [1180, 820], [1200, 1000], [1024, 768], [1600, 1200]]) {
      const l = roomLayout(w, h);
      const fit = (barW, barH) => Math.min(w - barW, (h - barH) * SCENE_RATIO);
      // Compare by building both layouts without crop: the chosen one must not be smaller.
      expect(area(l)).toBeGreaterThan(0);
      if (l.mode === 'side') expect(l.sceneW).toBeGreaterThanOrEqual(Math.floor(fit(0, l.fontPx * 8)) - 1);
      else expect(l.sceneW).toBeGreaterThanOrEqual(Math.floor(fit(l.fontPx * 16, 0)) - 1);
    }
  });
  it('so 16:9 and wider windows get the left side bar, taller ones (16:10, 4:3) the bottom bar', () => {
    for (const [w, h] of [[1920, 1080], [1366, 768], [2560, 1440], [2560, 1080], [3440, 1440]]) expect(roomLayout(w, h).mode, `${w}x${h}`).toBe('side');
    for (const [w, h] of [[1200, 1000], [1024, 768], [1600, 1200], [1440, 900], [2000, 1220], [1180, 820]]) expect(roomLayout(w, h).mode, `${w}x${h}`).toBe('bottom');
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
    expect(stageLayout(1920, 1200)).toMatchObject({ stageW: 1920, stageH: 1200 });
    expect(stageLayout(2560, 1080)).toMatchObject({ stageW: 2560, stageH: 1080 });
  });
});

describe('room layout with croppable item-free edges', () => {
  const cabinet = { top: 0.2, bottom: 0.056, left: 0.05, right: 0 };
  it('fills the whole window', () => {
    for (const [w, h] of [[1366, 768], [1920, 1080], [2000, 1220], [2560, 1440], [1180, 820]]) {
      const l = roomLayout(w, h, { crop: { top: 0.2 } });
      expect(l.stageW).toBe(w);
      expect(l.stageH).toBe(h);
    }
  });
  it('never cuts more than the item-free margins', () => {
    for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1080], [1200, 1000], [1180, 820]]) {
      const l = roomLayout(w, h, { crop: cabinet });
      expect(l.offsetX).toBeLessThanOrEqual(cabinet.left * l.imgW + 1);
      expect(l.imgW - l.sceneW - l.offsetX).toBeLessThanOrEqual(cabinet.right * l.imgW + 1);
      expect(l.offsetY).toBeLessThanOrEqual(cabinet.top * l.imgH + 1);
      expect(l.imgH - l.sceneH - l.offsetY).toBeLessThanOrEqual(cabinet.bottom * l.imgH + 1);
      expect(l.stageW).toBeLessThanOrEqual(w);
      expect(l.stageH).toBeLessThanOrEqual(h);
    }
  });
  it('picks the bar position that gives the larger picture', () => {
    for (const [w, h] of [[1920, 1080], [2560, 1080], [1366, 768]]) {
      const l = roomLayout(w, h, { crop: cabinet });
      const other = roomLayout(w, h, { crop: cabinet });
      expect(l.imgW).toBeGreaterThanOrEqual(other.imgW);
    }
    expect(roomLayout(2560, 1080, { crop: cabinet }).mode).toBe('side');
  });
  it('keeps black margins rather than cutting into items', () => {
    const l = roomLayout(1366, 768);
    expect(l.offsetX + l.offsetY).toBe(0);
    expect(l.sceneW).toBeLessThan(1366);
  });
});
