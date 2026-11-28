/**
 * Localized routes. Every page has a route key: its English path ("/", "/how-to-play/", "/missions/<id>/",
 * "/play/<id>/" with the mission id). Each language shows its own words: German sections and German mission
 * slugs ("/spielen/eigentlich-nur-…/"), English sections and English slugs; only the German home is /de/.
 * Mission slugs come from mission.json ("slug"); in Vite builds they are read with import.meta.glob, elsewhere
 * (astro.config.mjs) they are registered with registerMissions().
 */
export const LANGS = ['en', 'de'];
export const DEFAULT_LANG = 'en';

/** First path segment per language, by English segment ('' = home). */
const SECTIONS = {
  de: { '': 'de', 'how-to-play': 'so-wird-gespielt', missions: 'missionen', play: 'spielen' },
};

/** Mission id → { en, de } slug. */
const SLUGS = {};
const MISSION_SECTIONS = new Set(['missions', 'play']);

export function registerMissions(missions) {
  for (const m of missions) SLUGS[m.id] = { en: m.slug?.en ?? m.id, de: m.slug?.de ?? m.id };
}
try {
  // Vite replaces this call at build time; in plain Node (astro.config.mjs) it throws and the config registers instead.
  registerMissions(Object.values(import.meta.glob('../../public/missions/*/mission.json', { eager: true, import: 'default' })));
} catch { /* outside Vite */ }

/** Slug of a mission in a language (its id if unknown). */
export const missionSlug = (id, lang) => SLUGS[id]?.[lang] ?? id;
const missionIdOf = (slug) => Object.keys(SLUGS).find((id) => Object.values(SLUGS[id]).includes(slug)) ?? slug;

const split = (path) => path.split('/').filter(Boolean);
const join = (parts) => (parts.length ? `/${parts.join('/')}/` : '/');

/** Path of a page in a language. `key` is the English path, starting and ending with "/". */
export function localizedPath(lang, key = '/') {
  const map = SECTIONS[lang];
  let [first = '', ...rest] = split(key);
  if (MISSION_SECTIONS.has(first) && rest.length) rest = [missionSlug(rest[0], lang), ...rest.slice(1)];
  if (!map) return join(first ? [first, ...rest] : []);
  if (first in map) return join([map[first], ...rest]);
  return join([lang, first, ...rest]);
}

/** The other way round: { lang, key } of a site path, e.g. "/spielen/x/" → { lang: 'de', key: '/play/x/' }. */
export function routeOf(path) {
  const [first = '', ...rest] = split(path);
  const back = (en, r) => (MISSION_SECTIONS.has(en) && r.length ? [missionIdOf(r[0]), ...r.slice(1)] : r);
  for (const [lang, map] of Object.entries(SECTIONS)) {
    const en = Object.keys(map).find((k) => map[k] === first);
    if (en === undefined) continue;
    if (en === '' && rest.length) return { lang, key: join(rest) };
    return { lang, key: join(en ? [en, ...back(en, rest)] : rest) };
  }
  return { lang: DEFAULT_LANG, key: join(first ? [first, ...back(first, rest)] : []) };
}
