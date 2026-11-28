import { describe, it, expect } from 'vitest';
import { emptySave, loadSave, migrate, writeSave, SAVE_VERSION } from '../../src/engine/save.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

describe('save', () => {
  it('round-trips a save per mission', () => {
    const s = memoryStorage();
    const save = { ...emptySave('m1'), room: 2, found: { cabinet: ['teacup'] } };
    expect(writeSave(s, save)).toBe(true);
    expect(loadSave(s, 'm1')).toEqual(save);
    expect(loadSave(s, 'm2')).toEqual(emptySave('m2'));
  });
  it('falls back to a fresh save for broken or foreign data', () => {
    const s = memoryStorage();
    s.setItem('glimmer:save:m1', '{not json');
    expect(loadSave(s, 'm1')).toEqual(emptySave('m1'));
    expect(migrate({ version: SAVE_VERSION, missionId: 'other' }, 'm1')).toEqual(emptySave('m1'));
    expect(migrate({ version: 999, missionId: 'm1' }, 'm1')).toEqual(emptySave('m1'));
  });
  it('survives missing or throwing storage', () => {
    const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    expect(loadSave(throwing, 'm1')).toEqual(emptySave('m1'));
    expect(writeSave(throwing, emptySave('m1'))).toBe(false);
    expect(loadSave(undefined, 'm1')).toEqual(emptySave('m1'));
    expect(writeSave(undefined, emptySave('m1'))).toBe(false);
  });
  it('fills in fields added later', () => {
    const old = { version: SAVE_VERSION, missionId: 'm1', room: 1 };
    expect(migrate(old, 'm1')).toMatchObject({ room: 1, inventory: [], shards: [] });
  });
});
