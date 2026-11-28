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
 * @param {{coarse?: boolean}} [opts] coarse: touch screen (bigger tap targets)
 * @returns {{mode:'bottom'|'side', sceneW:number, sceneH:number, barW:number, barH:number, stageW:number, stageH:number, fontPx:number}}
 */
export function roomLayout(w, h, { coarse = false, cropTop = 0 } = {}) {
  const bottomW = fitScene('bottom', w, h, coarse);
  const sideW = fitScene('side', w, h, coarse);
  // The bar below is the default; the side only when it gives a clearly larger scene.
  const mode = sideW > bottomW * 1.01 ? 'side' : 'bottom';
  const sceneW = Math.floor(mode === 'side' ? sideW : bottomW);
  const sceneH = Math.floor(sceneW / SCENE_RATIO);
  const base = barBase(mode, sceneW, coarse);
  if (mode === 'bottom') {
    // Instead of black side margins, the picture may grow to the full width and lose a strip at the top,
    // but never more than `cropTop` (fraction of the picture height that holds no item).
    const crop = Math.max(0, Math.min(0.2, cropTop));
    const availH = h - base;
    const imgW = Math.floor(Math.min(w, (availH * SCENE_RATIO) / (1 - crop)));
    if (crop > 0 && imgW > sceneW + 1) {
      const imgH = Math.floor(imgW / SCENE_RATIO);
      const viewH = Math.min(imgH, Math.floor(availH));
      const barH = Math.floor(Math.min(base * BAR_GROW, Math.max(base, h - viewH)));
      return { mode, sceneW: imgW, sceneH: viewH, imgW, imgH, offsetY: imgH - viewH, barW: imgW, barH,
        stageW: imgW, stageH: viewH + barH, fontPx: fontFor(Math.min(imgW, availH * SCENE_RATIO)) };
    }
    const barH = Math.floor(Math.min(base * BAR_GROW, Math.max(base, h - sceneH)));
    return { mode, sceneW, sceneH, imgW: sceneW, imgH: sceneH, offsetY: 0, barW: sceneW, barH, stageW: sceneW, stageH: sceneH + barH, fontPx: fontFor(sceneW) };
  }
  const barW = Math.floor(Math.min(base * BAR_GROW, Math.max(base, w - sceneW)));
  return { mode, sceneW, sceneH, imgW: sceneW, imgH: sceneH, offsetY: 0, barW, barH: sceneH, stageW: sceneW + barW, stageH: sceneH, fontPx: fontFor(sceneW) };
}

/** The other screens: the largest 16:9 stage in the window. */
export function stageLayout(w, h) {
  const stageW = Math.floor(Math.min(w, h * SCENE_RATIO));
  return { stageW, stageH: Math.floor(stageW / SCENE_RATIO), fontPx: fontFor(stageW) };
}
