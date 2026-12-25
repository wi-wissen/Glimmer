/**
 * How Flick is put together: pure data for FlickFigure.vue and for the test that he covers no search item.
 * All positions are pixels of the painting (assets-src/stillgrund/figures/flick.png); its bases have their own.
 */

/** The part of the painting's canvas that the figure takes up in the room (`places.flick` in stage.js). */
export const canvas = [300, 0, 1000, 1000];

/** Where each cut-out part was in its painting: x, y, width, height. */
export const parts = {
  body: [548, 339, 439, 459],
  head: [544, 50, 444, 272],
  nozzle: [194, 431, 110, 221],
  tray: [74, 798, 399, 62],
  hat: [1087, 765, 309, 168],
  spool: [1127, 421, 219, 221],
  'upper-left': [78, 102, 206, 60],
  'fore-left': [86, 251, 259, 80],
  'upper-right': [1088, 103, 244, 59],
  'fore-right': [1094, 241, 298, 101],
  treadle: [126, 606, 517, 327],
  wheel: [1057, 680, 187, 187],
};

/** The point `from` of a part lies at `at`. */
export const placed = {
  treadle: { from: [384, 630], at: [767, 797], scale: 1 / 1.54 },
  wheel: { from: [1151, 773], at: [767, 850], scale: .52 },
  spool: { from: [1237, 532], at: [1022, 610], scale: .56 },
  nozzle: { from: [249, 481], at: [767, 512], scale: .62 },
  tray: { from: [273, 798], at: [767, 709], scale: .74 },
  hat: { from: [1242, 933], at: [767, 716], scale: .5 },
};

/** The hood sits a little lower than in the painting, where a gap kept it apart. */
export const neck = 42;

/** The left arm is drawn mirrored, so its angles read like those of the right one. */
export const arms = {
  right: { shoulder: [963, 467], upper: { from: [1117, 132], length: 190 }, fore: { from: [1116, 291], length: 249 } },
  left: { shoulder: [572, 468], mirrored: true, upper: { from: [106, 132], length: 155 }, fore: { from: [109, 291], length: 209 } },
};

/**
 * Degrees at the shoulder and at the elbow, and what the hood does: `lift` and `tilt`, where the lenses look (`gx`, `gy`
 * in their radius), the pupils, the lids (`lid` from above, `low` from below, 0–1; `slant` tilts them, `odd` closes one
 * more than the other) and the light in the chamber.
 */
const face = { lift: 0, tilt: 0, gx: 0, gy: .03, pupil: 1, lid: 0, low: 0, slant: 0, odd: 0, glow: .55 };
export const poses = Object.fromEntries(Object.entries({
  // Between his words he watches his own work.
  rest: { right: [-52, 104], left: [-49, 106], gy: .26, glow: .4 },
  // `reach` takes the hat out of the chamber, `show` holds it out.
  reach: { right: [58, 111], left: [-49, 106], gy: .26 },
  show: { right: [-75, 90], left: [-49, 106], tilt: 5, gx: .26, gy: .02, low: .24 },
  // His moods.
  neutral: { right: [-54, 84], left: [-68, 83] },
  listen: { right: [-41, 111], left: [-32, 104], tilt: -7, gx: -.26, gy: .12, glow: .16 },
  happy: { right: [-80, 66], left: [-86, 60], lift: -14, tilt: 4, gy: -.05, pupil: 1.18, low: .3, glow: .75 },
  thinking: { right: [-60, 128], left: [-34, 104], tilt: -9, gx: .24, gy: -.3, pupil: .9, lid: .2, odd: .12, glow: .35 },
  surprised: { right: [-92, 48], left: [-94, 46], lift: -30, tilt: -2, gx: -.1, gy: 0, pupil: .58, glow: .9 },
  // His own claw gives him away: he looks at it and pulls both arms in.
  caught: { right: [-26, 118], left: [-20, 118], lift: 12, tilt: 8, gx: .34, gy: .3, pupil: .72, lid: .24, slant: -14, glow: .15 },
  proud: { right: [-40, 126], left: [-96, 36], lift: -22, tilt: -6, gx: -.06, gy: -.2, pupil: 1.05, lid: .28, low: .28, glow: .95 },
  earnest: { right: [-42, 116], left: [-40, 114], lift: -4, tilt: 2, gx: -.05, gy: 0, pupil: 1.22, lid: .12, slant: 3, glow: .5 },
}).map(([pose, values]) => [pose, { ...face, ...values }]));
/** What he does with the hat is no mood. */
export const acts = ['rest', 'reach', 'show'];

/** The glasses of the hood: x, y, radius. */
export const lenses = [[692, 225, 54], [848, 227, 38]];

/** The search item which Flick keeps safe once it is found: on his hood. */
export const rescued = 'tiny-top-hat';

/** How much of the thumb hat is finished: the brim at first, the crown once the bench is clear, all of it with the lens. */
export const hatStages = [.42, .72, 1];

const rad = Math.PI / 180;
/** Where a point of a part of an arm ends up in a pose, in pixels of the painting. */
export function onArm(side, part, [x, y], [atShoulder, atElbow]) {
  const { shoulder, mirrored, upper, fore } = arms[side];
  const turn = ([px, py], degrees) => [px * Math.cos(degrees * rad) - py * Math.sin(degrees * rad), px * Math.sin(degrees * rad) + py * Math.cos(degrees * rad)];
  // Both paintings show the part lying flat with its joint at the left end.
  let point = [x - (part === 'upper' ? upper : fore).from[0], y - (part === 'upper' ? upper : fore).from[1]];
  if (part === 'fore') {
    point = turn(point, atElbow);
    point[0] += upper.length;
  }
  point = turn(point, atShoulder);
  return [shoulder[0] + (mirrored ? -point[0] : point[0]), shoulder[1] + point[1]];
}
