import { describe, it, expect } from 'vitest';
import { t, localizedPath, routeOf } from '../../src/i18n/index.js';
import en from '../../src/i18n/en.json';
import de from '../../src/i18n/de.json';

describe('i18n', () => {
  it('has the same keys in every language', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });
  it('fills placeholders', () => {
    expect(t('de', 'home.playable', { n: 1, total: 3 })).toBe('1 von 3 spielbar');
  });
  it('throws on unknown keys', () => {
    expect(() => t('en', 'nope')).toThrow();
  });
  it('gives German pages German slugs', () => {
    expect(localizedPath('en', '/')).toBe('/');
    expect(localizedPath('en', '/how-to-play/')).toBe('/how-to-play/');
    expect(localizedPath('en', '/play/m1/')).toBe('/play/m1/');
    expect(localizedPath('de', '/')).toBe('/de/');
    expect(localizedPath('de', '/how-to-play/')).toBe('/so-wird-gespielt/');
    expect(localizedPath('de', '/missions/m1/')).toBe('/missionen/m1/');
    expect(localizedPath('de', '/play/m1/')).toBe('/spielen/m1/');
    expect(localizedPath('de', '/404/')).toBe('/de/404/');
  });
  it('maps every path back to its language and route key', () => {
    for (const key of ['/', '/how-to-play/', '/missions/m1/', '/play/m1/']) {
      for (const lang of ['en', 'de']) expect(routeOf(localizedPath(lang, key))).toEqual({ lang, key });
    }
    expect(routeOf('/spielen/m1/')).toEqual({ lang: 'de', key: '/play/m1/' });
  });
});
