/**
 * The generic hint helper. Behaviour is identical in every mission; the mission theme only decides
 * how it looks and sounds (Pip the drone, a magnifying glass, …).
 *
 * Levels: 0 = large area around the item (centre shifted, so the item is not dead centre),
 *         1 = tighter area, 2 = exactly on the item.
 */
export const HINT_LEVELS = 3;
export const DEFAULT_COOLDOWN_MS = 6000;

/**
 * Circle to highlight, in scene fractions (x and r relative to scene width, y relative to height).
 * @param {[number,number,number,number]} bbox item box in source pixels [x0, y0, x1, y1]
 * @param {{w:number,h:number}} size source image size
 */
export function hintCircle(bbox, size, level) {
  const [x0, y0, x1, y1] = bbox;
  const cx = (x0 + x1) / 2 / size.w, cy = (y0 + y1) / 2 / size.h;
  const lvl = Math.min(Math.max(level, 0), HINT_LEVELS - 1);
  const itemR = (Math.max(x1 - x0, y1 - y0) / size.w) * 0.75;
  const r = [0.2, 0.09, itemR][lvl];
  // Shift the centre towards the middle of the scene so the circle stays inside and does not give it away.
  const off = [0.08, 0.03, 0][lvl];
  const aspect = size.w / size.h;
  return { x: cx + off * Math.sign(0.5 - cx), y: cy + off * aspect * 0.35 * Math.sign(0.5 - cy), r, level: lvl };
}

/** Which item the helper points at: the one the player selected in the list, else the first unfound. */
export function hintTarget(itemIds, found, selectedId = null) {
  if (selectedId && itemIds.includes(selectedId) && !found.has(selectedId)) return selectedId;
  return itemIds.find((id) => !found.has(id)) ?? null;
}

/** Charge 0…1 of the helper after its last use. */
export function helperCharge(now, lastUsedAt, cooldownMs = DEFAULT_COOLDOWN_MS) {
  if (lastUsedAt == null) return 1;
  return Math.min(1, Math.max(0, (now - lastUsedAt) / cooldownMs));
}
