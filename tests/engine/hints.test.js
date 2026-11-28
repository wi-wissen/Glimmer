import { describe, it, expect } from 'vitest';
import { hintCircle, hintTarget, helperCharge } from '../../src/engine/hints.js';

const size = { w: 2752, h: 1536 };

describe('hint helper', () => {
  it('narrows down from level 0 to 2', () => {
    const bbox = [1071, 1083, 1209, 1176];
    const [a, b, c] = [0, 1, 2].map((l) => hintCircle(bbox, size, l));
    expect(a.r).toBeGreaterThan(b.r);
    expect(b.r).toBeGreaterThan(c.r);
    // Level 2 is centred exactly on the item.
    expect(c.x).toBeCloseTo((1071 + 1209) / 2 / size.w);
    expect(c.y).toBeCloseTo((1083 + 1176) / 2 / size.h);
  });
  it('shifts wide circles towards the scene centre so the item is not dead centre', () => {
    const left = hintCircle([100, 700, 200, 800], size, 0);
    const cx = 150 / size.w;
    expect(left.x).toBeGreaterThan(cx);
  });
  it('clamps the level', () => {
    expect(hintCircle([0, 0, 10, 10], size, 7).level).toBe(2);
    expect(hintCircle([0, 0, 10, 10], size, -1).level).toBe(0);
  });
  it('targets the selected item, else the first unfound one', () => {
    const ids = ['a', 'b', 'c'];
    expect(hintTarget(ids, new Set(['a']))).toBe('b');
    expect(hintTarget(ids, new Set(['a']), 'c')).toBe('c');
    expect(hintTarget(ids, new Set(['a', 'c']), 'c')).toBe('b');
    expect(hintTarget(ids, new Set(ids))).toBeNull();
  });
  it('recharges linearly', () => {
    expect(helperCharge(1000, null)).toBe(1);
    expect(helperCharge(4000, 1000, 6000)).toBeCloseTo(0.5);
    expect(helperCharge(99999, 1000, 6000)).toBe(1);
  });
});
