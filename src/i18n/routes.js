/**
 * Localized routes. Every page has a route key: its English path ("/", "/how-to-play/", "/missions/<id>/",
 * "/play/<id>/"). English pages live at the key itself; German pages have German slugs without a language
 * prefix, only the German home is /de/. Mission ids stay the same in both languages.
 * Pure module without JSON imports, so astro.config.mjs (sitemap) can use it too.
 */
export const LANGS = ['en', 'de'];
export const DEFAULT_LANG = 'en';

/** First path segment per language, by English segment ('' = home). */
const SECTIONS = {
  de: { '': 'de', 'how-to-play': 'so-wird-gespielt', missions: 'missionen', play: 'spielen' },
};

const split = (path) => path.split('/').filter(Boolean);
const join = (parts) => (parts.length ? `/${parts.join('/')}/` : '/');

/** Path of a page in a language. `key` is the English path, starting and ending with "/". */
export function localizedPath(lang, key = '/') {
  const map = SECTIONS[lang];
  if (!map) return key;
  const [first = '', ...rest] = split(key);
  if (first in map) return join([map[first], ...rest]);
  return join([lang, first, ...rest]);
}

/** The other way round: { lang, key } of a site path, e.g. "/spielen/x/" → { lang: 'de', key: '/play/x/' }. */
export function routeOf(path) {
  const [first = '', ...rest] = split(path);
  for (const [lang, map] of Object.entries(SECTIONS)) {
    const en = Object.keys(map).find((k) => map[k] === first);
    if (en === undefined) continue;
    if (en === '' && rest.length) return { lang, key: join(rest) };
    return { lang, key: join(en ? [en, ...rest] : rest) };
  }
  return { lang: DEFAULT_LANG, key: join(first ? [first, ...rest] : []) };
}
