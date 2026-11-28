/**
 * Hit testing against item masks. A mask is a single-channel bitmap (Uint8Array, 0 or 255) in its own
 * resolution; click positions come in as fractions (0…1) of the scene, so zoom and scaling do not matter.
 * The tolerance is given in screen pixels (a finger is less precise than a mouse) and converted to mask pixels.
 */

/** @param {{w:number,h:number,data:Uint8Array}} mask */
export function maskHit(mask, fx, fy, tolerancePx = 0) {
  const x = Math.floor(fx * mask.w), y = Math.floor(fy * mask.h);
  const t = Math.max(0, Math.round(tolerancePx));
  for (let dy = -t; dy <= t; dy++) {
    for (let dx = -t; dx <= t; dx++) {
      if (dx * dx + dy * dy > t * t) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < mask.w && yy < mask.h && mask.data[yy * mask.w + xx] > 127) return true;
    }
  }
  return false;
}

/**
 * First unfound item under the pointer. Exact hits win over tolerance hits, so two neighbouring items
 * cannot steal each other's clicks.
 * @param {Array<{id:string, mask:{w:number,h:number,data:Uint8Array}}>} items
 * @param {Set<string>} found
 * @param {number} sceneWidthPx rendered scene width on screen
 */
export function findHit(items, found, fx, fy, { toleranceScreenPx = 12, sceneWidthPx = 1280 } = {}) {
  const open = items.filter((it) => !found.has(it.id));
  const exact = open.find((it) => maskHit(it.mask, fx, fy, 0));
  if (exact) return exact;
  return open.find((it) => maskHit(it.mask, fx, fy, toleranceScreenPx * (it.mask.w / sceneWidthPx))) ?? null;
}
