import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveDialogue } from '../../src/engine/dialogue.js';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { readDialogueJson } from '../../tools/playtest-p1/readDialogueJson.js';

const fixtureFile = 'tools/playtest-p1/fixture.json';
const pack = 'public/missions/small-misunderstanding';
const definition = readDialogueJson(fixtureFile);
const { fixture, assets } = loadFixture();
const { lines, refs } = fixture.dialogue;
/** A line of the published mission with recordings in both languages. */
const answer = 'epilogue.voice-stay';

/** Runs with a copy of the mission in which one text file can be changed. */
function withEditableText(file, run) {
  const temp = mkdtempSync(join(tmpdir(), 'glimmer-dialogue-'));
  try {
    const mission = join(temp, 'missions', definition.mission);
    mkdirSync(mission, { recursive: true });
    for (const path of ['mission.json', 'audio', 'rooms', 'helper.svg']) {
      symlinkSync(resolve(pack, path), join(mission, path));
    }
    cpSync(join(pack, 'text'), join(mission, 'text'), { recursive: true });
    const source = join(mission, 'text', file);
    const original = readFileSync(source, 'utf8');
    run(temp, source, original);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function atJsonPointer(location) {
  const [file, fragment] = location.split('#');
  return fragment.slice(1).split('/').reduce((value, part) =>
    value[part.replaceAll('~1', '/').replaceAll('~0', '~')], readDialogueJson(file));
}

describe('P5.2 shared dialogue catalogue', () => {
  it('covers the effective spoken and character-attributed lines in both languages', () => {
    expect(Object.keys(lines)).toHaveLength(503);
    expect(Object.values(lines).filter(line => line.triggers.some(({ event }) => event === 'speaker-example'))).toHaveLength(55);
    for (const line of Object.values(lines)) {
      expect(lines[line.id]).toBe(line);
      expect(fixture.mission.cast[line.speaker]).toBeDefined();
      expect(line.triggers.length).toBeGreaterThan(0);
      expect(Object.isFrozen(line.triggers)).toBe(true);
      for (const lang of ['en', 'de']) {
        const source = atJsonPointer(line.source[lang]);
        expect(line.text[lang]).toBe(typeof source === 'string' ? source : source.text);
        expect(resolveDialogue(lines, line.id, lang)?.text).toBe(line.text[lang]);
      }
    }
    expect(Object.isFrozen(lines)).toBe(true);
    expect(Object.isFrozen(refs.guidance.sliders)).toBe(true);
    expect(Object.values(lines).flatMap(({ source }) => Object.values(source))).not.toContain(
      fixtureFile + '#/ui/en/goal',
    );
    expect(Object.keys(lines)).not.toContain('observation-deck.dark-corner-without');
    expect(Object.keys(lines)).not.toContain('intro.ship-start');
    // Pip gives tips on everything else in a conversation of his own (pipTalk.test.js).
    expect(Object.keys(refs.guidance)).toEqual(['sliders', 'wiring']);
  });

  it('indexes each handover by event and binds it to its line, giver and inventory item', () => {
    const { examples, handovers } = fixture.dialogue;
    expect(Object.keys(handovers).sort()).toEqual([
      'arboretum.bloom-loan', 'arboretum.water-plant', 'cabinet.fork-loan', 'cabinet.fork-loan-later', 'cabinet.lodestone-loan', 'cabinet.lodestone-loan-early',
      'cabinet.monocle-return', 'cabinet.winding-key', 'cabinet.beetle',
      'observation-deck.find-prism', 'observation-deck.find-prism-with-list'].sort());
    const reply = examples['ranke-handover'].nodes.bloom.choices[0].response;
    expect(reply.handoverId).toBe('arboretum.bloom-loan');
    for (const [eventId, lineId, speaker, itemId, searchRequired, room] of [
      ['arboretum.bloom-loan', reply.lineId, 'ranke', 'lantern-bloom', false, 'arboretum'],
      ['arboretum.water-plant', 'stillgrund.garden.ranke-gift', 'ranke', 'lantern-bloom', false, 'arboretum'],
      ['cabinet.fork-loan', 'stillgrund.cabinet.register-fork-loan', 'register', 'tuning-fork', true, 'cabinet'],
      ['cabinet.fork-loan-later', 'stillgrund.cabinet.register-fork-lent', 'register', 'tuning-fork', true, 'cabinet'],
      ['cabinet.lodestone-loan', 'stillgrund.cabinet.register-loans', 'register', 'lodestone', true, 'cabinet'],
      ['cabinet.lodestone-loan-early', 'stillgrund.cabinet.register-magnet-loan', 'register', 'lodestone', true, 'cabinet'],
      ['cabinet.winding-key', 'stillgrund.cabinet.echo-register-beetle', 'register', 'music-box-key', true, 'cabinet'],
      ['cabinet.beetle', 'stillgrund.cabinet.echo-register-beetle', 'register', 'clockwork-beetle', true, 'cabinet'],
      ['cabinet.monocle-return', 'stillgrund.cabinet.register-monocle-handover', 'register', 'monocle', true, 'cabinet'],
      ['observation-deck.find-prism', 'stillgrund.deck.pip-prism', 'pip', 'focusing-prism', true, 'observation-deck'],
      ['observation-deck.find-prism-with-list', 'stillgrund.deck.pip-prism', 'pip', 'focusing-prism', true, 'observation-deck'],
    ]) {
      const handover = handovers[eventId];
      expect(handover).toMatchObject({ eventId, afterLineId: lineId, sourceSpeakerId: speaker, itemId, room, searchRequired });
      expect(atJsonPointer(handover.source)).toMatchObject({ eventId, sourceSpeakerId: speaker, itemId });
      expect(lines[lineId].speaker).toBe(speaker);
      expect(lines[lineId].triggers).toContainEqual({ ...handover, event: 'dialogue-handover' });
      const { items, handoverItem, laterSearches = [] } = fixture.rooms[room];
      expect([...items, handoverItem, ...laterSearches.flatMap(search => search.items)]).toContainEqual(expect.objectContaining({ id: itemId, inventory: true }));
    }
  });

  it('asks for each loan before Register hands it over, and only lends the fork and the lodestone', () => {
    const { lines: order, grants } = fixture.lowerDeck.events['cabinet.catalogue-complete'];
    expect(grants.map(({ itemId }) => itemId)).toEqual(['tuning-fork', 'lodestone']);
    for (const [request, { afterLineId }] of [['pip-fork-request', grants[0]], ['pip-magnet-request', grants[1]]]) {
      const asked = order.indexOf(`stillgrund.cabinet.${request}`);
      expect(asked).toBeGreaterThan(-1);
      expect(asked).toBeLessThan(order.indexOf(afterLineId));
    }
    // Before the console has been inspected nobody mentions the fork; it is asked for in a later talk.
    const { early, lend } = fixture.lowerDeck.beats;
    const before = fixture.lowerDeck.events[early];
    expect(before.grants.map(({ itemId }) => itemId)).toEqual(['lodestone']);
    expect(before.lines.map(id => lines[id].text.de).join(' ')).not.toMatch(/Stimmgabel/);
    expect(fixture.lowerDeck.events[lend].grants.map(({ itemId }) => itemId)).toEqual(['tuning-fork']);
    const ask = fixture.dialogue.conversations['cabinet.register-talk'].nodes.questions.choices.find(({ id }) => id === 'borrow-fork');
    expect(ask).toMatchObject({ when: 'forkToAsk', effect: 'lend', next: null });
    expect(lines[ask.labelId].text.de).toMatch(/Stimmgabel/);
    const { cabinet } = fixture.rooms;
    expect(cabinet.items.map(({ id }) => id)).not.toContain('monocle');
    // The monocle belongs to the second search, which has targets of its own.
    const [{ items: later }] = cabinet.laterSearches;
    expect(later.filter(item => item.inventory).map(({ id }) => id)).toEqual(['monocle', 'music-box-key']);
    expect(later.filter(({ id }) => cabinet.items.some(item => item.id === id))).toEqual([]);
    expect(cabinet.items.filter(item => item.inventory).map(({ id }) => id)).toEqual(['tuning-fork', 'lodestone', 'clockwork-beetle']);
  });

  it('plays both decks as written in the draft, voiced except for the replies of the player', () => {
    const draft = readDialogueJson('docs/stillgrund-script/act-i.de.json');
    // One short new line describes the service key in the tool case.
    const only = ['stillgrund.lift.pip-key-inspect'];
    for (const line of Object.values(lines).filter(({ id }) => /^stillgrund\.(cabinet|lift|core|upper|garden|deck|workshop|act1)\./.test(id))) {
      expect([line.id, line.voice]).toEqual([line.id, line.speaker === 'visitor' ? [] : ['en', 'de']]);
      if (!only.includes(line.id)) expect(line.text.de).toBe(draft.lines[line.id].text);
    }
    const events = Object.fromEntries(draft.scenes.flatMap(({ id, events = [] }) =>
      events.map(event => [`${id.replace('stillgrund.', '').replace('-corridor', '')}.${event.id}`, event.lines])));
    for (const [id, event] of Object.entries(fixture.lowerDeck.events)) {
      if (events[id]) expect([id, event.lines]).toEqual([id, events[id]]);
      else throw new Error(`${id} is not in the draft`);
    }
    // The ending reuses one line of the published mission, text and recordings unchanged.
    const reused = Object.values(lines).filter(({ id }) => id.startsWith('epilogue.'));
    expect(reused.map(({ id }) => id)).toEqual([answer]);
    for (const line of reused) {
      expect(line.voice).toEqual(['en', 'de']);
      expect(line.text.de).toBe(draft.lines[line.id].text);
    }
  });

  it('tells a story of its own, without the old mission or a hint at later acts', () => {
    const shown = JSON.stringify([lines, fixture.ui, fixture.arrival.ui, fixture.lowerDeck.ui].map(part => Object.values(part)
      .map(entry => entry.text ?? entry)));
    expect(shown).not.toMatch(/Delegation|Hush|Stillsänger|Quiet.Singers|Prototyp|\bAkt I|\bAct I/);
  });

  it('keeps alternate replies, guidance levels, inspections and repeated triggers identifiable', () => {
    // Flick's clue plays in a scene, when the mount is looked at again and when Flick is asked.
    expect(lines[refs.story.emptyMount].triggers.map(({ event }) => event)).toEqual(['story-beat', 'story-reaction', 'story-reaction']);
    expect(refs.guidance.wiring).toHaveLength(3);
    expect(Object.keys(refs.inspect).sort()).toEqual(
      ['clockwork-beetle', 'focusing-prism', 'lantern-bloom', 'lift-service-key', 'lodestone', 'monocle', 'music-box-key', 'resonance-lens', 'scanner-cell', 'tuning-fork', 'watering-can']);
    expect(Object.keys(refs.mismatch)).toHaveLength(3);
    expect(lines[refs.hint.item].parameters).toEqual(['item', 'name']);
    expect(resolveDialogue(lines, refs.hint.item, 'de', { name: 'Pip', item: 'Monokel' }).text).toBe('Pip sucht: Monokel');
  });

  it('answers every failed combination and every shown item', () => {
    const { pairs, retry } = refs.case;
    const inventory = Object.keys(refs.inspect).filter(id => id !== 'scanner-cell');
    expect(pairs['monocle:lantern-bloom']).toBe(pairs['lantern-bloom:monocle']);
    expect(Object.keys(pairs).flatMap(key => key.split(':')).filter(id => !inventory.includes(id))).toEqual([]);
    expect(pairs[fixture.recipe.inputs.join(':')]).toBeUndefined();
    expect(pairs[fixture.winding.join(':')]).toBeUndefined();
    expect(retry).toHaveLength(6);
    expect(Object.keys(refs.shown)).toEqual(['pip', 'register', 'ranke', 'ship', 'flick']);
    for (const [speaker, answers] of Object.entries(refs.shown)) {
      // The service key is used up at the lift, before anyone can go upstairs with it.
      const known = inventory.filter(id => !['ranke', 'flick'].includes(speaker) || id !== 'lift-service-key');
      expect(Object.keys(answers).sort(), speaker).toEqual(['default', ...known].sort());
      for (const ids of Object.values(answers)) expect(lines[ids[0]].speaker).toBe(speaker);
    }
  });

  it('reflects one changed source in the reader entry and in the game resolver, with current recordings only', () => {
    withEditableText('story.json', (publicDir, source, original) => {
      const id = answer;
      const translated = JSON.parse(original);
      translated.lines[id].text.en = 'This line was edited for a local review.';
      writeFileSync(source, JSON.stringify(translated));
      const { fixture: changed, assets: changedAssets } = loadFixture(publicDir, definition);
      expect(changed.dialogue.lines[id].text.en).toBe(translated.lines[id].text.en);
      expect(resolveDialogue(changed.dialogue.lines, id, 'en')).toMatchObject({
        text: translated.lines[id].text.en, voiced: false,
      });
      expect(resolveDialogue(changed.dialogue.lines, id, 'de')).toMatchObject({ voiced: true });
      expect(assets.has(`missions/${definition.mission}/audio/voice/en/${id}.mp3`)).toBe(true);
      expect(changedAssets.has(`missions/${definition.mission}/audio/voice/en/${id}.mp3`)).toBe(false);
    });
  });

  it('resolves reused recordings and selected replies through the same speaker example catalogue', () => {
    const { warming, hum } = fixture.dialogue.examples.core.nodes;
    const id = warming.line.lineId;
    expect(id).toBe('core-enter.ship-warming');
    expect(lines[id].triggers).toEqual([expect.objectContaining({ event: 'speaker-example', room: 'core' })]);
    expect(resolveDialogue(lines, hum.choices[0].labelId, 'de')).toMatchObject({ speaker: 'visitor', voiced: false });
    withEditableText('core.json', (publicDir, source, original) => {
      const translated = JSON.parse(original);
      translated.lines[id].text.en = 'Changed recording text.';
      writeFileSync(source, JSON.stringify(translated));
      const { fixture: changed, assets: changedAssets } = loadFixture(publicDir, definition);
      expect(resolveDialogue(changed.dialogue.lines, id, 'en')).toMatchObject({ text: 'Changed recording text.', voiced: false });
      expect(resolveDialogue(changed.dialogue.lines, id, 'de')).toMatchObject({ voiced: true });
      expect(changedAssets.has(`missions/${definition.mission}/audio/voice/en/${id}.mp3`)).toBe(false);
    });
  });

  it('diagnoses missing translations and duplicate IDs at the source, before JSON discards a duplicate', () => {
    withEditableText('story.json', (publicDir, source, original) => {
      const id = answer;
      const translated = JSON.parse(original);
      delete translated.lines[id].text.en;
      writeFileSync(source, JSON.stringify(translated));
      expect(() => loadFixture(publicDir, definition)).toThrow(
        `text/story.json#/lines/${id}/text/en: missing en translation for ${id}`,
      );
      const duplicate = original.replace('"lines": {', `"lines": { "${id}": {"text":"duplicate"},`);
      expect(duplicate).not.toBe(original);
      writeFileSync(source, duplicate);
      expect(() => loadFixture(publicDir, definition)).toThrow(
        new RegExp(`text/story\\.json:\\d+:\\d+#/lines/${id}: duplicate key ${id}; first at`),
      );
    });
  });

  it('diagnoses unresolved fixture references and a missing draft in both languages', () => {
    const changed = structuredClone(definition);
    changed.ui.en.mismatches['invented-item:lens-socket'] = 'Test';
    changed.ui.de.mismatches['invented-item:lens-socket'] = 'Test';
    delete changed.ui.en.mountReady;
    delete changed.ui.de.mountReady;
    expect(() => loadFixture('public', changed)).toThrow(new RegExp([
      'fixture.json#/ui/en/mountReady: missing en translation',
      'fixture.json#/ui/de/mountReady: missing de translation',
      'fixture.json#/ui/en/mismatches/invented-item:lens-socket: unresolved item',
    ].join('[\\s\\S]*')));
  });
});
