<template>
  <Teleport v-if="scene" :to="scene">
    <SceneFigures :picture="view.alternate || view.sceneLarge" />
    <!-- With an item in hand, a figure can be shown it. -->
    <button v-for="target in showTargets" :key="target.speaker" type="button" class="show-target" :style="target.style"
      :aria-label="`${playtest.speakerName(target.speaker)}: ${ui.showItem(playtest.heldItem.name)}`"
      @click.stop="playtest.remarkIn(view, playtest.show(target.speaker))">
      <span>{{ ui.showItem(playtest.heldItem.name) }}</span>
    </button>
    <!-- Buttons with a place in the picture are part of it: they stay there when the camera moves or the view crops the picture. -->
    <button v-if="talk?.anchor" type="button" class="talk-target talk-place" :style="placeStyle" :aria-label="label" :title="label" @click.stop="address">
      <MessageCircle aria-hidden="true" /><span>{{ talk.story ? label : ui.talk }}</span>
    </button>
    <button v-if="view.ready && playtest.canSend" type="button" class="talk-target talk-place send-greeting" :style="styleAt('window')" @click.stop="view.store.send()">
      <Send aria-hidden="true" /><span>{{ playtest.ui.sendButton }}</span>
    </button>
    <template v-if="view.ready && playtest.draftsOpen">
      <div class="glimmer-uncovered spot-mark pointer-events-none absolute" :style="view.boxStyle(drafts.bbox)" aria-hidden="true"><SpotShape :spot="drafts" /></div>
      <button type="button" class="scene-inspect desk-drafts" :style="view.boxStyle(drafts.bbox)" :aria-label="drafts.label[playtest.lang]" @click.stop="readDrafts">
        <SpotShape :spot="drafts" />
      </button>
    </template>
  </Teleport>
  <DraftsCloseup v-if="reading" :drafts="drafts" @close="closeDrafts" />
  <!-- Whoever has no figure in the room joins its remarks (Room.vue) like a conversation. -->
  <div class="remark" aria-hidden="true">
    <div class="remark-frame">
      <GuestFigure id="horn" :shown="remarkGuest === 'horn'" :mood="remarkMood" :class="remarkState" />
      <div class="remark-row"><GuestFigure id="pip" :shown="remarkGuest === 'pip'" :mood="remarkMood" :class="remarkState" /></div>
    </div>
  </div>
  <SignalExchange v-if="interlude === 'signal'" @done="playtest.finishBeatLine()" />
  <BeetleTicks v-else-if="interlude === 'ticking'" :place="styleAt('beetle')" @done="passed = interludeKey" />
  <SceneDialogue v-else-if="beat && !interlude" :key="beat.id" :line-id="beat.lineId" :tail="stage.tail" record @close="finishLine" />
  <SceneDialogue v-else-if="shown" :key="playtest.conversation.key" :dialogue="playtest.conversation.dialogue" :tail="stage.tail" :saved="playtest.conversations[playtest.conversation.id]"
    :record="playtest.conversation.story"
    @progress="playtest.progress(playtest.conversation.id, $event)" @handover="playtest.completeHandover" @reply="playtest.recordReply"
    @close="playtest.endConversation()" />
  <template v-else-if="talk && !talk.anchor">
    <!-- Whoever has no place in the picture is addressed through the intercom or via Pip's symbol. -->
    <button v-if="talk.kind === 'intercom'" type="button" class="talk-target talk-intercom" :aria-label="label" :title="label" @click="playtest.converse()">
      <Radio aria-hidden="true" /><span>{{ ui.intercom }}</span>
    </button>
    <button v-else-if="talk.kind === 'companion'" type="button" class="talk-target talk-companion" :aria-label="label" :title="label" @click="playtest.converse()">
      <PipPortrait />
    </button>
  </template>
  <HandoverFlight v-if="view.ready && flight && reward" :key="flight.itemId" :entry="reward" :caption="flightCaption"
    :kind="flight.sourceSpeakerId ? 'dialogue' : 'search'" :source="flight.source" :delay="flight.delay"
    :shown="flight.shown" :measure-opening="measureOpening" :continue-label="ui.continueHandover"
    @center="flight.shown = true" @approach="openCase" @land="flight.landed = true" @finish="finishFlight" />
</template>

