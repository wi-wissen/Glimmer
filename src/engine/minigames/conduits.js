/**
 * "Connect the conduits": a grid of tiles, each with openings to some of its four sides. The player rotates
 * tiles until a path runs from the source (entering the left edge of the grid) to the target (leaving the
 * right edge). Openings are a bitmask: N = 1, E = 2, S = 4, W = 8.
 */
export const N = 1, E = 2, S = 4, W = 8;
const DIRS = [
  { bit: N, dr: -1, dc: 0, opp: S },
  { bit: E, dr: 0, dc: 1, opp: W },
  { bit: S, dr: 1, dc: 0, opp: N },
  { bit: W, dr: 0, dc: -1, opp: E },
];

export const DEFAULTS = { rows: 4, cols: 6, seed: null };
export const LIMITS = { rows: [3, 7], cols: [3, 9] };

/** Rotate a tile mask clockwise by `turns` quarter turns. */
export function rotateMask(mask, turns = 1) {
  let m = mask & 15;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

/** Small deterministic random generator (mulberry32), so tests and seeded puzzles repeat. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clampInt = (v, [lo, hi], d) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** room.json minigame.config → safe settings (empty config gives the defaults). */
export function normalizeConfig(config = {}) {
  const rows = clampInt(config.rows, LIMITS.rows, DEFAULTS.rows);
  const cols = clampInt(config.cols, LIMITS.cols, DEFAULTS.cols);
  const seed = Number.isInteger(config.seed) ? config.seed : null;
  const source = clampInt(config.source, [0, rows - 1], null);
  const target = clampInt(config.target, [0, rows - 1], null);
  return { rows, cols, seed, source, target };
}

/** Cells reached from the source, following openings that match on both sides. */
export function poweredCells(grid) {
  const { rows, cols, tiles, source } = grid;
  const seen = new Set();
  if (!(tiles[source][0] & W)) return seen;
  const stack = [[source, 0]];
  seen.add(`${source},0`);
  while (stack.length) {
    const [r, c] = stack.pop();
    for (const d of DIRS) {
      if (!(tiles[r][c] & d.bit)) continue;
      const rr = r + d.dr, cc = c + d.dc;
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
      if (!(tiles[rr][cc] & d.opp) || seen.has(`${rr},${cc}`)) continue;
      seen.add(`${rr},${cc}`);
      stack.push([rr, cc]);
    }
  }
  return seen;
}

export function isSolved(grid) {
  const { cols, tiles, target } = grid;
  return Boolean(tiles[target][cols - 1] & E) && poweredCells(grid).has(`${target},${cols - 1}`);
}

/** A new grid with one tile turned clockwise (grids are treated as immutable). */
export function rotateTile(grid, r, c) {
  const tiles = grid.tiles.map((row) => row.slice());
  tiles[r][c] = rotateMask(tiles[r][c], 1);
  return { ...grid, tiles };
}

/** Random self-avoiding path from (sr, 0) to (tr, cols-1), via depth-first search with random order. */
function randomPath(rows, cols, sr, tr, rand) {
  const seen = new Set();
  const path = [];
  const walk = (r, c) => {
    seen.add(`${r},${c}`);
    path.push([r, c]);
    if (r === tr && c === cols - 1) return true;
    const dirs = DIRS.map((d) => ({ d, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.d);
    // Lean towards the target side, so the path wanders a bit but does not fill the whole grid.
    if (rand() < 0.45) dirs.sort((a, b) => (b === DIRS[1]) - (a === DIRS[1]));
    for (const d of dirs) {
      const rr = r + d.dr, cc = c + d.dc;
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols || seen.has(`${rr},${cc}`)) continue;
      if (walk(rr, cc)) return true;
    }
    path.pop();
    return false;
  };
  walk(sr, 0);
  return path;
}

const FILLERS = [N | S, N | E, N | E | S, N | E];

/**
 * A solvable puzzle: a random path is laid out first (its tiles get exactly the openings the path needs),
 * the other cells get random tiles, then every tile is turned randomly. Turning the path tiles back solves
 * it, so the start is always solvable; a start that happens to be solved already is scrambled again.
 */
export function generate(config = {}, rand = null) {
  const cfg = normalizeConfig(config);
  const random = rand ?? (cfg.seed != null ? rng(cfg.seed) : Math.random);
  const { rows, cols } = cfg;
  const source = cfg.source ?? Math.floor(random() * rows);
  const target = cfg.target ?? Math.floor(random() * rows);
  const tiles = Array.from({ length: rows }, () => Array.from({ length: cols }, () => FILLERS[Math.floor(random() * FILLERS.length)]));
  const path = randomPath(rows, cols, source, target, random);
  const dirTo = ([r, c], [rr, cc]) => DIRS.find((d) => d.dr === rr - r && d.dc === cc - c);
  path.forEach((cell, i) => {
    let mask = 0;
    mask |= i === 0 ? W : dirTo(cell, path[i - 1]).bit;
    mask |= i === path.length - 1 ? E : dirTo(cell, path[i + 1]).bit;
    tiles[cell[0]][cell[1]] = mask;
  });
  const solution = tiles.map((row) => row.slice());
  let grid;
  for (let attempt = 0; attempt < 20; attempt++) {
    grid = { rows, cols, source, target, tiles: solution.map((row) => row.map((m) => rotateMask(m, Math.floor(random() * 4)))) };
    if (!isSolved(grid)) break;
  }
  if (isSolved(grid)) grid = rotateTile(grid, source, 0); // only possible for degenerate tiny grids
  return { ...grid, path, solution };
}
