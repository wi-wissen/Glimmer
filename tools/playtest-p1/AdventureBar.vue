<template>
  <PanelFrame v-if="!view.ready" free class="glimmer-bar" :title="view.roomName" :back="view.searching && view.room.exitBox ? ui.backRoom : ui.back" @leave="leave">
    <template #inventory>
      <ToolCase inert :ui="ui" :entries="visibleEntries" :selected="view.selectedInv" />
    </template>
  </PanelFrame>
  <PanelFrame v-else class="glimmer-bar" :listing="showList && !replay" :replay="replay || canOpenList" :title="view.roomName" :progress="progress" :hint="view.hintTargetText"
    :back="view.searching && view.room.exitBox ? ui.backRoom : view.searching || !view.room.exitBox ? ui.back : ''" @leave="leave" @ask="view.closeBubble()"
    :pip="showList ? (view.charge < 1 ? 'wait' : 'search') : 'tips'" :charge="showList ? view.charge : null" @hint="askHint" @companion="playtest.remarkIn(view, playtest.pipReaction())">
    <button v-if="canOpenList" type="button" class="memory-replay" :class="{ slim: canSeeEnding }" @click="view.beginSearch()">
      <ClipboardList aria-hidden="true" />{{ playtest.deckUi.openList }}</button>
    <button v-else-if="canReplayMemory" type="button" class="memory-replay"
      @click="playMemory"><Music2 aria-hidden="true" />{{ ui.replay }}</button>
    <button v-if="canSeeEnding" ref="ending" type="button" class="memory-replay" :class="{ slim: showList || canOpenList }" @click="ending = 'again'"><ScrollText aria-hidden="true" />{{ closingUi.open }}</button>
    <ItemList v-if="showList" :class="{ dense: orders.length > 4,}" ref="list" class="finds" :items="orders" :selected="view.selectedItem"
      :hinted="view.hintedItem" @select="view.selectedItem = $event" />
    <template #inventory>
      <ToolCase ref="case" :ui="ui" :entries="visibleEntries" :selected="view.selectedInv" @select="view.selectInventory($event)" />
    </template>
  </PanelFrame>
  <DebugSkip v-if="view.ready && showList" search :inert="playtest.conversing || null" @skip="skipSearch" />
  <ClosingScreen v-if="ending" :music="ending === 'live'" @close="closeEnding" @replay="replayEnding" />
  <CircuitPanel v-if="wiring" @close="closeCircuit" />
  <TuningConsole v-if="open && puzzle" :config="game.roomSession.tuning" :puzzle="puzzle"
    @change="tune('change', $event)" @assist="tune('assist')" @reset="tune('reset')" @close="closeConsole" />
</template>

<script>
import DebugSkip from './DebugSkip.vue';
import CircuitPanel from './CircuitPanel.vue';
import ClosingScreen from './closing/ClosingScreen.vue';
import closing from './closing/closing.json';
import PanelFrame from './PanelFrame.vue';
import TuningConsole from './TuningConsole.vue';
import { ClipboardList, Music2, ScrollText } from 'lucide-vue-next';
import ItemList from '../../src/game/ui/ItemList.vue';
import ToolCase from './ToolCase.vue';
import { openOrders } from '../../src/engine/progress.js';
import { OPEN_ORDERS } from './objective.js';

