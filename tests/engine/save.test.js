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

import { defaultSettings, loadSettings, writeSettings, normalizeSettings } from '../../src/engine/save.js';

describe('save: game fields', () => {
  it('starts with empty interactions and mini-games', () => {
    expect(emptySave('m1')).toMatchObject({ used: {}, minigames: [], seenScenes: [], inventory: [] });
  });
  it('fills new fields into older documents of the same version', () => {
    const old = { version: SAVE_VERSION, missionId: 'm1', room: 1, found: { a: ['x'] }, inventory: [], shards: [], seenScenes: ['intro'] };
    expect(migrate(old, 'm1')).toMatchObject({ room: 1, used: {}, minigames: [], seenScenes: ['intro'] });
  });
});

describe('settings', () => {
  function memoryStorage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  }
  it('round-trips and keeps defaults for missing storage', () => {
    const s = memoryStorage();
    const settings = { ...defaultSettings(), music: 0.2, musicPause: 'long', muted: true };
    expect(writeSettings(s, settings)).toBe(true);
    expect(loadSettings(s)).toEqual(settings);
    expect(loadSettings(undefined)).toEqual(defaultSettings());
    expect(writeSettings(undefined, settings)).toBe(false);
  });
  it('repairs broken values', () => {
    expect(normalizeSettings({ music: 4, voice: 'loud', sfx: -1, musicPause: 'forever', muted: 'yes', extra: 1 }))
      .toEqual({ ...defaultSettings(), music: 1, sfx: 0 });
    const s = memoryStorage();
    s.setItem('glimmer:settings', '{oops');
    expect(loadSettings(s)).toEqual(defaultSettings());
  });
  it('keeps music quiet by default and lowers the old default once', () => {
    expect(defaultSettings().music).toBeLessThanOrEqual(0.3);
    expect(normalizeSettings({ music: 0.6, voice: 1 }).music).toBe(defaultSettings().music);
    expect(normalizeSettings({ music: 0.6, rev: 2 }).music).toBe(0.6);
    expect(normalizeSettings({ music: 0.5 }).music).toBe(0.5);
  });
});

describe('save sanitizing', () => {
  it('drops malformed parts instead of failing', () => {
    const doc = migrate({ version: SAVE_VERSION, missionId: 'm1', room: -3, inventory: ['lodestone', { room: 'a', id: 'x' }], found: { a: ['x', 3] }, seenScenes: 'intro' }, 'm1');
    expect(doc.room).toBe(0);
    expect(doc.inventory).toEqual([{ room: 'a', id: 'x' }]);
    expect(doc.found).toEqual({ a: ['x'] });
    expect(doc.seenScenes).toEqual([]);
  });
});
