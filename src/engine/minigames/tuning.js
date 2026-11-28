/**
 * "Tune the frequency": three sliders (pitch, warmth, volume, each 0…1) shape a waveform; the player matches
 * a target waveform. Solved when every slider is within the tolerance of the target.
 */
export const PARAMS = ['pitch', 'warmth', 'volume'];
export const DEFAULTS = { tolerance: 0.06 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function randomParams(rand) {
  return Object.fromEntries(PARAMS.map((p) => [p, Math.round((0.15 + rand() * 0.7) * 100) / 100]));
}

/** Largest distance of a single slider from its target (0…1). */
export function distance(params, target) {
  return Math.max(...PARAMS.map((p) => Math.abs((params[p] ?? 0) - (target[p] ?? 0))));
}

export function isTuned(params, target, tolerance = DEFAULTS.tolerance) {
  return distance(params, target) <= tolerance + 1e-9;
}

/** 0…1 for a match meter: 1 = on target, 0 = half the slider range away or more. */
export function closeness(params, target) {
  return clamp01(1 - distance(params, target) / 0.5);
}

/**
 * room.json minigame.config → { target, start, tolerance }. Missing values are chosen at random; the start
 * is always clearly off target, so the puzzle never begins solved.
 */
export function normalizeConfig(config = {}, rand = Math.random) {
  const tolerance = isNum(config.tolerance) ? Math.min(0.2, Math.max(0.02, config.tolerance)) : DEFAULTS.tolerance;
  const given = config.target && typeof config.target === 'object' ? config.target : {};
  const fallback = randomParams(rand);
  const target = Object.fromEntries(PARAMS.map((p) => [p, isNum(given[p]) ? clamp01(given[p]) : fallback[p]]));
  const startGiven = config.start && typeof config.start === 'object' ? config.start : {};
  const start = Object.fromEntries(PARAMS.map((p) => {
    if (isNum(startGiven[p])) return [p, clamp01(startGiven[p])];
    // At least 0.25 away from the target, on the side with more room.
    const t = target[p];
    const away = 0.25 + rand() * 0.2;
    return [p, Math.round(clamp01(t > 0.5 ? t - away : t + away) * 100) / 100];
  }));
  if (isTuned(start, target, tolerance)) start.pitch = target.pitch > 0.5 ? 0 : 1;
  return { target, start, tolerance };
}

/**
 * Sample the waveform at n points over x = 0…1 → y in −1…1.
 * pitch: 1…5 cycles; warmth: 0 = harsh (odd harmonics), 1 = pure sine; volume: amplitude 0.15…1.
 */
export function waveform(params, n = 160) {
  const cycles = 1 + 4 * clamp01(params.pitch ?? 0);
  const harsh = 1 - clamp01(params.warmth ?? 0);
  const amp = 0.15 + 0.85 * clamp01(params.volume ?? 0);
  const norm = 1 + harsh * (1 / 3 + 1 / 5);
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const th = 2 * Math.PI * cycles * x;
    const y = (Math.sin(th) + harsh * (Math.sin(3 * th) / 3 + Math.sin(5 * th) / 5)) / norm;
    out.push({ x, y: amp * y });
  }
  return out;
}

/** SVG path for a waveform inside a w×h box. */
export function wavePath(points, w, h) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${(p.x * w).toFixed(1)},${(h / 2 - p.y * h * 0.45).toFixed(1)}`).join(' ');
}