export default {
  name: 'AdventureBar',
  components: { DebugSkip, CircuitPanel, ClosingScreen, PanelFrame, ClipboardList, Music2, ScrollText, TuningConsole, ToolCase, ItemList },
  inject: { view: 'roomView', game: 'game', playtest: 'playtest' },
  emits: ['settings'],
  /** `ending`: the closing screen, `live` when the act has just ended or `again` from its button. */
  data() { return { open: false, wiring: false, ending: null }; },
  mounted() {
    this.game.unlockAudio();
    if (this.view.ready) this.announceResult();
  },
  watch: {
    'view.ready'(ready) { if (ready) this.announceResult(); },
    /** What a story beat leads to: the console opens, the ship waits for an answer, the mission is over. */
    'playtest.beat'(now, before) {
      if (now || !before || !this.view.ready) return;
      const { lowerDeck: { beats }, goal } = this.game.roomSession;
      if (before.id === beats.insert && this.view.room.id === goal.room && this.puzzle && !this.puzzle.result) {
        this.openConsole(this.view.room.interactions.find(spot => spot.id === goal.interaction));
      } else if (before.id === beats.confession) this.playtest.address();
      else if (before.id === beats.farewell && this.playtest.facts.complete) this.ending = 'live';
    },
  },
  computed: {
    visibleEntries() {
      return this.view.inventory.filter(entry =>
        !this.playtest.caseFlights.some(flight => flight.itemId === entry.id && !flight.landed));
    },
    puzzle() { return this.view.store.state.save.puzzle; },
    ui() { return this.playtest.ui; },
    dialogue() { return this.game.roomSession.dialogue.refs; },
    beats() { return this.game.roomSession.lowerDeck.beats; },
    events() { return this.game.roomSession.lowerDeck.events; },
    closingUi() { return closing.ui[this.playtest.lang]; },
    replay() { return Boolean(this.canReplayMemory || (this.canSeeEnding && !this.showList)); },
    /** Where the act has ended the player can look at its closing screen again, also next to a list that is not done. */
    canSeeEnding() { return this.playtest.facts.complete && this.view.room.id === this.events[this.beats.farewell].room; },
    canReplayMemory() { return this.view.room.id === this.game.roomSession.echo.room && this.playtest.memoryHeard && !this.view.searching; },
    progress() {
      return (this.showList ? ' · ' + this.foundCount + '/' + this.view.listItems.length : '');
    },
    foundCount() { return this.view.listItems.filter(item => item.found).length; },
    /** Register's list waits in the bar until the player opens it. */
    canOpenList() { return Boolean(this.view.room.searchOnRequest) && !this.view.searching && this.foundCount < this.view.listItems.length; },
    orders() {
      const items = new Map(this.view.listItems.map((item, index) => [item.id, { ...item, next: index >= OPEN_ORDERS }]));
      return openOrders([...items.keys()], this.view.found, OPEN_ORDERS).map(id => items.get(id));
    },
    circuit() { return this.view.store.state.save.circuit; },
    /** A search is over with its last find, in every room. */
    showList() {
      return this.view.searching && this.foundCount < this.view.listItems.length;
    },
  },
  methods: {
    askHint() {
      if (this.view.charge >= 1) this.playtest.count('hints');
      this.view.askHint();
    },
    /** The browser gives the focus back to what had it before. After the last line that is nothing. */
    closeEnding() {
      this.ending = null;
      this.$nextTick(() => { if (document.activeElement === document.body) this.$refs.ending?.focus(); });
    },
    /** Song, silence and reply again, with a change of place only if they play elsewhere. */
    replayEnding() {
      const play = () => this.view.store.playBeat(this.beats.reply, true);
      if (this.events[this.beats.reply].room === this.view.room.id) play();
      else this.playtest.travel(play);
    },
    /** Some finds are worth a word. The next click ends it, and a scene goes first. */
    remark(item) {
      if (!this.playtest.beat) this.playtest.remarkIn(this.view, this.dialogue.finds[item] ?? []);
    },
    skipSearch() {
      if (!this.showList) return;
      const view = this.view;
      view.closeBubble();
      view.showToast('', 0);
      view.hint = null;
      view.selectedItem = null;
      // Use the ordinary find guard and rewards. Someone comments on a find for the case, so that one comes last.
      const kept = view.room.items.filter(item => item.inventory && !item.inventorySource).map(({ id }) => id);
      const open = view.listItems.filter(item => !item.found);
      const { inventory } = view.store.state.save;
      for (const item of [...open.filter(({ id }) => !kept.includes(id)), ...open.filter(({ id }) => kept.includes(id))]) {
        if (!view.store.markFound(view.room.id, item)) break;
      }
      this.award(view.store.state.save.inventory.slice(inventory.length), 0);
    },
    /** The ship's story about the winding key ends the second search; later it can be heard again. */
    playMemory() { this.view.store.playBeat(this.game.roomSession.lowerDeck.beats.echo, true); },
    openCircuit() {
      this.view.closeBubble();
      if (this.circuit?.result) {
        const line = this.playtest.address();
        if (line) this.view.say(line);
      } else {
        this.playtest.recordCue({ action: 'open-circuit', room: this.view.room.id, interaction: this.game.roomSession.circuit.interaction });
        this.wiring = true;
      }
    },
    closeCircuit() {
      this.wiring = false;
      this.playtest.recordCue({ action: 'close-circuit', room: this.view.room.id });
    },
    openConsole(spot) {
      this.view.showToast('', 0);
      if (this.puzzle) {
        this.playtest.recordCue({ action: 'open-tuning', room: this.view.room.id, interaction: spot.id });
        this.open = true;
      }
      else if (this.view.inventory.some(item => item.id === spot.needs)) {
        this.view.say(this.dialogue.story.haveFork);
      } else this.view.say(spot.lineWithout);
    },
    tune(action, values) {
      if (this.open) this.view.store.tune(action, values);
    },
    closeConsole() {
      this.open = false;
      this.playtest.recordCue({ action: 'close-tuning', room: this.view.room.id });
      this.$nextTick(this.announceResult);
    },
    /** The store starts the ship's reaction in the same step. */
    announceResult() { return this.view.store.acknowledgeTuning(); },
    caseOpening() { return this.$refs.case?.openingRect(); },
    receiveFlight(arrival) { this.$refs.case?.receive(arrival); },
    /** A find whose order still waits flies to the list as a whole. */
    listSlot(id) {
      const { list } = this.$refs;
      return list?.slotRect(id) ?? list?.$el.getBoundingClientRect();
    },
    /** `delay`: a find reaches the list first. */
    award(entries, delay = 900) {
      // The store has already saved every award. Keep the case display in sync with each landing.
      this.playtest.caseFlights.push(...entries.map(({ id, room }, index) => ({
        itemId: id, room, source: this.listSlot(id), delay: index === 0 ? delay : 0,
        shown: false, landed: false,
      })));
    },
    leave() {
      this.view.hint = null;
      this.view.selectedItem = null;
      this.view.showToast('', 0);
      const { ready, searching, room } = this.view;
      const go = () => (ready ? this.view.store.leave() : this.view.store.turnBack());
      // Out of a search inside a room the place stays the same, so nothing changes over.
      if (ready && searching && room.exitBox) go();
      else this.playtest.travel(go);
    },
  },
};
</script>

