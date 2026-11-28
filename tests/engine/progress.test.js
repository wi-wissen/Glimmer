import { describe, it, expect } from 'vitest';
import {
  isRoomUnlocked, isRoomFinished, isMissionFinished, currentRoomIndex, isCollectable, collectableItems,
  openInteractions, allItemsFound, interactionOutcome, roomStep, afterRoom, missionStep, foundCount, lockingInteraction,
} from '../../src/engine/progress.js';
import { emptySave } from '../../src/engine/save.js';

const mission = { rooms: ['a', 'b', 'c'], intro: 'intro', outro: 'outro' };
const room = {
  id: 'b',
  items: [{ id: 'cup' }, { id: 'lamp' }, { id: 'box' }],
  interactions: [{ id: 'drawer', needs: 'key', unlocks: 'box', lineWithout: 'x.without', lineDone: 'x.done' }],
  enter: 'b-enter',
  leave: 'b-leave',
  minigame: { type: 'conduits', config: {} },
};

describe('progress: rooms', () => {
  it('unlocks rooms in order', () => {
    const save = { ...emptySave('m'), room: 1 };
    expect(isRoomUnlocked(save, 0)).toBe(true);
    expect(isRoomUnlocked(save, 1)).toBe(true);
    expect(isRoomUnlocked(save, 2)).toBe(false);
    expect(isRoomFinished(save, 0)).toBe(true);
    expect(isRoomFinished(save, 1)).toBe(false);
  });
  it('knows when the mission is finished', () => {
    expect(isMissionFinished({ room: 3 }, mission)).toBe(true);
    expect(currentRoomIndex({ room: 3 }, mission)).toBeNull();
    expect(currentRoomIndex({ room: 2 }, mission)).toBe(2);
  });
  it('leads from room to room and then to the outro', () => {
    expect(afterRoom(mission, 0)).toEqual({ step: 'room', index: 1 });
    expect(afterRoom(mission, 2)).toEqual({ step: 'outro' });
  });
  it('starts with the intro, then continues in the current room', () => {
    const save = emptySave('m');
    expect(missionStep(save, mission)).toEqual({ step: 'intro' });
    save.seenScenes.push('intro');
    save.room = 1;
    expect(missionStep(save, mission)).toEqual({ step: 'room', index: 1 });
    save.room = 3;
    expect(missionStep(save, mission)).toEqual({ step: 'outro' });
  });
  it('counts found items', () => {
    expect(foundCount({ found: { a: ['x', 'y'], b: ['z'] } })).toBe(3);
  });
});

describe('progress: items and interactions', () => {
  it('locks items behind their interaction', () => {
    expect(lockingInteraction(room, 'box').id).toBe('drawer');
    expect(isCollectable(room, 'box', [])).toBe(false);
    expect(isCollectable(room, 'box', ['drawer'])).toBe(true);
    expect(isCollectable(room, 'cup', [])).toBe(true);
    expect(collectableItems(room, ['cup'], [])).toEqual(['lamp']);
    expect(collectableItems(room, ['cup'], ['drawer'])).toEqual(['lamp', 'box']);
  });
  it('handles rooms without interactions', () => {
    const plain = { items: [{ id: 'a' }] };
    expect(isCollectable(plain, 'a')).toBe(true);
    expect(openInteractions(plain)).toEqual([]);
  });
  it('decides what a click on an interaction spot does', () => {
    const it0 = room.interactions[0];
    expect(interactionOutcome(it0, [], null)).toBe('without');
    expect(interactionOutcome(it0, [], 'cup')).toBe('without');
    expect(interactionOutcome(it0, [], 'key')).toBe('use');
    expect(interactionOutcome(it0, ['drawer'], 'key')).toBe('done');
    expect(openInteractions(room, ['drawer'])).toEqual([]);
  });
});

describe('progress: steps inside a room', () => {
  it('goes enter → play → minigame → leave → next', () => {
    expect(roomStep(room, {})).toBe('enter');
    expect(roomStep(room, { seen: ['b-enter'] })).toBe('play');
    expect(roomStep(room, { seen: ['b-enter'], found: ['cup'] })).toBe('play');
    const all = ['cup', 'lamp', 'box'];
    expect(allItemsFound(room, all)).toBe(true);
    expect(roomStep(room, { seen: ['b-enter'], found: all })).toBe('play'); // spot not used yet
    expect(roomStep(room, { seen: ['b-enter'], found: all, used: ['drawer'] })).toBe('minigame');
    expect(roomStep(room, { seen: ['b-enter'], found: all, used: ['drawer'], minigameDone: true })).toBe('leave');
    expect(roomStep(room, { seen: ['b-enter', 'b-leave'], found: all, used: ['drawer'], minigameDone: true })).toBe('next');
  });
  it('skips steps a room does not have', () => {
    const plain = { items: [{ id: 'a' }] };
    expect(roomStep(plain, {})).toBe('play');
    expect(roomStep(plain, { found: ['a'] })).toBe('next');
  });
  it('does not replay the enter scene once items were found', () => {
    expect(roomStep(room, { found: ['cup'] })).toBe('play');
  });
});

describe('room completion with interaction spots', () => {
  it('needs every spot used, not only every item found', async () => {
    const { roomComplete, roomStep } = await import('../../src/engine/progress.js');
    const room = { items: [{ id: 'a' }], interactions: [{ id: 'door', needs: 'shim' }], enter: null };
    expect(roomComplete(room, ['a'], [])).toBe(false);
    expect(roomComplete(room, ['a'], ['door'])).toBe(true);
    expect(roomStep(room, { found: ['a'], used: [] })).toBe('play');
    expect(roomStep(room, { found: ['a'], used: ['door'] })).toBe('next');
  });
});
