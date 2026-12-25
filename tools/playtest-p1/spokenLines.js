/**
 * The lines of Act I that get a recording. The player's own replies stay silent, a line with a changing name in it
 * cannot be recorded, and the speaker examples of the preview are not part of the act.
 */
export const spokenLines = (lines) => Object.values(lines).filter(({ speaker, parameters, triggers }) =>
  speaker !== 'visitor' && !parameters.length && !triggers.some(({ event }) => event === 'speaker-example'));

/** Pip's help conversation is recorded in German only for now (owner decision 2026-12-25). In English it stays text. */
export const awaitsRecording = ({ id }, language) => language === 'en' && id.startsWith('adventure.pip-talk.');