<script>
import { sentenceNumbers } from '../../src/engine/subtitles.js';
import { MessageCircle, Radio, Send } from 'lucide-vue-next';
import { markRaw } from 'vue';
import SceneDialogue from './SceneDialogue.vue';
import HandoverFlight from './HandoverFlight.vue';
import PipPortrait from './PipPortrait.vue';
import SignalExchange from './SignalExchange.vue';
import SpotShape from '../../src/game/ui/SpotShape.vue';
import DraftsCloseup from './DraftsCloseup.vue';
import BeetleTicks from './BeetleTicks.vue';
import GuestFigure from './figures/GuestFigure.vue';
import SceneFigures from './figures/SceneFigures.vue';
import { actorOf, moodsAt, moodsOf } from './figures/moods.js';
import { anchors, dialogueUi } from './dialogues.js';
import { places, styleOf } from './figures/stage.js';

/** Hosts conversations, the figures of the room with their camera, and captioned case flights in the room scene. */
export default {
  name: 'RoomDialogue',
  components: { BeetleTicks, DraftsCloseup, GuestFigure, HandoverFlight, MessageCircle, PipPortrait, Radio, SceneDialogue, SceneFigures, Send, SignalExchange, SpotShape },
  inject: { view: 'roomView', playtest: 'playtest' },
  data() { return { shown: false, scene: null, passed: null, spoken: null, reading: false }; },
  computed: {
    /** The camera, for the part of the picture that this window shows. */
    stage() {
      const { sceneW, sceneH, imgW = sceneW, imgH = sceneH, offsetX = 0, offsetY = 0 } = this.view.layout;
      return this.playtest.stage({ left: offsetX / imgW, top: offsetY / imgH, width: sceneW / imgW, height: sceneH / imgH });
    },
    /** Who makes a remark in the room: `{ speaker, talking, lineId }`. Remarks inside a panel stay there. */
    remark() {
      const { bubble } = this.view;
      return bubble && !bubble.inline && !this.shown ? { speaker: bubble.speaker, talking: bubble.active < bubble.cues.length - 1, quiet: bubble.quiet, lineId: bubble.lineId, moods: this.remarkMoods, side: -1 } : null;
    },
    remarkScript() {
      const { lineId: id, speaker } = this.view.bubble ?? {};
      return id ? moodsOf({ id, speaker }, this.playtest.lang) : [];
    },
    remarkSentences() { return sentenceNumbers(this.view.bubble?.cues.map(({ text }) => text) ?? []); },
    remarkMoods() { return moodsAt(this.remarkScript, this.remarkSentences, this.view.bubble?.active); },
    remarkMood() { return this.remark?.moods[actorOf(this.remark.speaker)] ?? 'neutral'; },
    remarkGuest() { return this.remark && this.playtest.guestOf(this.remark.speaker); },
    remarkState() { return { speaking: true, talking: this.remark?.talking, quiet: this.remark?.quiet, whisper: this.playtest.quietVoice }; },
    /** What the remark's card points at: the guest, or the figure so many pixels off the centre of the view. */
    remarkPointer() {
      if (!this.remark) return null;
      const { tail } = this.stage;
      return this.remarkGuest ? { to: 'guest' } : tail === null ? null : { to: 'figure', offset: (tail - .5) * this.view.layout.sceneW };
    },
    ui() { return dialogueUi[this.playtest.lang]; },
    flight() {
      const { caseFlight } = this.playtest;
      return caseFlight?.room === this.view.room.id ? caseFlight : null;
    },
    flightCaption() {
      return this.flight.sourceSpeakerId ? this.ui.from(this.playtest.speakerName(this.flight.sourceSpeakerId)) : this.playtest.ui.reward;
    },
    reward() { return this.view.inventory.find(({ id }) => id === this.flight?.itemId); },
    /** Figures of the room which have something to say about an item. */
    showTargets() {
      const { residents, heldItem, conversing } = this.playtest;
      if (!heldItem || conversing || !this.view.ready) return [];
      const { shown } = this.playtest.session.dialogue.refs;
      return Object.entries(residents).filter(([speaker]) => shown[speaker]).map(([speaker, figure]) => {
        // The crystal lights up the whole picture; its place in the room is marked separately.
        const anchor = this.sceneAnchors[figure];
        const box = anchor ? anchor.box.map(value => value / 100) : places[figure].box;
        return { speaker, style: styleOf(box) };
      });
    },
    /** The story line to speak here. It waits while an item flies into the case. */
    beat() { return this.view.ready && !this.flight ? this.playtest.beat : null; },
    interludeKey() { return this.beat && this.beat.id + this.beat.line; },
    event() { return this.beat && this.playtest.session.lowerDeck.events[this.beat.id]; },
    /**
     * What happens before a line talks about it: `ticking` (the beetle) or `watch`, a moment to see a change in the picture.
     * A beat can also end with one, `closing`: `signal` is song and reply. After a reload its line is spoken again first.
     */
    interlude() {
      if (!this.beat) return null;
      if (this.spoken === this.interludeKey) return this.event.closing;
      return this.passed === this.interludeKey ? null : this.event.interludes?.[this.beat.lineId] ?? null;
    },
    drafts() { return this.playtest.session.lowerDeck.drafts; },
    awaited() { return this.view.ready && this.playtest.replyAwaited; },
    held() { return Boolean(this.shown || this.flight || this.beat); },
    /** The conversation belongs to this room. */
    active() {
      const conversation = this.playtest.conversation;
      return Boolean(this.view.ready && conversation && conversation.dialogue.scene === this.view.room.id);
    },
    /** The example's character can be addressed here while no conversation is open. */
    talk() {
      const { encounter, example, conversation } = this.playtest;
      const partner = this.playtest.talkPartner;
      // A button would lie over the picture that is being searched. With an item in hand the figure is shown that item instead.
      const searched = this.view.searching && this.view.listItems.some(({ found }) => !found);
      if (!encounter) return this.view.ready && !searched && !this.playtest.heldItem ? partner : null;
      if (conversation || this.flight || !this.view.ready || example.scene !== this.view.room.id) return null;
      if (example.handoverId && !this.view.store.canOfferHandover(example.handoverId)) return null;
      return example.talk;
    },
    label() { return this.ui.talkTo(this.playtest.speakerName(this.talk.speaker ?? this.playtest.example.speaker)); },
    placeStyle() { return this.styleAt(this.talk.anchor); },
    /** Room anchors use scene pixels like room.json; the marks are placed in percent of the scene. */
    sceneAnchors() {
      const { width, height } = this.view.room.scene;
      return Object.fromEntries(Object.entries(anchors[this.view.room.id] ?? {}).map(([name, { bbox: [x0, y0, x1, y1], aim }]) => [
        name, { box: [x0 / width * 100, y0 / height * 100, (x1 - x0 + 1) / width * 100, (y1 - y0 + 1) / height * 100], aim },
      ]));
    },
  },
  watch: {
    // Neighbouring places load ahead only once this room has everything it shows.
    'view.ready': { immediate: true, handler(ready) { this.playtest.readyRoom = ready ? this.view.room.id : null; } },
    active: { immediate: true, handler: 'update' },
    'view.bubble': 'update',
    held: 'holdScene',
    beat: { immediate: true, handler(beat) { if (beat) this.view.closeBubble(); else this.passed = this.spoken = null; } },
    awaited: { immediate: true, handler(awaited) { if (awaited) this.playtest.discuss(); } },
    interlude: { immediate: true, handler(kind) { if (kind === 'watch') this.watching = setTimeout(() => { this.passed = this.interludeKey; }, 1900); } },
    remark: { immediate: true, handler(remark) { this.playtest.remark = remark; } },
    remarkPointer: 'pointRemark',
    stage: 'moveCamera',
  },
  mounted() {
    this.scene = markRaw(this.view.$refs.scene);
    this.holdScene(this.held);
    this.moveCamera(this.stage);
    this.pointRemark(this.remarkPointer);
  },
  beforeUnmount() {
    clearTimeout(this.watching);
    this.playtest.readyRoom = null;
    this.holdScene(false);
    this.playtest.remark = null;
    this.scene.style.transform = '';
  },
  methods: {
    styleAt(anchor) {
      const { box: [left, top, width, height], aim = .35 } = this.sceneAnchors[anchor];
      return { left: left + width / 2 + '%', top: top + height * aim + '%' };
    },
    finishLine(source) {
      const { closing, lines } = this.event;
      if (closing && this.beat.line === lines.length - 1) this.spoken = this.interludeKey;
      else this.playtest.finishBeatLine(source);
    },
    readDrafts() {
      this.view.closeBubble();
      this.playtest.readDrafts();
      this.reading = true;
    },
    closeDrafts() {
      this.reading = false;
      this.playtest.discuss();
    },
    address() {
      if (!this.talk.story) return this.playtest.converse();
      const line = this.playtest.address();
      if (line) this.view.say(line);
    },
    /** The card belongs to the shared room, so the pointer is styled from outside (playtest.css). */
    pointRemark(pointer) {
      const view = this.scene?.parentElement;
      if (!view) return;
      // A card that fades out keeps its pointer.
      if (!pointer && !this.remark) return;
      view.dataset.pointer = pointer?.to ?? '';
      view.style.setProperty('--pointer', `${pointer?.offset ?? 0}px`);
    },
    measureOpening() { return this.view.$refs.tools?.caseOpening(); },
    openCase(arrival) { this.view.$refs.tools?.receiveFlight(arrival); },
    finishFlight(itemId) {
      if (this.flight?.itemId !== itemId) return;
      this.playtest.caseFlights.shift();
    },
    /**
     * A timed line that is already playing finishes first (with its follow-up) before the conversation
     * appears; lines that arrive later wait in the instrument bar until the conversation has ended.
     */
    update() {
      if (!this.active) this.shown = false;
      else if (!this.view.bubble) this.shown = true;
    },
    moveCamera({ transform, zoom }) {
      if (!this.scene) return;
      this.scene.style.transform = transform;
      // A close-up needs the large picture on screens where the small one was enough.
      const { background } = this.view.$refs;
      const { imgW, sceneW } = this.view.layout;
      if (zoom > 1 && background) background.sizes = `${Math.ceil((imgW ?? sceneW) * zoom)}px`;
    },
    /** Keep keyboard focus and clicks out of the scene behind an active overlay. */
    holdScene(shown) {
      if (shown) this.view.showToast('', 0);
      const scene = this.view.$refs.scene;
      if (!scene) return;
      scene.inert = Boolean(shown);
      // The exit and search marks in the scene grey out like the bar controls.
      scene.classList.toggle('in-conversation', Boolean(shown));
    },
  },
};
</script>

