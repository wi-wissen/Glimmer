/**
 * The moods of the figures drawn by SceneFigure.vue: pure numbers, in pixels of the painting and in degrees.
 * A mood names only what differs from `rest`. Flick has his own joints and poses in flick.js.
 *
 * x, y, turn, size: the head, or all of Pip and the horn. gx, gy: where the eye looks. pupil, iris: their size.
 * lid, low: how far the eye is covered from above and below (0–1), slant tilts the lids towards the card.
 */
const eye = { gx: 0, gy: 0, pupil: 1, iris: 1, lid: 0, low: 0, slant: 0 };

const figures = {
  // `smile` bends the three lights of the mouth, `open` makes them taller. Drawn for Pip at the left of the card.
  pip: {
    rest: { x: 0, y: 0, turn: 0, size: 1, ...eye, gx: 20, gy: -6, smile: 0, open: 1 },
    listen: { turn: 3, gx: 36, gy: -20, smile: .3 },
    happy: { y: -26, turn: -5, low: .34, pupil: 1.2, smile: 1.5 },
    warm: { y: 10, turn: 4, gx: 36, gy: 2, pupil: 1.35, lid: .14, low: .2, smile: .9 },
    proud: { y: -24, turn: -9, gy: -18, lid: .22, low: .28, smile: 1.1 },
    earnest: { y: -4, turn: 2, gx: 26, pupil: .9, lid: .16, slant: 3, smile: .1 },
    thinking: { x: -10, turn: -10, gx: -14, gy: -44, pupil: .85, lid: .26, smile: -.5 },
    surprised: { x: -14, y: -34, turn: -4, size: 1.04, pupil: .55, iris: 1.12, smile: -.9, open: 1.5 },
    shocked: { x: -52, y: -48, turn: -13, size: 1.08, pupil: .34, iris: 1.22, smile: -1.4, open: 2 },
    suspicious: { x: -4, y: 8, turn: 6, gx: 44, pupil: .86, lid: .28, low: .32, slant: 5, smile: .4 },
    accuse: { x: -44, y: 4, turn: 11, size: 1.09, gx: 50, pupil: .8, lid: .26, low: .34, slant: 7, smile: -.2 },
    sheepish: { x: -26, y: 12, turn: -7, gx: -36, gy: 26, pupil: .82, lid: .24, slant: -10, smile: -.3 },
    // Something lies further down in the picture.
    peek: { x: -26, y: -16, turn: 10, gx: 54, gy: 38, pupil: .74, lid: .28, slant: 6, smile: -.4 },
  },
  // `left` and `right` raise the hand with the pen and the one with the card.
  register: {
    rest: { x: 0, y: 0, turn: 0, size: 1, ...eye, left: 0, right: 0 },
    listen: { gx: -30, gy: 16 },
    happy: { y: -12, turn: 5, pupil: 1.2, low: .36, left: 14, right: 12 },
    warm: { y: 4, turn: 6, gy: 6, pupil: 1.3, lid: .2, low: .3, right: 6 },
    proud: { y: -14, turn: -7, gy: -14, lid: .26, low: .3, right: 18 },
    thinking: { turn: -9, gx: -26, gy: -40, pupil: .9, lid: .22, left: 16 },
    surprised: { y: -18, turn: -3, pupil: .5, iris: 1.12, left: 20, right: 18 },
    earnest: { y: 4, turn: 2, pupil: 1, lid: .28, low: .16, slant: 3, right: 8 },
    sheepish: { y: 8, turn: 10, gx: 40, gy: 34, pupil: .95, lid: .28, slant: -11, left: -8, right: -12 },
  },
  // Two lights for eyes: `open` and `wide` are their height and width, `odd` closes one more than the other, `slant`
  // tilts both inwards. `smile` bends the mouth (below 0 downwards), `mouth` is its width, `leaves` raises both leaves.
  ranke: {
    rest: { x: 0, y: 0, turn: 0, size: 1, gx: 0, gy: 0, open: 1, wide: 1, odd: 0, slant: 0, smile: 1, mouth: 1, leaves: 0 },
    listen: { gx: -30, gy: 16, turn: -2 },
    happy: { y: -10, turn: 4, open: .62, wide: 1.14, smile: 1.7, mouth: 1.2, leaves: 13 },
    dreamy: { turn: 9, gx: 12, gy: -16, open: .34, wide: 1.12, smile: 1.1, leaves: 6 },
    thinking: { turn: -10, gx: -22, gy: -34, open: .82, odd: .16, smile: .3, mouth: .7, leaves: -5 },
    surprised: { y: -14, turn: -3, open: 1.28, wide: 1.08, smile: 1.2, mouth: .42, leaves: 17 },
    worried: { y: 6, turn: 7, gy: 14, open: .8, slant: -16, smile: -.8, mouth: .75, leaves: -11 },
    earnest: { gy: 4, open: .72, slant: 9, smile: .2, mouth: .9, leaves: -3 },
    wry: { turn: -7, gx: 18, open: .6, odd: .24, smile: 1.2, mouth: .8, leaves: 5 },
  },
  // The ship has no face: its horn acts with posture (`bend`, `wide`, `tall`) and with the light in its bell. Whoever
  // droops also steps back (`x`), so the bell never sinks behind the card. `pale` turns the bars violet.
  horn: {
    rest: { x: 0, y: 0, turn: 0, bend: 0, wide: 1, tall: 1, light: .55, bars: 1, pale: 0 },
    listen: { x: -30, turn: 2, light: .3, bars: .74 },
    warm: { x: -20, turn: 2, tall: 1.02, light: .85, bars: 1.12 },
    proud: { x: -10, turn: -4, wide: 1.02, tall: 1.07, light: .85, bars: 1.15 },
    earnest: { tall: 1.03, light: .5, bars: .95 },
    thinking: { turn: -7, bend: -4, light: .35, bars: .8 },
    startled: { turn: -9, bend: -5, wide: .92, tall: 1.13, light: 1, bars: 1.5, pale: .5 },
    sheepish: { x: -110, turn: 7, bend: 3, wide: 1.02, tall: .92, light: .35, bars: .72, pale: .25 },
    away: { turn: -15, bend: -9, wide: .9, tall: .98, light: .25, bars: .62, pale: .2 },
    small: { x: -200, turn: 12, bend: 5, wide: .97, tall: .82, light: .16, bars: .5, pale: .6 },
    afraid: { x: -80, turn: 3, bend: 3, wide: .94, tall: .9, light: .3, bars: .66, pale: .85 },
    relieved: { x: -10, turn: -2, bend: -3, wide: 1.03, tall: 1.05, light: .95, bars: 1.2 },
  },
};

/** The part of a painting that a guest shows beside the card: x, y, width, height. */
export const cutouts = { horn: [50, 100, 905, 1420], pip: [285, 155, 960, 730] };

export const poses = Object.fromEntries(Object.entries(figures).map(([id, { rest, ...moods }]) => [
  id, Object.fromEntries([['neutral', rest], ...Object.entries(moods).map(([mood, values]) => [mood, { ...rest, ...values }])]),
]));
