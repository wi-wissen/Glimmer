import { describe, it, expect } from 'vitest';
import { themeVariables, themeStyle, bunnyFontUrl, colorVar } from '../../src/engine/theme.js';

describe('theme', () => {
  it('maps a manifest theme to CSS variables', () => {
    const vars = themeVariables({
      colors: { background: '#101628', accent: '#5FD4C8', onPrimary: '#081E22' },
      fonts: { display: { family: 'Exo 2', weights: [500] } },
      radius: 'sm',
      buttonRadius: 'full',
    });
    expect(vars['--c-background']).toBe('#101628');
    expect(vars['--c-on-primary']).toBe('#081E22');
    expect(vars['--theme-font-display']).toMatch(/^"Exo 2", "Fraunces Variable"/);
    expect(vars['--theme-radius']).toBe('0.25rem');
    expect(vars['--theme-radius-button']).toBe('9999px');
    expect(vars['--c-text']).toBeUndefined();
  });
  it('renders an inline style string', () => {
    expect(themeStyle({ colors: { accent: '#ffffff' } })).toBe('--c-accent: #ffffff');
  });
  it('names colour variables in kebab-case', () => {
    expect(colorVar('onPrimary')).toBe('--c-on-primary');
  });
  it('builds a fonts.bunny.net URL', () => {
    expect(bunnyFontUrl({ display: { family: 'Exo 2', weights: [500, 700] }, body: { family: 'Atkinson Hyperlegible', weights: [400, 700] } }))
      .toBe('https://fonts.bunny.net/css?family=exo-2:500,700|atkinson-hyperlegible:400,700&display=swap');
    expect(bunnyFontUrl({})).toBeNull();
  });
});
