import { describe, it, expect } from 'vitest';
import { t, localizedPath, langPaths } from '../../src/i18n/index.js';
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
  it('prefixes German paths only', () => {
    expect(localizedPath('en', '/how-to-play/')).toBe('/how-to-play/');
    expect(localizedPath('de', '/how-to-play/')).toBe('/de/how-to-play/');
    expect(langPaths().map((p) => p.params.lang)).toEqual([undefined, 'de']);
  });
});
