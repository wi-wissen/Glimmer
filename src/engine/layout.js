/**
 * Layout of the room screen: the 16:9 scene as large as the window allows, with the item bar directly at
 * one of its edges. The bar goes below the scene, unless the window is so wide that a bar on the side leaves
 * a larger scene. All game sizes are in em of one font size, derived from the scene width.
 */

export const SCENE_RATIO = 16 / 9;
/** Scene width in em: the font size is sceneWidth / EM_PER_SCENE. */
export const EM_PER_SCENE = 82;
export const MIN_FONT_PX = 10;
/** Bar thickness in em (below: height, side: width), and in px on touch screens (two rows of 44 px targets). */
export const BAR_EM = { bottom: 8, side: 16 };
export const BAR_TOUCH_PX = { bottom: 124, side: 220 };
/** Spare room may widen the bar up to this factor before black margins appear. */
export const BAR_GROW = 1.35;

const fontFor = (sceneW) => Math.max(MIN_FONT_PX, sceneW / EM_PER_SCENE);

function barBase(mode, sceneW, coarse) {
  const em = BAR_EM[mode] * fontFor(sceneW);
  return coarse ? Math.max(em, BAR_TOUCH_PX[mode]) : em;
}

/** Largest scene width for a bar in `mode`; a few fixed-point steps (the bar depends on the scene size). */
function fitScene(mode, w, h, coarse) {
  let sceneW = Math.min(w, h * SCENE_RATIO);
  for (let i = 0; i < 30; i++) {
    const bar = barBase(mode, sceneW, coarse);
    const next = mode === 'bottom'
      ? Math.min(w, (h - bar) * SCENE_RATIO)
      : Math.min(w - bar, h * SCENE_RATIO);
    if (Math.abs(next - sceneW) < 0.01) { sceneW = next; break; }
    sceneW = next;
  }
  return Math.max(0, sceneW);
}

/**
 * @param {number} w window width in px
 * @param {number} h window height in px
 * @param {{coarse?: boolean, crop?: {top?:number, bottom?:number, left?:number, right?:number}}} [opts]
 *   coarse: touch screen (bigger tap targets); crop: fractions of the picture at each edge that hold no item
 *   and may be cut off, so the picture can fill the window instead of leaving black margins
 */
export function roomLayout(w, h, { coarse = false, crop = {} } = {}) {
  const c = (k) => Math.max(0, Math.min(0.2, crop[k] ?? 0));
  const cx = c('left') + c('right'), cy = c('top') + c('bottom');
  const fit = (mode) => {
    let vw = Math.min(w, h * SCENE_RATIO), res;
    for (let i = 0; i < 20; i++) {
      const base = barBase(mode, vw, coarse);
      const view = mode === 'bottom' ? { w, h: h - base } : { w: w - base, h };
      const imgW = Math.max(0, Math.min(view.w / (1 - cx), (view.h * SCENE_RATIO) / (1 - cy)));
      const imgH = imgW / SCENE_RATIO;
      const next = Math.min(imgW, view.w);
      res = { base, imgW, imgH, vw: next, vh: Math.min(imgH, view.h) };
      if (Math.abs(next - vw) < 0.01) break;
      vw = next;
    }
    return res;
  };
  const b = fit('bottom'), sd = fit('side');
  // Larger picture wins (objects are bigger); the bar below is preferred on a tie.
  const mode = sd.imgW > b.imgW * 1.01 ? 'side' : 'bottom';
  const r = mode === 'side' ? sd : b;
  const imgW = Math.floor(r.imgW), imgH = Math.floor(r.imgW / SCENE_RATIO);
  const sceneW = Math.floor(r.vw), sceneH = Math.floor(r.vh);
  const share = (a, total) => (total ? a / total : 0.5);
  const offsetX = Math.round((imgW - sceneW) * share(c('left'), cx));
  const offsetY = Math.round((imgH - sceneH) * share(c('top'), cy));
  const fontPx = fontFor(Math.min(sceneW, sceneH * SCENE_RATIO));
  const base = barBase(mode, sceneW, coarse);
  if (mode === 'bottom') {
    const barH = Math.floor(Math.min(base * BAR_GROW, Math.max(base, h - sceneH)));
    return { mode, sceneW, sceneH, imgW, imgH, offsetX, offsetY, barW: sceneW, barH, stageW: sceneW, stageH: sceneH + barH, fontPx };
  }
  const barW = Math.floor(Math.min(base * BAR_GROW, Math.max(base, w - sceneW)));
  return { mode, sceneW, sceneH, imgW, imgH, offsetX, offsetY, barW, barH: sceneH, stageW: sceneW + barW, stageH: sceneH, fontPx };
}

/** The other screens: the largest 16:9 stage in the window. */
export function stageLayout(w, h) {
  const stageW = Math.floor(Math.min(w, h * SCENE_RATIO));
  return { stageW, stageH: Math.floor(stageW / SCENE_RATIO), fontPx: fontFor(stageW) };
}
