/** UI texts of site and engine. Story texts live in each mission's text/<lang>.json. */
import en from './en.json';
import de from './de.json';

export const LANGS = ['en', 'de'];
export const DEFAULT_LANG = 'en';
const DICTS = { en, de };

/** Text for a key, with {placeholders} filled in. Missing keys fail loudly in development. */
export function t(lang, key, vars = {}) {
  const s = DICTS[lang]?.[key] ?? DICTS[DEFAULT_LANG][key];
  if (s === undefined) throw new Error(`Missing UI text: ${key}`);
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

/** Path in a language: English has no prefix, German lives under /de/. `path` starts and ends with "/". */
export function localizedPath(lang, path = '/') {
  return lang === DEFAULT_LANG ? path : `/${lang}${path}`;
}

/** getStaticPaths entries for a [...lang] route: "/" (en) and "/de/". */
export function langPaths(extra = {}) {
  return LANGS.map((lang) => ({ params: { lang: lang === DEFAULT_LANG ? undefined : lang, ...extra.params }, props: { lang, ...extra.props } }));
}

/** A mission's localized field ({ en, de }) in a language. */
export const pick = (localized, lang) => localized[lang] ?? localized[DEFAULT_LANG];
