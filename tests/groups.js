import { readFileSync, readdirSync } from 'node:fs';

// Which tests belong to which part of the project, and which of them a change can break.
// Used by tests/check.js and playwright.config.js. Explained in tests/AGENTS.md.

export const PREVIEW_PORT = 4401;
export const READER_PORT = 4402;

/** Too slow for every push: only in the full run, or when the spec or the recorded walkthrough changes. */
export const FULL_ONLY = [
  'deck-light.spec.js',
  'dialogue-handover.spec.js',
  'playthrough.spec.js',
  'scene-dialogue-look.spec.js',
  'scene-dialogue-voice.spec.js',
  'scene-figures.spec.js',
];
const WALKTHROUGH = 'playthrough.spec.js';
const WALKTHROUGH_FILES = /^(tests\/e2e\/playthrough|tools\/playtest-p1\/validatedPlaythrough\.json$)/;

/** Unit tests of the preview and the tools. Everything else also guards the published game. */
export const TOOL_TESTS = [
  'tests/content/dialogueCatalogue.test.js',
  'tests/content/dialogueEdits.test.js',
  'tests/content/figures.test.js',
  'tests/content/passages.test.js',
  'tests/content/scriptDraft.test.js',
  'tests/content/scriptReader.test.js',
  'tests/engine/arrival.test.js',
  'tests/engine/pipTalk.test.js',
  'tests/engine/preload.test.js',
  'tests/engine/upperDeck.test.js',
];

const e2e = new URL('./e2e/', import.meta.url);

/** A browser spec belongs to the part whose server it talks to. */
export const specs = () => readdirSync(e2e).filter(name => name.endsWith('.spec.js')).map(name => {
  const source = readFileSync(new URL(name, e2e), 'utf8');
  const group = source.includes(`localhost:${PREVIEW_PORT}`) ? 'preview'
    : source.includes(`localhost:${READER_PORT}`) ? 'reader' : 'game';
  return { name, group };
});

const ALL = ['game', 'preview', 'reader'];
// First match wins. A path without a rule affects everything.
const RULES = [
  [/^docs\/stillgrund-script\//, ['reader']],
  [/\.md$|^(docs|assets-src|\.github|\.claude)\/|^(LICENSE|\.gitignore)$/, []],
  [/^tests\/(engine|content)\//, []],
  [/^tools\/(audio|check|images|lib|text)\//, []],
  [/^(tools\/script-reader\/|tests\/readerCheckout\.js$)/, ['reader']],
  // The site plays the preview's story, and the script reader shows its dialogue.
  [/^tools\/playtest-p1\//, ['preview', 'reader']],
  [/^(src\/(engine|i18n)|public\/missions)\//, ALL],
  [/^(src|public)\//, ['game', 'preview']],
];

/** Browser specs for these changed files. The published game is checked unless none of them reaches the browser. */
export function affectedSpecs(changed, all = specs()) {
  const groups = new Set();
  const names = new Set();
  for (const file of changed) {
    if (WALKTHROUGH_FILES.test(file)) names.add(WALKTHROUGH);
    const spec = file.match(/^tests\/e2e\/([^/]+\.spec\.js)$/);
    if (spec) names.add(spec[1]);
    else (RULES.find(([pattern]) => pattern.test(file))?.[1] ?? ALL).forEach(group => groups.add(group));
  }
  if (groups.size || names.size) groups.add('game');
  return all.filter(({ name, group }) => names.has(name) || (groups.has(group) && !FULL_ONLY.includes(name)))
    .map(({ name }) => name);
}
