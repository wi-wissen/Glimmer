import { describe, expect, it } from 'vitest';
import { createPreloader, liftCloseup, neighbours, shipOf, upperHall } from '../../tools/playtest-p1/preload.js';
import { placePictures } from '../../tools/playtest-p1/placePictures.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { corridor, vestibule } from '../../tools/playtest-p1/arrival.js';
import { paintedItems } from '../../tools/playtest-p1/cabinet/paintedItems.js';
import { repaintedItems } from '../../tools/playtest-p1/repaints/repaints.js';

const map = { lower: ['cabinet', 'core'], upper: ['arboretum', 'deck'], hatch: 'workshop' };

describe('neighbouring places', () => {
  it('leads to the lift close-up until the lift is repaired', () => {
    expect(neighbours(vestibule, map)).toEqual([corridor]);
    expect(neighbours(corridor, map)).toEqual(['cabinet', 'core', liftCloseup]);
    expect(neighbours(liftCloseup, map)).toEqual([corridor]);
    expect(neighbours(corridor, { ...map, liftReady: true, story: true })).toEqual(['cabinet', 'core', upperHall, vestibule]);
    expect(neighbours(liftCloseup, { ...map, liftReady: true })).toEqual([upperHall, corridor]);
  });

  it('leads from the upper corridor to every room up there', () => {
    expect(neighbours(upperHall, map)).toEqual(['arboretum', 'deck', 'workshop', corridor]);
  });

  it('leads from a room back to its own corridor only', () => {
    expect(neighbours('core', map)).toEqual([corridor]);
    expect(neighbours('workshop', map)).toEqual([upperHall]);
  });
});

// These two fail when the preview grows and loading ahead was not told.
describe('the ship as it is now', () => {
  const { fixture } = loadFixture();

  it('has every room on the map', () => {
    const reached = [corridor, upperHall].flatMap((hall) => neighbours(hall, shipOf(fixture)));
    expect(reached).toEqual(expect.arrayContaining(Object.keys(fixture.rooms)));
  });

  it('has every painting at some place', () => {
    const view = {
      asset: (path) => repaintedItems[path] ?? paintedItems[path] ?? path, rooms: fixture.rooms, save: { found: {} }, sizes: '100px', liftReady: true, doorExample: true,
      signs: {},
    };
    const places = [vestibule, corridor, liftCloseup, upperHall, ...Object.keys(fixture.rooms)];
    const claimed = new Set(places.flatMap((place) => placePictures(place, view)));
    // Icons of painted targets load when they are found, their sprites with the search they belong to (below).
    const all = import.meta.glob(['../../tools/playtest-p1/**/*.webp', '!../../tools/playtest-p1/dist/**', '!../../tools/playtest-p1/**/{items,case}/*/{icon,sprite}.webp'], { eager: true, import: 'default' });
    expect(Object.keys(all).length).toBeGreaterThan(20);
    // A patch painted again takes the place of the preview's own earlier one, which stays as input of its build.
    const replaced = Object.keys(repaintedItems).map((path) => paintedItems[path]);
    expect(Object.entries(all).filter(([, url]) => !claimed.has(url) && !replaced.includes(url)).map(([path]) => path)).toEqual([]);
  });

  it('has the picture of every open find before the click, so that it is seen to fly', () => {
    for (const { id, items } of Object.values(fixture.rooms)) {
      const found = [items[0].id];
      const pictures = placePictures(id, { asset: (path) => path, rooms: fixture.rooms, save: { found: { [id]: found } }, sizes: '100px', signs: {} });
      const sprites = pictures.filter((path) => String(path).startsWith(`rooms/${id}/items/`) && path.endsWith('/sprite.webp'));
      const open = items.filter((item) => !found.includes(item.id)).map((item) => `rooms/${id}/items/${item.id}/sprite.webp`);
      expect(sprites, id).toEqual(expect.arrayContaining(open));
    }
  });
});

/** A loader that finishes only when told to. */
function manual() {
  const asked = [];
  const open = new Map();
  return {
    asked,
    load: (url) => new Promise((resolve) => { asked.push(url); open.set(url, resolve); }),
    async finish(url, image = {}) {
      open.get(url)(image);
      await new Promise((resolve) => { setTimeout(resolve); });
    },
  };
}

describe('preloader', () => {
  it('starts the next group only when the one before is there', async () => {
    const { asked, load, finish } = manual();
    createPreloader(load).start([['here-1', 'here-2'], ['next']]);
    await finish('here-1');
    expect(asked).toEqual(['here-1', 'here-2']);
    await finish('here-2');
    expect(asked).toEqual(['here-1', 'here-2', 'next']);
  });

  it('drops what was waiting when the place changes', async () => {
    const { asked, load, finish } = manual();
    const preloader = createPreloader(load, 1);
    preloader.start([['a', 'b'], ['c']]);
    preloader.start([['d']]);
    await finish('a');
    await finish('d');
    expect(asked).toEqual(['a', 'd']);
  });

  it('asks once for a loaded picture and again for a failed one', async () => {
    const { asked, load, finish } = manual();
    const preloader = createPreloader(load);
    preloader.start([['good', 'bad']]);
    await finish('good');
    await finish('bad', null);
    preloader.start([['good', 'bad']]);
    expect(asked).toEqual(['good', 'bad', 'bad']);
  });
});
