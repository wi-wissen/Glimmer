/**
 * Mission themes from mission.json → CSS custom properties. Colours stay hex; Tailwind 4 derives
 * alpha variants (bg-surface/80) itself. Radii come as Tailwind steps. Fonts load from fonts.bunny.net;
 * the collection fonts (Fraunces, Figtree) are bundled and stay as fallback.
 */
export const COLOR_TOKENS = ['background', 'surface', 'text', 'muted', 'accent', 'primary', 'onPrimary', 'line'];
export const RADIUS_STEPS = { none: '0px', sm: '0.25rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', '3xl': '1.5rem', full: '9999px' };
const FALLBACK_DISPLAY = '"Fraunces Variable", Georgia, serif';
const FALLBACK_BODY = '"Figtree Variable", system-ui, sans-serif';

/** camelCase token → CSS variable name: onPrimary → --c-on-primary */
export const colorVar = (token) => `--c-${token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** CSS custom properties for a manifest theme; missing parts keep the collection defaults. */
export function themeVariables(theme = {}) {
  const vars = {};
  for (const t of COLOR_TOKENS) if (theme.colors?.[t]) vars[colorVar(t)] = theme.colors[t];
  if (theme.fonts?.display) vars['--theme-font-display'] = `"${theme.fonts.display.family}", ${FALLBACK_DISPLAY}`;
  if (theme.fonts?.body) vars['--theme-font-body'] = `"${theme.fonts.body.family}", ${FALLBACK_BODY}`;
  if (theme.radius) vars['--theme-radius'] = RADIUS_STEPS[theme.radius];
  if (theme.buttonRadius) vars['--theme-radius-button'] = RADIUS_STEPS[theme.buttonRadius];
  return vars;
}

/** Inline style string for an element, e.g. the game root. */
export function themeStyle(theme) {
  return Object.entries(themeVariables(theme)).map(([k, v]) => `${k}: ${v}`).join('; ');
}

/**
 * Stylesheet URL on fonts.bunny.net. Bunny accepts the display name ("Exo 2") and serves the
 * font under exactly that family name.
 */
export function bunnyFontUrl(fonts = {}) {
  const parts = [...new Set(Object.values(fonts).filter(Boolean)
    .map((f) => `${f.family.toLowerCase().replace(/\s+/g, '-')}:${(f.weights ?? [400]).join(',')}`))];
  return parts.length ? `https://fonts.bunny.net/css?family=${parts.join('|')}&display=swap` : null;
}
