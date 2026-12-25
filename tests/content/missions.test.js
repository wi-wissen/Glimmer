/**
 * Strict checks of every mission folder under public/missions/ beyond the schemas:
 * file references, unused files, translations, item counts, inventory order.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Mission, Room, Names, RoomText, StoryText, LANGS } from '../../src/content/schemas.js';
import { NAMES, STORY, lineFile, mergeMissionText, textFiles } from '../../src/engine/missionText.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { awaitsRecording, spokenLines } from '../../tools/playtest-p1/spokenLines.js';

const ROOT = path.resolve('public/missions');
const ITEM_FILES = ['mask.png', 'sprite.webp', 'patch.webp', 'icon.webp'];
const ROOM_FILES = ['room.json', 'scene.webp', 'scene-1376.webp', 'thumb.webp'];
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const listFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? listFiles(path.join(dir, e.name)) : [path.join(dir, e.name)]);

const missionIds = fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory()) : [];

describe.each(missionIds)('mission %s', (id) => {
  const dir = path.join(ROOT, id);
  const mission = Mission.parse(readJson(path.join(dir, 'mission.json')));
  const strict = mission.status === 'playable';
  const rooms = Object.fromEntries(mission.rooms.map((r) => [r, Room.parse(readJson(path.join(dir, 'rooms', r, 'room.json')))]));
  // The schemas demand every name, line and bark in both languages.
  const files = Object.fromEntries(textFiles(mission.rooms).map((f) => [f,
    ({ [NAMES]: Names, [STORY]: StoryText }[f] ?? RoomText).parse(readJson(path.join(dir, 'text', `${f}.json`)))]));
  const texts = Object.fromEntries(LANGS.map((l) => [l, mergeMissionText(files, mission.rooms, l)]));
  const referenced = new Set(['mission.json', 'cover.webp', 'social.webp', mission.helper.image,
    ...Object.keys(files).map((f) => `text/${f}.json`), ...mission.music.tracks.map((t) => `audio/music/${t}.mp3`)]);

  it('folder name matches the mission id', () => expect(mission.id).toBe(id));

  it('has every referenced file', () => {
    for (const c of Object.values(mission.cutscenes)) referenced.add(c.background);
    for (const [r, room] of Object.entries(rooms)) {
      expect(room.id).toBe(r);
      for (const f of ROOM_FILES) referenced.add(`rooms/${r}/${f}`);
      for (const item of room.items) for (const f of ITEM_FILES) referenced.add(`rooms/${r}/items/${item.id}/${f}`);
    }
    if (strict) expect([...mission.voices].sort(), 'a playable mission is voiced in every language').toEqual([...LANGS].sort());
    for (const l of mission.voices) {
      for (const lineId of Object.keys(texts[l].lines)) {
        referenced.add(`audio/voice/${l}/${lineId}.mp3`);
        referenced.add(`audio/voice/${l}/${lineId}.words.json`);
      }
    }
    const missing = [...referenced].filter((f) => !fs.existsSync(path.join(dir, f)));
    expect(missing).toEqual([]);
  });

  it('has voice timings that match each line word by word', () => {
    for (const l of mission.voices) {
      for (const [lineId, line] of Object.entries(texts[l].lines)) {
        const words = readJson(path.join(dir, 'audio', 'voice', l, `${lineId}.words.json`));
        // Same words as the text (punctuation aside): the recording belongs to the current text.
        const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        expect(words.map((w) => norm(w.w)).join(' '), `${l}: ${lineId}`).toBe(line.text.split(/\s+/).filter(Boolean).map(norm).join(' '));
      }
    }
  });

  it('has a recording of every spoken line of the adventure, in its current words', () => {
    for (const line of spokenLines(loadFixture().fixture.dialogue.lines)) {
      const { id: lineId, text } = line;
      for (const l of mission.voices) {
        const files = ['mp3', 'words.json'].map((ending) => `audio/voice/${l}/${lineId}.${ending}`);
        if (awaitsRecording(line, l) && !files.some((f) => fs.existsSync(path.join(dir, f)))) continue;
        for (const f of files) {
          expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
          referenced.add(f);
        }
        const words = readJson(path.join(dir, files[1])).map(({ w }) => w).join(' ');
        expect(words, `${l}: ${lineId}`).toBe(text[l].trim().replace(/\s+/g, ' '));
      }
    }
  });

  it('has no unused files', () => {
    const unused = listFiles(dir).map((f) => path.relative(dir, f).split(path.sep).join('/'))
      .filter((f) => !referenced.has(f));
    expect(unused).toEqual([]);
  });

  it('keeps every line in the file its id belongs to', () => {
    for (const [file, { lines }] of Object.entries(files)) {
      for (const lineId of Object.keys(lines ?? {})) expect(lineFile(lineId, mission.rooms), lineId).toBe(file);
    }
  });

  it('names every room and item, and has every cutscene line', () => {
    for (const l of LANGS) {
      for (const [r, room] of Object.entries(rooms)) {
        expect(texts[l].rooms[r], `${l}: room ${r}`).toBeTruthy();
        for (const item of room.items) expect(texts[l].items[item.id], `${l}: item ${item.id}`).toBeTruthy();
        for (const it of room.interactions) for (const line of [it.lineWithout, it.lineDone]) expect(texts[l].lines[line], `${l}: ${line}`).toBeTruthy();
      }
      for (const c of Object.values(mission.cutscenes)) for (const line of c.lines) expect(texts[l].lines[line], `${l}: ${line}`).toBeTruthy();
      for (const line of Object.values(texts[l].lines)) expect(Object.keys(mission.cast)).toContain(line.speaker);
    }
  });

  it('shows the lines around a search in the picture of their own room', () => {
    for (const [r, room] of Object.entries(rooms)) for (const id of [room.enter, room.leave]) {
      if (id) expect(mission.cutscenes[id].background, id).toBe(`rooms/${r}/scene-1376.webp`);
    }
  });

  it('gives every speaker a colour and symbol of their own', () => {
    const looks = Object.values(mission.cast).map((c) => c.look);
    for (const key of ['color', 'symbol']) expect(new Set(looks.map((l) => l[key])).size).toBe(looks.length);
  });

  it('refers only to existing cutscenes', () => {
    const cs = Object.keys(mission.cutscenes);
    for (const ref of [mission.intro, mission.outro, ...Object.values(rooms).flatMap((r) => [r.enter, r.leave]).filter(Boolean)]) expect(cs).toContain(ref);
  });

  it('keeps items inside the scene and ids unique', () => {
    const all = Object.values(rooms).flatMap((r) => r.items.map((i) => i.id));
    expect(new Set(all).size).toBe(all.length);
    for (const room of Object.values(rooms)) for (const { bbox, patch } of room.items) {
      for (const [x0, y0, x1, y1] of [bbox, patch]) expect(x1 < room.scene.width && y1 < room.scene.height).toBe(true);
    }
  });

  it('keeps the outline of an interaction spot inside its box', () => {
    for (const { interactions } of Object.values(rooms)) for (const { id, bbox: [x0, y0, x1, y1], shape = [] } of interactions) {
      for (const [x, y] of shape) expect(x >= x0 && x <= x1 && y >= y0 && y <= y1, `${id}: ${x},${y}`).toBe(true);
    }
  });

  it('needs inventory items only after they can be found', () => {
    const owned = new Set();
    for (const r of mission.rooms) {
      const room = rooms[r];
      for (const it of room.interactions) {
        expect(owned.has(it.needs), `${r}: ${it.needs} must come from an earlier room`).toBe(true);
        if (it.unlocks) expect(room.items.map((i) => i.id)).toContain(it.unlocks);
      }
      for (const item of room.items) if (item.inventory) owned.add(item.id);
    }
  });

  it('uses every inventory item in a later room, and only inventory items', () => {
    const needs = new Set(Object.values(rooms).flatMap((r) => r.interactions.map((i) => i.needs)));
    const inv = new Set(Object.values(rooms).flatMap((r) => r.items.filter((i) => i.inventory).map((i) => i.id)));
    expect([...inv].filter((id) => !needs.has(id)), 'inventory items nobody needs').toEqual([]);
    expect([...needs].filter((id) => !inv.has(id)), 'spots needing a non-inventory item').toEqual([]);
  });

  it.runIf(strict)('has 10 to 12 items per room', () => {
    for (const [r, room] of Object.entries(rooms)) expect(room.items.length, r).toBeGreaterThanOrEqual(10), expect(room.items.length, r).toBeLessThanOrEqual(12);
  });
});