<style scoped>
.memory-replay {
  position: absolute; right: 0; width: 10rem; font-size: .9em; line-height: 1.2;
  display: flex; align-items: center; gap: .6em; align-self: center; padding: 1em;
  color: #ffda92; background: #10232e; border: 1px solid #bc965c; border-radius: .65em; cursor: pointer;
}
.memory-replay:hover { background: #285056; }
.memory-replay.slim { order: 1; position: static; flex: none; width: 7.2rem; justify-content: center; padding: .7em; }
.slim svg { display: none; }
.finds { flex: 2; max-width: 47rem; min-height: 0; }
/* Each order is a paper slip with its name in the middle. A find sinks back into the panel. */
.finds :deep(button) {
  justify-content: center; text-align: center; gap: .45em; padding: .2em .8em;
  font-size: .95em; font-weight: 700; line-height: 1.18;
  min-height: max(3.2em, 44px); border: 1px solid var(--slip-edge); border-radius: .65em; cursor: pointer;
  color: var(--slip-ink); background: var(--slip-paper); box-shadow: var(--slip-shadow);
}
.finds :deep(button span) { text-wrap: balance; }
.finds :deep(.spark) { color: #8a5a12; }
.finds :deep(button:enabled:hover) { background: linear-gradient(#fff8e6, #f1dfb6); border-color: #ffdf9a; }
.finds :deep(button[aria-pressed=true]) {
  background: linear-gradient(#ffe39a, #f2bd57); border-color: #fff2b0; box-shadow: 0 0 0 2px #ffcf6b, 0 0 .8em #ffcf6b99;
}
.finds :deep(button.glimmer-hinted) { border-color: #fff2b0; box-shadow: 0 0 0 2px #ffcf6b, 0 0 1em #ffcf6b; }
.finds :deep(button:focus-visible) { outline: 2px solid #9af4e1; outline-offset: 2px; }
.finds :deep(button:disabled) {
  color: #b7cecc; border-color: transparent; background: #0c2129; box-shadow: none; font-weight: 500; cursor: default;
}
.finds.dense {
  flex: 3; grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  grid-template-rows: repeat(2, minmax(0, 1fr));
}
.memory-replay svg { flex: none; }
.dense :deep(button) { height: 100%; }
/* A new order appears once the found object has landed in its slot. */
.finds :deep(.next-order) { animation: next-order .35s .85s ease-out both; }
@keyframes next-order { from { opacity: 0; transform: translateY(.4em); } }
@media (prefers-reduced-motion: reduce) {
  .finds :deep(.next-order) { animation: none; }
}
</style>
