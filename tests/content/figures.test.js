import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { sentenceNumbers } from '../../src/engine/subtitles.js';
import { acts, arms, canvas, neck, parts, placed, poses as flickPoses, onArm } from '../../tools/playtest-p1/figures/flick.js';
import { actorOf, moodsOf, scripted } from '../../tools/playtest-p1/figures/moods.js';
import { cutouts, poses } from '../../tools/playtest-p1/figures/poses.js';
import { guests, places, residents, shot, transformOf } from '../../tools/playtest-p1/figures/stage.js';

const { fixture } = loadFixture();
const { examples, lines } = fixture.dialogue;

/** Everyone but the visitor who says something in a conversation. */
const speakersOf = dialogue => new Set([...JSON.stringify(dialogue).matchAll(/"([\w.-]+)"/g)]
  .map(([, id]) => lines[id]?.speaker).filter(id => id && id !== 'visitor'));

describe('figures of the preview', () => {
  test('every speaker of every conversation is visible, in the scene or as a guest', () => {
    for (const [id, dialogue] of Object.entries(examples)) {
      const speakers = [...speakersOf(dialogue)];
      expect(speakers.length, id).toBeGreaterThan(0);
      for (const speaker of speakers) {
        expect(residents[dialogue.scene]?.[speaker] ?? guests[speaker], `${id}: ${speaker}`).toBeTruthy();
      }
    }
    for (const id of Object.values(residents).flatMap(Object.values)) expect(places[id], id).toBeTruthy();
  });

  /** Which search items and devices of a room a painted part lies on. `at` turns its pixels into fractions of the picture. */
  async function coveredBy(roomId, picture, at) {
    const room = fixture.rooms[roomId];
    const areas = [...room.items, ...room.interactions].flatMap(({ id: item, bbox, patch }) => [bbox, patch].filter(Boolean)
      .map(area => ({ item, area: area.map((value, axis) => value / (axis % 2 ? room.scene.height : room.scene.width)) })));
    const covered = new Set();
    const file = fileURLToPath(new URL(`../../tools/playtest-p1/figures/${picture}.webp`, import.meta.url));
    const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y += 3) {
      for (let x = 0; x < info.width; x += 3) {
        if (data[y * info.width + x] < 40) continue;
        const [px, py] = at(x, y, info);
        for (const { item, area: [x0, y0, x1, y1] } of areas) if (px > x0 && px < x1 && py > y0 && py < y1) covered.add(item);
      }
    }
    return [...covered];
  }

  test.each([
    ['register', 'cabinet', ['body', 'head', 'arm-left', 'arm-right', 'rod-upper', 'rod-lower']],
    ['ranke', 'arboretum', ['body', 'head', 'arm-left', 'arm-right']],
  ])('%s covers no search item', async (id, roomId, parts) => {
    const [left, top, width, height] = places[id].box;
    for (const part of parts) {
      expect(await coveredBy(roomId, `${id}-${part}`, (x, y, info) => [left + x / info.width * width, top + y / info.height * height]), part).toEqual([]);
    }
  });

  test('flick covers no search item, whatever his arms do', async () => {
    const [left, top, width, height] = places.flick.box;
    const inRoom = ([x, y]) => [left + (x - canvas[0]) / canvas[2] * width, top + (y - canvas[1]) / canvas[3] * height];
    const covers = (part, move) => coveredBy('workshop', `flick-${part}`, (x, y) => inRoom(move([parts[part][0] + x, parts[part][1] + y])));
    for (const part of Object.keys(parts)) {
      const [, limb, side] = part.match(/^(upper|fore)-(left|right)$/) ?? [];
      if (!side) {
        const { from, at, scale } = placed[part] ?? { from: [0, 0], at: [0, part === 'head' ? neck : 0], scale: 1 };
        expect(await covers(part, point => point.map((value, axis) => at[axis] + (value - from[axis]) * scale)), part).toEqual([]);
        continue;
      }
      expect(arms[side][limb], part).toBeTruthy();
      for (const [pose, { [side]: angles }] of Object.entries(flickPoses)) {
        // As far as the arms swing (FlickFigure.vue).
        for (const swing of acts.includes(pose) ? [-2, 0, 2] : [-6, 0, 6]) {
          expect(await covers(part, point => onArm(side, limb, point, angles.map(angle => angle + swing))), `${part} ${pose} ${swing}`).toEqual([]);
        }
      }
    }
  });
});

