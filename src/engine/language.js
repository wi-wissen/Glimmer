/**
 * Language selection: English is the default. German is used when any of the browser's preferred
 * languages is German (de, de-DE, de-AT, de-CH, …). A stored manual choice always wins.
 */
export const LANGUAGES = ['en', 'de'];

/** @param {readonly string[]} browserLanguages e.g. navigator.languages */
export function detectLanguage(browserLanguages = []) {
  return browserLanguages.some((l) => /^de(-|$)/i.test(l)) ? 'de' : 'en';
}

/** @param {string|null|undefined} stored @param {readonly string[]} browserLanguages */
export function resolveLanguage(stored, browserLanguages) {
  return LANGUAGES.includes(stored) ? stored : detectLanguage(browserLanguages);
}
