import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../tools/playtest-p1/loadFixture.js';
import { roomForVisit } from '../../src/engine/roomVisit.js';
import { factsOf, knownReplies, objectiveOf, repliesLeft, storyTalkOf } from '../../tools/playtest-p1/objective.js';
import { checkpoint, exampleRun, finishBeat, restore, snapshot } from '../../tools/playtest-p1/runs.js';

const { fixture } = loadFixture();
const { goal, echo, garden, lowerDeck, recipe, transfer, circuit, tuning } = fixture;
const [grille, panel] = lowerDeck.lift.fixtures;
const [resonance] = fixture.rooms[echo.room].laterSearches;
const resume = store => restore(fixture, 'rev', snapshot(store, 'rev', 'de')).store;
const carried = store => store.state.save.inventory.map(({ id }) => id);
const { early, lend } = lowerDeck.beats;
const heard = (store, id) => store.state.save.story.heard.includes(id);
const beat = store => store.state.save.story.playing?.id ?? null;

/** Every action is followed by a reload, so each state in between has to survive one. */
class Player {
  constructor() { this.store = checkpoint(fixture, 'start'); }
  hear(...expected) {
    for (const id of expected) {
      expect(beat(this.store)).toBe(id);
      for (const line of lowerDeck.events[id].lines.keys()) {
        this.store = resume(this.store);
        expect(this.store.state.save.story.playing).toEqual({ id, line });
        expect(this.store.advanceBeat(id, line)).toBe(true);
      }
    }
    this.store = resume(this.store);
    expect(beat(this.store)).toBeNull();
  }
  enter(room, ...beats) { expect(this.store.visit(room)).toBe(true); this.hear(...beats); }
  leave() { expect(this.store.leave()).toBe(true); }
  search(room, ...beats) {
    if (!this.store.state.save.searching) expect(this.store.search()).toBe(true);
    const found = this.store.found(room);
    for (const item of this.store.rooms[room].items.filter(({ id }) => !found.includes(id))) expect(this.store.markFound(room, item)).toBe(true);
    this.hear(...beats);
  }
  /** The second search, on request like the first. A reload after each find must not lose or repeat one. */
  tidy() {
    expect(this.store.search()).toBe(true);
    for (const item of resonance.items) {
      expect(carried(this.store)).not.toContain('monocle');
      expect(this.store.markFound(echo.room, item)).toBe(true);
      this.store = resume(this.store);
      expect(this.store.markFound(echo.room, item)).toBe(false);
    }
    this.hear('cabinet.echo-key', 'cabinet.monocle-return');
    expect(carried(this.store)).toContain('monocle');
  }
  objective() { return objectiveOf(fixture, this.store.state); }
  use(spot, item, ...beats) { expect(this.store.useFixture(spot.id, item)).toBe(true); this.hear(...beats); }
}

const parts = {
  borrow(player) {
    player.enter(echo.room, 'cabinet.first-visit');
    // Nobody asks for the fork before the console has shown that it is needed.
    const known = player.store.state.save.story.inspected.includes(goal.interaction);
    player.search(echo.room, known ? 'cabinet.catalogue-complete' : early);
    expect(carried(player.store)).toEqual(known ? [goal.needs, grille.needs] : [grille.needs]);
    player.leave();
  },
  clear(player) {
    player.enter(goal.room, 'core.first-visit');
    player.search(goal.room, 'core.console-cleared');
    player.store.inspect(goal.room, goal.interaction);
    player.store = resume(player.store);
    player.leave();
  },
  tune(player) {
    if (!carried(player.store).includes(goal.needs)) {
      player.enter(echo.room, ...(heard(player.store, 'cabinet.return') ? [] : ['cabinet.return']));
      expect(player.store.playBeat(lend)).toBe(true);
      player.hear(lend);
      expect(carried(player.store)).toContain(goal.needs);
      expect(player.store.playBeat(lend)).toBe(false);
      player.leave();
    }
    player.enter(goal.room);
    expect(player.store.useInteraction(goal.room, { id: goal.interaction }, goal.needs)).toBe(true);
    player.hear('core.insert-fork');
    expect(player.store.tune('change', tuning.target)).toBe(true);
    expect(player.store.acknowledgeTuning()).toBe(true);
    player.hear('core.sound-ready');
    player.leave();
  },
  lift(player) {
    const sound = player.store.state.save.announced;
    player.use(grille, grille.needs, 'lift.retrieve-key');
    player.use(panel, panel.needs, sound ? 'lift.unlock-lift-sound-ready' : 'lift.unlock-lift');
  },
};

