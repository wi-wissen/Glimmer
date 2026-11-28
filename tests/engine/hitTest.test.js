import { describe, it, expect } from 'vitest';
import { maskHit, findHit } from '../../src/engine/hitTest.js';

/** 100×50 mask with a filled rectangle [x0, y0, x1, y1] (inclusive). */
function rectMask([x0, y0, x1, y1], w = 100, h = 50) {
  const data = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) data[y * w + x] = 255;
  return { w, h, data };
}

describe('hit testing', () => {
  const mask = rectMask([40, 20, 49, 29]);
  it('hits inside the mask and misses outside', () => {
    expect(maskHit(mask, 0.45, 0.5)).toBe(true);
    expect(maskHit(mask, 0.1, 0.1)).toBe(false);
  });
  it('accepts near misses within the tolerance', () => {
    expect(maskHit(mask, 0.52, 0.5, 0)).toBe(false);
    expect(maskHit(mask, 0.52, 0.5, 3)).toBe(true);
  });
  it('converts the tolerance from screen to mask pixels', () => {
    const items = [{ id: 'a', mask }];
    // Scene shown 200 px wide = 2 screen px per mask px: 6 screen px ≈ 3 mask px.
    expect(findHit(items, new Set(), 0.52, 0.5, { toleranceScreenPx: 6, sceneWidthPx: 200 })?.id).toBe('a');
    expect(findHit(items, new Set(), 0.52, 0.5, { toleranceScreenPx: 2, sceneWidthPx: 200 })).toBeNull();
  });
  it('skips found items and prefers exact hits over tolerance hits', () => {
    const a = { id: 'a', mask: rectMask([40, 20, 49, 29]) };
    const b = { id: 'b', mask: rectMask([51, 20, 60, 29]) };
    expect(findHit([a, b], new Set(), 0.515, 0.5, { toleranceScreenPx: 4, sceneWidthPx: 100 })?.id).toBe('b');
    expect(findHit([a, b], new Set(['a']), 0.45, 0.5, { toleranceScreenPx: 0, sceneWidthPx: 100 })).toBeNull();
  });
});
