import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { openPassage, planPassages } from '../../tools/playtest-p1/passages.js';
import { passageVersion } from '../../tools/playtest-p1/passageVersion.js';
import { readDialogueJson } from '../../tools/playtest-p1/readDialogueJson.js';
import { createReader } from '../../tools/script-reader/reader.js';

const { fixture } = loadFixture();
const trace = readDialogueJson(new URL('../../tools/playtest-p1/validatedPlaythrough.json', import.meta.url));
const { plans, problem } = planPassages(fixture, trace);
const { refs } = fixture.dialogue;
const planOf = lineId => plans.find(plan => plan.lineId === lineId);

describe('entries from script passages', () => {
  it('has one plan per passage and reaches every entry through legal actions', () => {
    expect(problem).toBeNull();
    const reader = createReader(fixture, trace);
    const order = [...reader.events.filter(event => event.type === 'dialogue').map(event => event.lineId), ...reader.other.map(line => line.id)];
    expect(plans.map(plan => plan.lineId)).toEqual(order);
    for (const plan of plans) {
      if (plan.steps) expect(() => openPassage(fixture, trace.events, plan), plan.lineId).not.toThrow();
      else expect(() => openPassage(fixture, trace.events, plan)).toThrow();
    }
    // Lines which this run can never reach. A new one here needs a look.
    const { shown } = refs;
    const line = id => `stillgrund.${id}`;
    const pip = (topic, ...parts) => parts.map(part => `adventure.pip-talk.${topic}.${part}`);
    expect(plans.filter(plan => plan.reason).map(plan => plan.lineId).sort()).toEqual([
      // Looking for the prism before the monocle and with the bench cleared, or with more than two problems open.
      ...pip('prism.told', 'problem', 'ask'), ...pip('ring.sound', 'problem', 'ask', 'suggestion', 'clue', 'solution'),
      ...pip('ring.cabinet', 'clue'), 'adventure.pip-talk.which-more',
      // Putting the lens together before the workshop is tidy.
      ...pip('lens.bench', 'clue', 'solution'),
      // Needing light before the bloom is watered.
      ...pip('prism.garden', 'suggestion', 'clue', 'solution'), ...pip('prism.water', 'clue', 'solution'),
      // Register's list before the console, or the sound before the lift.
      ...pip('sound.ask-fork', 'suggestion', 'clue', 'solution'), 'adventure.pip-talk.recap.cabinet-lend-fork',
      ...pip('lift.search-magnet', 'clue', 'solution'), line('cabinet.choice.lift'), line('cabinet.register-lift'),
      line('cabinet.register-magnet-loan'), line('cabinet.register-more'), line('cabinet.choice.borrow-fork'),
      line('cabinet.register-fork-found'), line('cabinet.register-fork-lent'), line('lift.pip-unlocked-sound-ready'),
      line('core.pip-return'),
      // The run already carries the bloom to the dark corner and the prism to the empty mount.
      line('deck.pip-garden'), line('workshop.flick-mount'),
      // The run finds the prism before the workshop, so Pip's list begins with the goat.
      line('workshop.pip-list-start'), line('deck.pip-suspect-goat'),
      // The run ends on the Observation Deck and never returns to Flick.
      line('act1.flick-hat'),
      // Pairs and answers for items this run never brings together, or never carries to that figure.
      ...['monocle:lift-service-key', 'tuning-fork:lantern-bloom', 'tuning-fork:focusing-prism', 'tuning-fork:watering-can'].map(key => refs.case.pairs[key]),
      ...Object.values(shown).flatMap(answers => answers.default),
      ...['lift-service-key', 'watering-can', 'lantern-bloom', 'focusing-prism', 'resonance-lens'].flatMap(item => shown.register[item]),
      ...['tuning-fork', 'focusing-prism', 'resonance-lens'].flatMap(item => shown.ranke[item]),
      ...['watering-can', 'lantern-bloom', 'focusing-prism', 'resonance-lens'].flatMap(item => shown.ship[item]),
      ...['tuning-fork', 'lantern-bloom'].flatMap(item => shown.flick[item]),
      fixture.arrival.reactions.unpowered, refs.hint.spot,
    ].sort());
    // Register offers a list twice. Each entry leads to its own reply.
    expect(planOf(line('cabinet.choice.help-collect')).steps.at(-1)).toEqual({ do: 'choose', lineId: line('cabinet.choice.help-collect') });
    expect(planOf(line('cabinet.register-return')).steps).toEqual([{ do: 'talk', speaker: 'register' }]);
  });

  it('stops right before the line with the state the player would have', () => {
    const clue = planOf(fixture.rooms[fixture.goal.room].interactions[0].lineWithout);
    expect(clue.steps).toEqual([{ do: 'inspect', interaction: fixture.goal.interaction }]);
    const atConsole = openPassage(fixture, trace.events, clue).state;
    expect(atConsole.save).toMatchObject({ location: fixture.goal.room, inventory: [], searching: false });
    expect(atConsole.save.puzzle).toBeUndefined();

    // Every line of a scene can be entered on its own, with what the lines before it have handed over.
    const loan = openPassage(fixture, trace.events, planOf('stillgrund.cabinet.pip-loans')).state;
    expect(loan.save.story.playing).toMatchObject({ id: 'cabinet.catalogue-complete' });
    expect(loan.save.inventory).toEqual([{ room: fixture.echo.room, id: fixture.goal.needs }]);
    const echo = openPassage(fixture, trace.events, planOf('stillgrund.cabinet.echo-ship')).state;
    expect(echo.save.location).toBe(fixture.echo.room);
    expect(echo.save.puzzle.result).toBe('solved');
    expect(echo.save.found[fixture.echo.room]).toEqual(
      expect.arrayContaining(fixture.rooms[fixture.echo.room].laterSearches[0].items.map(({ id }) => id)));
    // The lift is an action of its own, in front of its close-up.
    const grille = planOf(refs.story.grille);
    expect(grille.steps).toEqual([{ do: 'open-lift' }, { do: 'inspect', interaction: 'lift-grille' }]);
    expect(openPassage(fixture, trace.events, planOf('stillgrund.upper.pip-arrival')).state).toMatchObject({ upper: true, save: { location: null } });
    // Consent is given only once its line is over.
    expect(openPassage(fixture, trace.events, planOf('stillgrund.workshop.ship-needs-beat')).state.save.story.heard).not.toContain(fixture.lowerDeck.beats.wind);
    // The drafts are read again for what the player could have said, and what they say about the reply needs no click before it.
    expect(planOf('stillgrund.deck.choice-ship').steps).toEqual([{ do: 'inspect', interaction: 'drafts' }, { do: 'choose', lineId: 'stillgrund.deck.choice-ship' }]);
    expect(planOf('stillgrund.act1.ship-piano').steps).toEqual([{ do: 'choose', lineId: 'stillgrund.act1.choice-piano' }]);
    expect(openPassage(fixture, trace.events, planOf('stillgrund.act1.pip-goat-crossed')).state.save.location).toBe(fixture.transfer.room);
  });

  it('refuses entries after the point where the recorded run no longer fits the game', () => {
    const broken = structuredClone(trace);
    const loan = 'stillgrund.cabinet.register-fork-loan';
    const index = broken.events.findIndex(event => event.lineId === loan);
    broken.events.splice(index, 1);
    const result = planPassages(fixture, broken);
    expect(result.problem).toMatch(/leave$/);
    expect(result.plans[0].steps).toEqual([]);
    // Register never gets to the loan, so nothing after it is offered.
    const lines = broken.events.filter(event => event.type === 'dialogue');
    const next = lines.findIndex(event => event.lineId === 'stillgrund.cabinet.pip-loans');
    expect(result.plans.slice(0, next).every(plan => plan.steps)).toBe(true);
    const rejected = lines.findIndex(event => event.lineId === refs.story.liftLocked);
    expect(result.plans.slice(rejected, lines.length).every(plan => plan.reason === 'run')).toBe(true);
    expect(() => openPassage(fixture, broken.events, planOf('stillgrund.cabinet.echo-ship'))).toThrow('leave');
  });

  it('changes the version with the text and with the run', () => {
    const version = passageVersion(fixture, trace);
    expect(passageVersion(loadFixture().fixture, structuredClone(trace))).toBe(version);
    const edited = structuredClone(fixture);
    edited.dialogue.lines['stillgrund.act1.pip-hobby'].text.de += ' Neu.';
    expect(passageVersion(edited, trace)).not.toBe(version);
    expect(passageVersion(fixture, { ...trace, events: trace.events.slice(1) })).not.toBe(version);
  });
});
