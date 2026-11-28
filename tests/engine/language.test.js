import { describe, it, expect } from 'vitest';
import { detectLanguage, resolveLanguage } from '../../src/engine/language.js';

describe('language', () => {
  it('defaults to English', () => {
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(['fr-FR', 'en-GB'])).toBe('en');
  });
  it('switches to German for any German variant in the list', () => {
    for (const l of ['de', 'de-DE', 'de-AT', 'de-CH', 'DE-de']) expect(detectLanguage([l])).toBe('de');
    expect(detectLanguage(['en-US', 'de-CH'])).toBe('de');
  });
  it('does not mistake other codes starting with "de" for German', () => {
    expect(detectLanguage(['dev'])).toBe('en');
  });
  it('prefers a stored manual choice', () => {
    expect(resolveLanguage('en', ['de-DE'])).toBe('en');
    expect(resolveLanguage('xx', ['de-DE'])).toBe('de');
    expect(resolveLanguage(null, ['en'])).toBe('en');
  });
});