describe('moods', () => {
  const spoken = (id, lang) => sentenceNumbers(lines[id].text[lang].split(/\s+/)).at(-1) + 1;
  const posesOf = { ...poses, ship: poses.horn, flick: flickPoses };

  test('every line of the story that a figure speaks has moods that exist, one entry per sentence', () => {
    const { arrival, lowerDeck, dialogue } = fixture;
    const conversations = JSON.stringify([dialogue.conversations, dialogue.questions]);
    const story = [
      ...Object.values(arrival.sequences).flat(), ...Object.values(lowerDeck.events).flatMap(event => event.lines),
      ...Object.values(dialogue.refs.finds).flat(), ...Object.values(dialogue.refs.story).filter(id => typeof id === 'string'),
      ...Object.keys(lines).filter(id => conversations.includes(`"${id}"`) || /^adventure\.(show|pip-talk)\./.test(id)),
    ].filter(id => lines[id].speaker !== 'visitor');
    expect(story.length).toBeGreaterThan(150);
    expect([...new Set(story)].filter(id => !scripted.includes(id))).toEqual([]);
    for (const id of scripted) {
      expect(lines[id], id).toBeTruthy();
      const own = actorOf(lines[id].speaker);
      for (const lang of ['de', 'en']) {
        const moods = moodsOf(lines[id], lang);
        expect(moods.length, `${id} ${lang}`).toBe(spoken(id, lang));
        for (const sentence of moods) {
          expect(sentence[own], id).toBeTruthy();
          for (const [actor, mood] of Object.entries(sentence)) expect(Object.keys(posesOf[actor]), `${id} ${actor}`).toContain(mood);
        }
      }
    }
  });

  // The gap beside the card is 81 units of Pip's painting and 109 of the horn's at every size; they also sway a little.
  test.each([['pip', ['pip-body', 'pip-rotor-left', 'pip-rotor-right'], [757, 540], 45], ['horn', ['horn'], [321, 1500], 70]])(
    'no mood moves %s against the card', async (id, pictures, [ox, oy], room) => {
      const outline = [];
      for (const picture of pictures) {
        const file = fileURLToPath(new URL(`../../tools/playtest-p1/figures/${picture}.webp`, import.meta.url));
        const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
        for (let y = 0; y < Math.min(info.height, 1477); y += 4) for (let x = 0; x < info.width; x += 4) if (data[y * info.width + x] > 40) outline.push([x - ox, y - oy]);
      }
      const [left, , width] = cutouts[id];
      const rad = Math.PI / 180;
      for (const [mood, { x, turn, size = 1, wide = size, tall = size, bend = 0 }] of Object.entries(poses[id])) {
        // Pip acts mirrored at the right of the card, where the painting's left side is next to it.
        for (const side of id === 'pip' ? [1, -1] : [1]) {
          const reach = outline.reduce((most, [px, py]) => {
            const [sx, sy] = [px * wide, py * tall];
            const at = ox + side * x + (sx - Math.tan(bend * rad) * sy) * Math.cos(turn * rad) - sy * Math.sin(side * turn * rad);
            return Math.max(most, side > 0 ? at - left - width : left - at);
          }, -Infinity);
          expect(reach, `${mood} ${side}`).toBeLessThan(room);
        }
      }
    });

  test('both languages end a line in the same mood', () => {
    for (const id of scripted) expect(moodsOf(lines[id], 'en').at(-1), id).toEqual(moodsOf(lines[id], 'de').at(-1));
  });
});

describe('camera', () => {
  const views = {
    whole: { left: 0, top: 0, width: 1, height: 1 },
    'cropped at the sides': { left: .12, top: 0, width: .76, height: 1 },
    'cropped above and below': { left: 0, top: .08, width: 1, height: .85 },
  };

  test.each(Object.keys(views))('the picture fills a view (%s) and the face stays in it', (name) => {
    const view = views[name];
    for (const place of Object.values(places)) {
      for (const speaking of [place, null]) {
        const { x, y, zoom, tail } = shot(view, place, speaking);
        expect(zoom).toBeGreaterThan(1);
        // Edges of the picture on screen, measured like the view.
        expect(x).toBeLessThanOrEqual(view.left + 1e-9);
        expect(y).toBeLessThanOrEqual(view.top + 1e-9);
        expect(x + zoom).toBeGreaterThanOrEqual(view.left + view.width - 1e-9);
        expect(y + zoom).toBeGreaterThanOrEqual(view.top + view.height - 1e-9);
        if (speaking) {
          expect(tail).toBeGreaterThan(0);
          expect(tail).toBeLessThan(1);
        } else expect(tail).toBeNull();
      }
    }
  });

  test('it is close while the figure speaks, wider while others do, and still without a figure', () => {
    const near = shot(views.whole, places.ranke, places.ranke).zoom;
    const wide = shot(views.whole, places.ranke, null).zoom;
    expect(near).toBe(places.ranke.zoom);
    expect(wide).toBeGreaterThan(1);
    expect(wide).toBeLessThan(near);
    for (const view of Object.values(views)) expect(transformOf(shot(view, undefined, undefined))).toBe('none');
  });
});