describe('what the player can say', () => {
  const facts = player => factsOf(fixture, player.store.state);
  const offered = dialogue => dialogue.nodes.questions.choices.filter(({ hidden }) => !hidden).map(({ id }) => id);
  /** The line someone starts with, and the replies on offer. */
  function talk(player) {
    const { dialogue } = storyTalkOf(fixture, facts(player));
    return [dialogue.nodes.questions.line?.lineId.split('.').at(-1), offered(dialogue)];
  }
  const inCabinet = (player, ...beats) => { player.enter(echo.room, ...beats); const said = talk(player); player.leave(); return said; };
  const lookAtLift = (player) => { player.store.inspect(lowerDeck.lift.place, panel.id); player.hear('lift.first-inspection'); };

  it('knows every fact that a reply or an opening line waits for', () => {
    const known = Object.keys(facts(new Player()));
    const talks = [fixture.dialogue.questions, ...Object.values(fixture.dialogue.conversations)];
    for (const { prompts = {}, nodes } of talks) {
      expect(known).toEqual(expect.arrayContaining([...Object.keys(prompts), ...nodes.questions.choices.flatMap(({ when }) => when ?? [])]));
    }
  });

  it('mentions the fork and the lift to Register only once they are known, and as long as they are missing', () => {
    let player = new Player();
    expect(inCabinet(player, 'cabinet.first-visit')).toEqual(['register-questions', ['curiosity', 'search']]);
    lookAtLift(player);
    expect(inCabinet(player)).toEqual(['register-questions', ['lift', 'curiosity', 'search']]);
    parts.clear(player);
    expect(inCabinet(player)).toEqual(['register-questions', ['fork', 'lift', 'curiosity', 'search']]);

    player = new Player();
    parts.borrow(player);
    expect(inCabinet(player, 'cabinet.return')).toEqual(['register-return', ['curiosity']]);
    // The lift is seen only after the list is complete, and Register still listens.
    lookAtLift(player);
    expect(inCabinet(player)).toEqual(['register-return', ['lift', 'curiosity']]);
    parts.clear(player);
    expect(inCabinet(player)).toEqual(['register-more', ['lift', 'curiosity', 'borrow-fork']]);
    player.use(grille, grille.needs, 'lift.retrieve-key');
    expect(inCabinet(player)).toEqual(['register-more', ['curiosity', 'borrow-fork']]);
    parts.tune(player);
    expect(inCabinet(player, 'cabinet.echo-visit')).toEqual(['register-resonance-questions', ['compartments', 'search']]);
    player.enter(echo.room);
    player.tidy();
    expect(talk(player)).toEqual(['register-return', ['curiosity']]);
  });

  it('asks the ship about the sound console only before the Core has been visited', () => {
    const player = new Player();
    const { questions } = fixture.dialogue;
    const asks = () => offered(knownReplies(questions, facts(player)));
    expect(asks()).toEqual(['signal', 'sound', 'cake', 'start']);
    player.enter(echo.room, 'cabinet.first-visit');
    player.leave();
    expect(asks()).toEqual(['signal', 'sound', 'cake']);
    player.enter(goal.room, 'core.first-visit');
    player.leave();
    expect(asks()).toEqual(['signal', 'cake']);
    // Nothing is left to say once both have been answered.
    const left = used => repliesLeft(knownReplies(questions, facts(player)), { node: 'questions', used });
    expect(left(['questions:0'])).toBe(true);
    expect(left(['questions:0', 'questions:2'])).toBe(false);
  });

  it('keeps Ranke’s questions open after the bloom has been watered', () => {
    const player = new Player();
    parts.borrow(player);
    parts.lift(player);
    player.store.takeLift();
    player.hear('upper.arrival');
    player.enter(garden.room, 'arboretum.first-visit');
    expect(storyTalkOf(fixture, facts(player))).toBeNull();
    player.store.markFound(garden.room, { id: garden.needs });
    player.hear('arboretum.can-found');
    player.search(garden.room, 'arboretum.search-complete');
    expect(talk(player)).toEqual([undefined, ['bloom', 'sandal']]);
    player.store.useInteraction(garden.room, { id: garden.interaction }, garden.needs);
    player.hear('arboretum.water-plant');
    expect(talk(player)).toEqual(['ranke-return', ['bloom', 'sandal']]);
  });
});

