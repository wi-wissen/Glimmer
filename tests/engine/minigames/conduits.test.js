import { describe, it, expect } from 'vitest';
import { N, E, S, W, rotateMask, rng, normalizeConfig, generate, isSolved, poweredCells, rotateTile, DEFAULTS } from '../../../src/engine/minigames/conduits.js';

describe('conduits', () => {
  it('rotates openings clockwise', () => {
    expect(rotateMask(N)).toBe(E);
    expect(rotateMask(W)).toBe(N);
    expect(rotateMask(N | E)).toBe(E | S);
    expect(rotateMask(N | S, 2)).toBe(N | S);
    expect(rotateMask(N, 4)).toBe(N);
    expect(rotateMask(N, -1)).toBe(W);
  });
  it('uses defaults for an empty config and clamps others', () => {
    expect(normalizeConfig({})).toMatchObject({ rows: DEFAULTS.rows, cols: DEFAULTS.cols });
    expect(normalizeConfig({ rows: 99, cols: 1 })).toMatchObject({ rows: 7, cols: 3 });
    expect(normalizeConfig({ rows: 'x' }).rows).toBe(DEFAULTS.rows);
  });
  it('checks connectivity from source to target', () => {
    const straight = { rows: 1, cols: 3, source: 0, target: 0, tiles: [[W | E, W | E, W | E]] };
    expect(isSolved(straight)).toBe(true);
    const broken = rotateTile(straight, 0, 1);
    expect(isSolved(broken)).toBe(false);
    expect(poweredCells(broken).size).toBe(1);
    // the input grid is not changed
    expect(isSolved(straight)).toBe(true);
    const noEntry = { rows: 1, cols: 2, source: 0, target: 0, tiles: [[N | E, W | E]] };
    expect(poweredCells(noEntry).size).toBe(0);
  });
  it('generates solvable, unsolved starts', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = generate({ seed, rows: 3 + (seed % 4), cols: 3 + (seed % 6) });
      expect(isSolved(g)).toBe(false);
      expect(isSolved({ ...g, tiles: g.solution })).toBe(true);
      // every tile of the start is a rotation of its solution tile
      g.tiles.forEach((row, r) => row.forEach((m, c) => {
        expect([0, 1, 2, 3].map((k) => rotateMask(g.solution[r][c], k))).toContain(m);
      }));
      expect(g.path[0]).toEqual([g.source, 0]);
      expect(g.path.at(-1)).toEqual([g.target, g.cols - 1]);
    }
  });
  it('repeats with the same seed', () => {
    expect(generate({ seed: 7 }).tiles).toEqual(generate({ seed: 7 }).tiles);
    expect(generate({ seed: 7, source: 1, target: 2 })).toMatchObject({ source: 1, target: 2 });
  });
  it('is solvable by turning tiles', () => {
    let g = generate({ seed: 3 });
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      let k = 0;
      while (g.tiles[r][c] !== g.solution[r][c] && k++ < 4) g = rotateTile(g, r, c);
    }
    expect(isSolved(g)).toBe(true);
  });
  it('has a deterministic random generator', () => {
    const a = rng(1), b = rng(1);
    expect([a(), a()]).toEqual([b(), b()]);
  });
});