<style scoped>
/* The same measures as a conversation's card (SceneDialogue.vue), just behind the remark's card. */
.remark { position: absolute; inset: 0; z-index: 19; container-type: size; pointer-events: none; }
.remark-frame { --card: min(42em, 95cqw); position: absolute; inset: 0; font-size: clamp(16px, min(1.25vw, 2.2vh), 32px); }
.remark-row { position: absolute; left: calc(50% - var(--card) / 2); bottom: clamp(.75rem, 2.2vh, 1.75rem); width: var(--card); }
/* The whole figure is the button; its label sits in the middle. */
.show-target {
  position: absolute; z-index: 2; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 1em;
}
.show-target span {
  padding: .3em .7em; font-size: clamp(.8rem, 1.2vw, 1rem); font-weight: 700; line-height: 1.15; text-align: center; text-wrap: balance;
  color: #fff0c6; border: 1px solid #cba674; border-radius: 2em; background: #132d36e8;
}
.show-target:hover span, .show-target:focus-visible span { background: #2e5459; }
.show-target:focus-visible { outline: 2px solid #ffdc97; }
.talk-target {
  position: absolute; z-index: 20; display: flex; align-items: center; gap: .35em; min-width: 44px; min-height: 44px;
  padding: .25em .7em; font-size: clamp(.85rem, 1.3vw, 1.05rem); font-weight: 700; white-space: nowrap; cursor: pointer;
  color: #fff0c6; border: 1px solid #cba674; border-radius: 2em; background: #132d36e8; box-shadow: 0 0 1.3rem #86e7d75e;
}
.talk-target:hover, .talk-target:focus-visible { background: #2e5459; outline: 2px solid #ffdc97; outline-offset: 2px; }
.talk-target svg { width: 1.2em; height: 1.2em; flex: none; }
.talk-place { z-index: 2; transform: translate(-50%, -50%); }
.send-greeting { padding: .5em 1.3em; font-size: clamp(1rem, 1.6vw, 1.35rem); color: #2d2113; background: linear-gradient(#ffe39a, #f2bd57); border: 2px solid #fff2b0; }
.send-greeting:hover, .send-greeting:focus-visible { background: #ffeab4; }
.talk-intercom { top: 3%; right: 2%; color: #ffda9d; border-color: #b98d5f; background: #3a302de8; }
.talk-companion {
  right: 2%; bottom: 4%; justify-content: center; width: 3.6em; height: 3.6em; padding: 0; border-radius: 50%;
  border: 2px solid #6fe0cb; background: radial-gradient(circle at 40% 35%, #1f6d6a, #0a2c32 72%);
}
.talk-companion .pip-portrait { width: 78%; height: auto; }
</style>
