/**
 * The pictures a place shows as soon as it opens, for loading ahead (`preload.js`).
 *
 * Painted parts are taken from the art folders by name, so a new one is picked up by itself.
 * tests/engine/preload.test.js fails when a painting belongs to no place, and
 * tests/e2e/p1-preload.spec.js when entering a place still asks for one of its pictures.
 */
import { roomForVisit } from '../../src/engine/roomVisit.js';
import { corridor, vestibule } from './arrival.js';
import { liftCloseup, upperHall } from './preload.js';
import { rescued } from './figures/flick.js';
import { guests, residents } from './figures/stage.js';
import { devices } from './devices/devices.js';
import vestibuleSketch from './corridor.svg?url';

const art = import.meta.glob(['./arrival/*.webp', './corridor/*.webp', './deck/*.webp', './figures/*.webp', './garden/*.webp', './cabinet/*.webp', './repaints/*/decor.webp'], { eager: true, import: 'default', query: '?url' });
/** Every painting whose path begins with one of these. */
const painted = (...starts) => Object.entries(art).filter(([path]) => starts.some((start) => path.startsWith(start))).map(([, url]) => url);

/** A figure's parts are named after it. The ship speaks through the horn. */
const figureParts = (figure) => painted(`./figures/${figure === 'ship' ? 'horn' : figure}`);
const figuresIn = (place) => Object.values(residents[place] ?? {});
/** Speakers without a figure of their own can join anywhere. */
const guestParts = () => Object.values(guests).flatMap(figureParts);

/**
 * Rooms with painted layers over the picture: light (`DeckLight.vue`, `GardenLight.vue`) and the Cabinet after the
 * resonance, which `Playtest.vue` shows as the sign of the second search. Every room may have repainted decor.
 */
const lightArt = { 'observation-deck': ['./deck/'], arboretum: ['./garden/'], cabinet: ['./cabinet/'] };

function roomPictures(id, { asset, rooms, save, sizes, signs }) {
  const room = roomForVisit(rooms[id], save);
  const found = save.found[id] ?? [];
  const items = [...room.items, ...(room.handoverItem ? [room.handoverItem] : [])];
  const file = (name) => asset(`rooms/${id}/${name}`);
  const itemFile = (item, name) => file(`items/${item.id}/${name}`);
  const small = file('scene-1376.webp'), large = file('scene.webp');
  return [
    // The same choice between both sizes as the room's own picture, and the small one for the light around it.
    { srcset: `${small} 1376w, ${large} 2752w`, sizes },
    small,
    // The camera comes close to whoever welcomes the player, and the crystal lights up a copy: both need the large picture.
    ...(figuresIn(id).length ? [large] : []),
    ...figuresIn(id).flatMap(figureParts),
    // A find leaves the picture at once, so its own picture has to be there before the click. Flick wears his hat later, too.
    ...room.items.filter((item) => item.id === rescued || !found.includes(item.id)).map((item) => itemFile(item, 'sprite.webp')),
    ...painted(...(lightArt[id] ?? []), `./repaints/${id}/`),
    // Every painted state of the room's devices, and the sign that the room has changed.
    ...(room.interactions ?? []).flatMap((spot) => Object.values(devices[spot.id] ?? {}).map(({ src }) => src)),
    ...(signs[room.change] ? [signs[room.change]] : []),
    // Objects this visit must not show are patched over from the start.
    ...[...items, ...(room.hidden ?? [])].map((item) => itemFile(item, 'patch.webp')),
    ...room.items.map((item) => itemFile(item, 'mask.png')),
    // The list and the tool case show an icon only for what has been found.
    ...items.filter((item) => found.includes(item.id)).map((item) => itemFile(item, 'icon.webp')),
  ];
}

/**
 * @param {string} place a room ID, the vestibule, one of the corridors or the lift close-up
 * @param {object} view `asset(path)`, the run's `rooms`, `save` and `signs`, `liftReady`, whether the
 *   `doorExample` is running, and `sizes`: how wide the room picture is on screen
 */
export function placePictures(place, view) {
  if (place === vestibule) return [...painted('./arrival/'), vestibuleSketch, ...guestParts()];
  if (place === corridor) {
    return [
      ...painted('./corridor/lower'),
      ...(view.liftReady ? painted('./corridor/lift-open') : []),
      ...(view.doorExample ? painted('./corridor/core-door') : []),
      ...figuresIn('hall').flatMap(figureParts),
      ...guestParts(),
    ];
  }
  if (place === liftCloseup) return [...painted('./corridor/lift-closeup', './corridor/lift-gate', './corridor/lift-key'), ...guestParts()];
  if (place === upperHall) return [...painted('./corridor/upper'), ...guestParts()];
  return [...roomPictures(place, view), ...guestParts()];
}