describe('the lower deck', () => {
  it.each([
    ['borrow', 'clear', 'tune', 'lift'], ['borrow', 'lift', 'clear', 'tune'], ['clear', 'borrow', 'lift', 'tune'], ['clear', 'borrow', 'tune', 'lift'],
  ])('can be finished in the order %s, %s, %s, %s with a reload after every line', (...order) => {
    const player = new Player();
    for (const part of order) parts[part](player);
    expect(carried(player.store)).toEqual([grille.needs]);
    expect(player.store.state.save.consumed.map(({ id }) => id).sort()).toEqual([goal.needs, panel.needs].sort());
    // The upper deck is open before the second search.
    expect(player.objective()).toBe('cabinetChanged');
    expect(player.store.takeLift()).toBe(true);
    player.hear('upper.arrival');
    expect(player.store.takeLift()).toBe(true);
    player.enter(echo.room, 'cabinet.echo-visit');
    expect(player.objective()).toBe('resonanceTalk');
    player.tidy();
    player.leave();
    player.enter(echo.room, ...(heard(player.store, 'cabinet.return') ? [] : ['cabinet.return']));
    player.leave();
    player.enter(goal.room, 'core.return-tuned');
    player.leave();
    player.enter(goal.room);
    expect(carried(player.store)).toEqual([grille.needs, ...fixture.winding, 'monocle']);
  });

  it('has no dead end when the upper deck comes first, and needs the second search for the lens', () => {
    const player = new Player();
    parts.borrow(player);
    parts.lift(player);
    expect(player.store.takeLift()).toBe(true);
    player.hear('upper.arrival');
    player.enter(garden.room, 'arboretum.first-visit');
    expect(player.objective()).toBe('garden');
    expect(player.store.markFound(garden.room, { id: garden.needs })).toBe(true);
    player.hear('arboretum.can-found');
    player.search(garden.room, 'arboretum.search-complete');
    expect(player.objective()).toBe('water');
    expect(player.store.useInteraction(garden.room, { id: garden.interaction }, garden.needs)).toBe(true);
    player.hear('arboretum.water-plant');
    player.leave();
    player.enter(transfer.room, 'observation-deck.first-visit');
    player.search(transfer.room, 'observation-deck.tidied');
    expect(player.store.useInteraction(transfer.room, { id: transfer.interaction }, transfer.needs)).toBe(true);
    player.hear('observation-deck.place-bloom');
    for (const item of fixture.rooms[transfer.room].laterSearches[0].items) expect(player.store.markFound(transfer.room, item)).toBe(true);
    player.hear('observation-deck.find-prism');
    player.leave();
    player.enter(circuit.room, 'workshop.first-visit-with-list');
    player.search(circuit.room, 'workshop.bench-cleared');
    expect(player.store.combine(...recipe.inputs)).toBe(false);
    expect(player.objective()).toBe('missingRingSound');
    player.leave();
    expect(player.store.takeLift()).toBe(true);
    // Without the sound nothing has changed in the Cabinet.
    player.enter(echo.room, 'cabinet.return');
    expect(player.store.search()).toBe(false);
    expect(player.store.markFound(echo.room, resonance.items[0])).toBe(false);
    player.leave();
    parts.clear(player);
    parts.tune(player);
    expect(player.store.takeLift()).toBe(true);
    expect(player.objective()).toBe('missingRing');
    expect(player.store.takeLift()).toBe(true);
    player.enter(echo.room, 'cabinet.echo-visit');
    player.tidy();
    player.leave();
    expect(player.store.takeLift()).toBe(true);
    expect(player.objective()).toBe('transferDone');
    expect(player.store.combine(...recipe.inputs)).toBe(true);
    player.store = resume(player.store);
    player.enter(circuit.room);
    expect(player.store.useInteraction(circuit.room, { id: circuit.interaction }, circuit.needs)).toBe(true);
    player.hear('workshop.install-lens');
    expect(player.store.wire('assist')).toBe(true);
    player.hear('workshop.sender-powered');
    expect(player.store.state.save.circuit.result).toBe('assisted');
  });

  it('changes the Cabinet into a search of twelve, seven of them painted into the change (owner decision)', () => {
    expect(resonance.items).toHaveLength(12);
    const painted = resonance.items.filter(item => item.sign);
    expect(painted).toHaveLength(7);
    const { width, height } = fixture.rooms[echo.room].scene;
    for (const { bbox, patch } of painted) {
      expect(bbox[0] >= 0 && bbox[1] >= 0 && bbox[2] < width && bbox[3] < height).toBe(true);
      expect(patch[0] >= 0 && patch[1] >= 0 && patch[2] < width && patch[3] < height).toBe(true);
    }
    // Before the change they belong to the hidden targets; the room draws their patches only with the change (Room.vue).
    const first = roomForVisit(fixture.rooms[echo.room], checkpoint(fixture, 'start').state.save);
    expect(first.hidden.filter(item => item.sign)).toEqual(painted);
  });

  it('keeps the second search after leaving midway and never lists an earlier find', () => {
    const store = checkpoint(fixture, 'echo');
    // The test entry opens where Register asks for help. Nothing is searched while they speak.
    expect(store.state.save.story.playing).toEqual({ id: 'cabinet.echo-visit', line: 0 });
    expect(store.search()).toBe(false);
    finishBeat(store);
    expect(store.search()).toBe(true);
    expect(store.markFound(echo.room, resonance.items[0])).toBe(true);
    for (const item of store.rooms[echo.room].items) expect(store.markFound(echo.room, item)).toBe(false);
    expect(store.leave()).toBe(true);
    const next = resume(store);
    expect(next.visit(echo.room)).toBe(true);
    // No welcome and no return line in the middle of the search. It simply continues.
    expect(beat(next)).toBeNull();
    expect(next.state.save.searching).toBe(true);
    expect(roomForVisit(next.rooms[echo.room], next.state.save).targets).toEqual(resonance.items);
  });

  it('moves the task on with the last find, before Register has handed over the fork', () => {
    const player = new Player();
    parts.clear(player);
    player.enter(echo.room, 'cabinet.first-visit');
    expect(player.store.search()).toBe(true);
    for (const { id } of player.store.rooms[echo.room].items) player.store.markFound(echo.room, { id });
    expect(carried(player.store)).not.toContain(goal.needs);
    expect(player.objective()).toBe('returnWith');
  });

  it('lends each item once, exactly when its line is over', () => {
    const player = new Player();
    parts.clear(player);
    player.enter(echo.room, 'cabinet.first-visit');
    expect(player.store.search()).toBe(true);
    for (const item of player.store.rooms[echo.room].items) player.store.markFound(echo.room, item);
    const { lines, grants } = lowerDeck.events['cabinet.catalogue-complete'];
    const lent = [];
    for (const [index, line] of lines.entries()) {
      expect(player.store.leave()).toBe(false);
      expect(player.store.advanceBeat('cabinet.catalogue-complete', index)).toBe(true);
      expect(player.store.advanceBeat('cabinet.catalogue-complete', index)).toBe(false);
      lent.push(...grants.filter(({ afterLineId }) => afterLineId === line).map(({ itemId }) => itemId));
      expect(carried(player.store)).toEqual(lent);
      player.store = resume(player.store);
    }
    expect(lent).toEqual([goal.needs, grille.needs]);
    expect(player.store.playBeat('cabinet.catalogue-complete')).toBe(false);
    // Hearing the scene again would not lend a second fork.
    expect(player.store.playBeat('cabinet.catalogue-complete', true)).toBe(true);
    finishBeat(player.store);
    expect(carried(player.store)).toEqual(lent);
  });

  it('lends the fork later only on request, and only once the console has been inspected', () => {
    const player = new Player();
    parts.borrow(player);
    player.enter(echo.room, 'cabinet.return');
    expect(player.store.playBeat(lend)).toBe(false);
    player.leave();
    parts.clear(player);
    expect(player.store.playBeat('cabinet.catalogue-complete')).toBe(false);
    player.enter(echo.room);
    expect(player.store.playBeat(lend)).toBe(true);
    // Leaving in the middle of the line keeps the request open instead of losing the fork.
    player.store = resume(player.store);
    expect(carried(player.store)).toEqual([grille.needs]);
    player.hear(lend);
    expect(carried(player.store).sort()).toEqual([grille.needs, goal.needs].sort());
  });

  it('keeps the run when the page is reloaded while the memory is heard again', () => {
    const { lines } = fixture.lowerDeck.events[fixture.lowerDeck.beats.echo];
    for (const step of ['memory', 'workshop']) {
      let store = checkpoint(fixture, step);
      if (step === 'workshop') {
        expect(store.combine(...fixture.recipe.inputs)).toBe(true);
        while (store.state.save.location) store.leave();
        store.takeLift();
        store.visit(echo.room);
        finishBeat(store);
      }
      const before = carried(store);
      expect(store.playBeat(fixture.lowerDeck.beats.echo, true)).toBe(true);
      for (const line of lines.keys()) {
        store = resume(store);
        expect(store.state.save.story.playing).toEqual({ id: fixture.lowerDeck.beats.echo, line });
        store.advanceBeat(fixture.lowerDeck.beats.echo, line);
      }
      expect(store.state.save.story.playing).toBeNull();
      expect(carried(resume(store))).toEqual(before);
    }
  });

  it('keeps the second search out of speaker examples, which have no story beats', () => {
    const store = exampleRun(fixture, 'core');
    if (store.state.save.location !== goal.room) store.visit(goal.room);
    store.select(goal.needs);
    expect(store.useInteraction(goal.room, { id: goal.interaction }, goal.needs)).toBe(true);
    expect(store.tune('assist') && store.acknowledgeTuning()).toBe(true);
    store.leave();
    expect(store.visit(echo.room)).toBe(true);
    expect(store.search()).toBe(false);
    expect(resume(store).state.save.story.quiet).toBe(true);
  });

  it('keeps every item after a wrong use and needs no inspection first', () => {
    const store = checkpoint(fixture, 'lift');
    const before = store.state.save;
    for (const [spot, item] of [[grille.id, goal.needs], [panel.id, grille.needs], [panel.id, goal.needs], [panel.id, panel.needs]]) {
      expect(store.useFixture(spot, item)).toBe(false);
    }
    expect(store.state.save).toBe(before);
    expect(store.takeLift()).toBe(false);
    const player = new Player();
    parts.borrow(player);
    parts.lift(player);
    expect(player.store.takeLift()).toBe(true);
  });

  it('rejects saves with loans, keys or story beats that were not earned', () => {
    const raw = JSON.parse(snapshot(checkpoint(fixture, 'start'), 'rev', 'de'));
    const reject = change => {
      const data = structuredClone(raw);
      change(data);
      expect(() => restore(fixture, 'rev', JSON.stringify(data))).toThrow();
    };
    reject(data => data.save.inventory.push({ room: echo.room, id: grille.needs }));
    reject(data => data.save.inventory.push({ room: lowerDeck.lift.place, id: panel.needs }));
    reject(data => { data.save.used = { [lowerDeck.lift.place]: [panel.id] }; });
    reject(data => { data.upper = true; });
    reject(data => data.save.story.heard.push('cabinet.catalogue-complete'));
    reject(data => data.save.story.heard.push(lend));
    reject(data => { data.save.story.playing = { id: 'lift.unlock-lift', line: 0 }; });
    reject(data => { data.save.inventory.push({ room: echo.room, id: 'monocle' }); });
    reject(data => data.save.story.heard.push('cabinet.echo-visit'));
    reject(data => data.save.story.heard.push('cabinet.monocle-return'));
  });

  it('hands over the monocle only for the second search', () => {
    for (const step of ['carrying', 'lift', 'upper', 'echo']) expect(carried(checkpoint(fixture, step))).not.toContain('monocle');
    for (const step of ['memory', 'workshop']) expect(carried(resume(checkpoint(fixture, step)))).toContain('monocle');
  });

  it('welcomes the player again after turning back from a room without pictures', () => {
    const store = checkpoint(fixture, 'start');
    expect(store.visit(echo.room)).toBe(true);
    expect(store.leave()).toBe(false);
    expect(store.turnBack()).toBe(true);
    expect(beat(resume(store))).toBeNull();
    expect(store.visit(echo.room)).toBe(true);
    expect(beat(store)).toBe('cabinet.first-visit');
  });

  it('keeps every speaker example across a reload', () => {
    for (const [id, { handoverId }] of Object.entries(fixture.dialogue.examples)) {
      const raw = snapshot(exampleRun(fixture, id), 'rev', 'de');
      expect(() => restore(fixture, 'rev', raw, handoverId), id).not.toThrow();
    }
  });
});
