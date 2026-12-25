<template>
  <div class="case-action">
    <button ref="opener" type="button" class="tool-case" :class="{ 'has-selection': selectedEntry }"
      :aria-label="openerLabel" aria-haspopup="dialog" @click="open">
      <span class="case-icon" aria-hidden="true">
        <span ref="lid" class="case-lid"><span class="case-handle"></span></span>
        <span ref="opening" class="case-cavity"></span>
        <span class="case-shell">
          <span class="case-latch"></span>
          <span class="case-count">{{ entries.length }}</span>
        </span>
      </span>
      <span class="case-caption">{{ ui.caseLabel }}</span>
    </button>

    <Teleport to="body">
      <dialog ref="dialog" class="case-dialog" :aria-labelledby="titleId" @close="returnFocus" @cancel="release" @click="dismiss">
        <header class="case-header">
          <h2 :id="titleId">{{ ui.caseLabel }}</h2>
          <button type="button" autofocus @click="close">{{ selectedEntry ? ui.toScene : ui.close }}</button>
        </header>

        <div ref="contents" class="case-contents" @scroll="lookBelow">
          <p v-if="!entries.length" class="case-empty">{{ ui.empty }}</p>
          <ul v-else class="case-items">
            <li v-for="entry in entries" :key="entry.id" class="case-card" :class="{ 'is-selected': selected === entry.id, 'is-new': entry.id === assembled }">
              <button type="button" class="case-item" :aria-pressed="selected === entry.id"
                @click="activate(entry, $event)" @contextmenu.prevent="inspect(entry)">
                <img :src="entry.icon" alt="" />
                <span>{{ entry.name }}</span>
              </button>
              <div class="case-controls">
                <button type="button" :aria-label="actionLabel(takeLabel(entry), entry)" @click="take(entry, $event)">
                  {{ takeLabel(entry) }}
                </button>
                <button type="button" :aria-label="actionLabel(ui.inspect, entry)" @click="inspect(entry)">
                  {{ ui.inspect }}
                </button>
              </div>
            </li>
          </ul>
        </div>

        <div class="case-more" :class="{ 'is-shown': more }" aria-hidden="true"><ChevronDown /></div>

        <div v-if="entries.length" class="case-pip" :class="{ 'case-success': combinationSucceeded }" role="status">
          <PipPortrait />
          <p><strong>{{ playtest.session.mission.helper.name[playtest.lang] }}</strong>
            <span :key="feedbackId" class="spoken-words">
              <template v-for="(word, index) in words" :key="index"><span :class="{ on: index <= panelActive }">{{ word.text }}</span>{{ index < words.length - 1 ? ' ' : '' }}</template>
            </span>
          </p>
        </div>
        <Teleport to="body" :disabled="opened">
          <img v-if="selectedEntry && pointer" class="held-cursor" :src="selectedEntry.icon" alt=""
            :style="{ left: pointer.x + 'px', top: pointer.y + 'px' }" />
        </Teleport>
      </dialog>
    </Teleport>
  </div>
</template>

<script>
import { ChevronDown } from 'lucide-vue-next';
import { useId } from 'vue';
import { wordCues } from '../../src/engine/subtitles.js';
import PipPortrait from './PipPortrait.vue';
import { panelVoice } from './panelVoice.js';

/** General hints which have been spoken since the page was opened. The case shows them each time, but Pip says them once. */
const spokenHints = new Set();

export default {
  name: 'ToolCase',
  components: { ChevronDown, PipPortrait },
  mixins: [panelVoice],
  inject: ['playtest', 'game'],
  props: {
    ui: { type: Object, required: true },
    entries: { type: Array, required: true },
    selected: { type: String, default: null },
  },
  emits: ['select'],
  expose: ['receive', 'openingRect'],
  data() {
    return {
      titleId: useId(),
      opened: false,
      pointer: null,
      comment: null,
      combinationSucceeded: false,
      /** More items lie below the visible part of the case. */
      more: false,
      receiveAnimations: [],
    };
  },
  computed: {
    selectedEntry() { return this.entries.find(({ id }) => id === this.selected); },
    dialogue() { return this.game.roomSession.dialogue.refs; },
    /** What the two parts have just become. It lights up in the open case, where it was made. */
    assembled() { return this.combinationSucceeded ? this.playtest.session.recipe.output : null; },
    feedbackId() {
      return this.comment ?? (this.selectedEntry ? this.dialogue.case.combineHint : this.dialogue.case.inspectHint);
    },
    words() { return this.panelCues ?? wordCues(this.game.line(this.feedbackId).text, []); },
    openerLabel() {
      const label = `${this.ui.caseLabel} (${this.entries.length})`;
      return this.selectedEntry ? `${label} · ${this.selectedEntry.name}` : label;
    },
  },
  mounted() {
    window.addEventListener('pointermove', this.follow);
    window.addEventListener('keydown', this.cancelHeld);
    this.sizes = new ResizeObserver(this.lookBelow);
    this.sizes.observe(this.$refs.contents);
  },
  beforeUnmount() {
    window.removeEventListener('pointermove', this.follow);
    window.removeEventListener('keydown', this.cancelHeld);
    this.sizes.disconnect();
    for (const animation of this.receiveAnimations) animation.cancel();
  },
  methods: {
    lookBelow() {
      const { contents } = this.$refs;
      this.more = Boolean(contents) && contents.scrollHeight - contents.clientHeight - contents.scrollTop > 12;
    },
    recordFeedback() {
      this.$nextTick(() => {
        if (!this.$refs.dialog?.open || !this.entries.length) return;
        this.game.roomSession.onDialogue?.(this.game.line(this.feedbackId), {}, 'text');
        if (!this.comment && spokenHints.has(this.feedbackId)) return this.hush();
        if (!this.comment) spokenHints.add(this.feedbackId);
        this.voice(this.feedbackId);
      });
    },
    clearComment() {
      this.comment = null;
      this.combinationSucceeded = false;
    },
    open() {
      this.clearComment();
      this.opened = true;
      this.$refs.dialog.showModal();
      this.playtest.recordCue({ action: 'open-case', room: this.playtest.storyRoom });
      this.recordFeedback();
    },
    close() {
      this.hush();
      this.clearComment();
      this.opened = false;
      this.$refs.dialog.close();
      this.playtest.recordCue({ action: 'close-case', room: this.playtest.storyRoom });
    },
    returnFocus() {
      this.hush();
      this.clearComment();
      this.opened = false;
      // The close event only arrives with the next frame. By then the focus may have moved on; leave it there.
      const active = document.activeElement;
      if (active === document.body || this.$refs.dialog.contains(active)) this.$refs.opener?.focus();
    },
    release() {
      this.$emit('select', null);
      this.pointer = null;
    },
    cancelHeld(event) {
      if (event.key === 'Escape' && this.selectedEntry) this.release();
    },
    dismiss(event) {
      if (event.target.closest('button')) return;
      const box = this.$refs.dialog.getBoundingClientRect();
      this.release();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) this.close();
    },
    follow(event) {
      if (!this.selectedEntry || event.pointerType !== 'mouse') return;
      this.positionIcon(event);
      if (!this.opened) return;
      const box = this.$refs.dialog.getBoundingClientRect();
      const dx = Math.max(box.left - event.clientX, event.clientX - box.right, 0);
      const dy = Math.max(box.top - event.clientY, event.clientY - box.bottom, 0);
      if (Math.hypot(dx, dy) > 32) this.close();
    },
    positionIcon({ clientX, clientY }) {
      this.pointer = {
        x: clientX + (clientX > innerWidth - 60 ? -52 : 12),
        y: clientY + (clientY > innerHeight - 60 ? -52 : 12),
      };
    },
    takeLabel(entry) { return this.selected === entry.id ? this.ui.putBack : this.ui.take; },
    actionLabel(action, entry) { return `${action} · ${entry.name}`; },
    activate(entry, event) {
      if (!this.selectedEntry || this.selected === entry.id) return this.take(entry, event);
      const first = this.selected;
      this.combinationSucceeded = this.playtest.session.store.combine(first, entry.id);
      // A story that begins with it plays in the room.
      if (this.playtest.beat) {
        this.release();
        return this.close();
      }
      this.comment = this.combinationSucceeded ? this.dialogue.case.assemblyResult : this.playtest.mismatch(first, entry.id);
      this.release();
      this.recordFeedback();
      this.$nextTick(() => {
        this.$refs.contents?.querySelector('.is-new')?.scrollIntoView({ block: 'nearest' });
        this.lookBelow();
      });
    },
    take(entry, event) {
      this.clearComment();
      this.playtest.recordCue({ action: this.selected === entry.id ? 'put-back' : 'take', room: this.playtest.storyRoom, item: entry.id });
      if (this.selected === entry.id) this.release();
      else {
        this.$emit('select', entry.id);
        if (event.pointerType === 'mouse') this.positionIcon(event);
        else this.pointer = null;
      }
      this.recordFeedback();
    },
    inspect(entry) {
      this.combinationSucceeded = false;
      this.comment = this.dialogue.inspect[entry.id];
      this.playtest.recordCue({ action: 'examine-item', room: this.playtest.storyRoom, item: entry.id });
      this.recordFeedback();
    },
    openingRect() { return this.$refs.opening.getBoundingClientRect(); },
    receive(arrival) {
      for (const animation of this.receiveAnimations) animation.cancel();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      this.receiveAnimations = [
        this.$refs.lid.animate([
          { transform: 'rotateX(0)' },
          { transform: 'rotateX(76deg)', offset: 0.26 },
          { transform: 'rotateX(76deg)', offset: 0.8 },
          { transform: 'rotateX(0)' },
        ], { duration: 800, delay: arrival - 420, easing: 'ease-in-out' }),
      ];
    },
  },
};
</script>

<style scoped>
.case-action {
  flex: none;
  align-self: center;
  width: 96px;
  height: 104px;
  font-size: 15px;
}
.tool-case {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: .3em;
  padding: .32em .22em;
  border: 1px solid #618d8b;
  border-radius: .65em;
  background: linear-gradient(165deg, #1d383d, #0d2028);
  color: #fff3da;
  cursor: pointer;
}
.tool-case:hover, .tool-case.has-selection {
  border-color: #9af4e1;
  background: linear-gradient(165deg, #325856, #10282d);
}
.tool-case.has-selection { box-shadow: inset 0 0 .58em #83e3d282; }
.case-caption {
  font-size: .78em;
  font-weight: 700;
  line-height: 1.05;
  text-align: center;
  overflow-wrap: anywhere;
}
.case-icon {
  position: relative;
  width: 96%;
  aspect-ratio: 1.18;
  max-height: 77%;
  min-height: .9em;
  perspective: 5em;
}
.case-lid, .case-shell, .case-handle, .case-cavity, .case-latch, .case-count { position: absolute; }
.case-lid {
  z-index: 1;
  inset: 20% 5% 47%;
  transform-origin: 50% 0%;
  border: 1px solid #faad74;
  border-radius: .36em .36em .12em .12em;
  background:
    repeating-linear-gradient(90deg, transparent 0 15%, #c7ffee29 16% 18%, transparent 19% 23%) 0 0 / 100% 65% no-repeat,
    linear-gradient(#73c7b9, #29736f 58%, #113737 62%, #245755);
  box-shadow: inset 0 1px #e6fff6, 0 1px 2px #071412;
}
.case-handle {
  inset: -52% 32% 96%;
  border: 2px solid #edaa78;
  border-bottom: 0;
  border-radius: .2em .2em 0 0;
  background: #254743;
}
.case-cavity {
  inset: 30% 5% 47%;
  border: 1px solid #9a8069;
  background: #091c20;
  box-shadow: inset 0 -2px #3a6660;
}
.case-shell {
  z-index: 2;
  inset: 53% 2% 5%;
  border: 1px solid #8cc4b4;
  border-bottom-color: #8d512e;
  border-radius: .12em .12em .38em .38em;
  background:
    linear-gradient(90deg, #b67a50 0 8%, transparent 9% 91%, #b67a50 92%),
    linear-gradient(#528b84, #305b5a 48%, #102e35 54%, #224344);
  box-shadow: inset 0 -2px #0e2225, 0 2px 3px #0008;
}
.case-latch {
  left: 18%;
  top: -25%;
  width: 15%;
  height: 75%;
  border: 1px solid #8b4e31;
  border-radius: .12em;
  background: linear-gradient(#ffe1a0, #bd7548 55%, #804a31 56%, #f5bb78);
}
.case-count {
  display: grid;
  place-items: center;
  top: 50%;
  right: 12%;
  transform: translateY(-50%);
  min-width: 1.45em;
  padding: 0 .2em;
  border: 1px solid #649991;
  border-radius: .18em;
  background: #0a2227;
  color: #bcffea;
  font-size: .65em;
  line-height: 1.15;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.case-dialog {
  box-sizing: border-box;
  width: min(91vw, 36rem);
  max-height: 88dvh;
  margin: auto;
  padding: clamp(.85rem, 3vw, 1.4rem);
  overflow: hidden;
  border: 1px solid #ca9161;
  border-radius: .9rem;
  background: linear-gradient(150deg, #27474a, #101f27 78%);
  box-shadow: inset 0 0 0 4px #0e2429, 0 1rem 3rem #0009;
  color: #fff3da;
}
/* Only the items scroll. The way out and what Pip says stay in view. */
.case-dialog[open] { display: flex; flex-direction: column; }
.case-dialog[open] > * { flex: none; }
.case-dialog[open] > .case-contents {
  flex: 0 1 auto;
  min-height: 0;
  /* Room for the focus outline and the glow of a new item, which would be cut off at the edge. */
  margin: 0 -.5rem;
  padding: .3rem .5rem;
  overflow-y: auto;
}
.case-more { position: relative; z-index: 1; height: 0; pointer-events: none; opacity: 0; transition: opacity .15s; }
.case-more.is-shown { opacity: 1; }
.case-more::before {
  content: ''; position: absolute; inset: auto -.5rem 0; height: 2.6rem; background: linear-gradient(transparent, #142930 85%);
}
.case-more svg {
  position: absolute; left: 50%; bottom: .1rem; width: 1.7rem; height: 1.7rem; transform: translateX(-50%); color: #ffdc97;
}
.case-dialog::backdrop { background: #041316b8; }
.case-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: .55rem;
  padding-bottom: .65rem;
  margin-bottom: .55rem;
  border-bottom: 1px solid #658b86;
}
.case-header h2 {
  margin: 0;
  color: #b6f3e5;
  font-weight: 700;
}
.case-header h2 { font-size: 1.3rem; }
.case-dialog button {
  min-height: 44px;
  padding: .36rem .68rem;
  border: 1px solid #648b86;
  border-radius: .4rem;
  background: #19333a;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.case-dialog button:hover { background: #345b5c; }
.tool-case:focus-visible, .case-dialog button:focus-visible {
  outline: 2px solid #ffdc97;
  outline-offset: 2px;
}
.case-empty { margin: .25rem 0 .85rem; }
.case-items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: .75rem;
  padding: 0;
  margin: 0;
  list-style: none;
}
.case-card {
  display: grid;
  gap: .42rem;
  min-width: 0;
  padding: .5rem;
  border: 1px solid #456b69;
  border-radius: .55rem;
  background: #112931;
}
.case-card.is-selected {
  border-color: #9af4e1;
  box-shadow: inset 0 0 .55rem #83e3d252;
}
.case-dialog .case-item {
  position: relative;
  display: grid;
  align-content: start;
  justify-items: center;
  gap: .3rem;
  width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: 700;
}
.case-item img {
  width: min(100%, 5rem);
  height: 3.6rem;
  object-fit: contain;
  filter: drop-shadow(0 .18rem .22rem #060d12);
}
.case-controls {
  display: flex;
  flex-wrap: wrap;
  gap: .4rem;
  justify-content: center;
}
.case-controls button { flex: 1 1 auto; }
.case-pip {
  display: flex;
  align-items: center;
  gap: .85rem;
  margin-top: .6rem;
  padding: .65rem .85rem;
  min-height: 5rem;
  border-radius: .6rem;
  background: #0e2429;
  line-height: 1.3;
}
.case-pip .pip-portrait { width: 3.2rem; }
.case-pip strong { color: #b6f3e5; margin-right: .25rem; }
.case-success {
  box-shadow: inset 0 0 0 1px #be9355;
}
.case-success .spoken-words { color: #ffe0a2; }
@media (prefers-reduced-motion: no-preference) {
  .case-success { animation: case-success-glow 900ms ease-out; }
  .case-card.is-new { animation: case-new-card 1.8s ease-out; }
  .case-card.is-new img { animation: case-new-item 1.8s ease-out; }
}
@keyframes case-success-glow {
  35% { box-shadow: inset 0 0 0 1px #ffe0a2, inset 0 0 .85rem #ffd78b42; }
}
@keyframes case-new-card {
  15%, 55% { border-color: #ffe0a2; box-shadow: 0 0 1.3rem #ffd67e99, inset 0 0 1rem #ffd67e59; }
}
@keyframes case-new-item {
  from { transform: scale(.3); opacity: 0; }
  25% { transform: scale(1.28); opacity: 1; filter: drop-shadow(0 0 .5rem #fff3af) drop-shadow(0 0 1.1rem #ffae46) brightness(1.25); }
  60% { transform: scale(1.12); filter: drop-shadow(0 0 .4rem #fff3af) drop-shadow(0 0 .8rem #ffae46) brightness(1.1); }
}
.held-cursor {
  position: fixed;
  z-index: 9999;
  width: 40px;
  height: 40px;
  object-fit: contain;
  pointer-events: none;
  filter: drop-shadow(0 2px 3px #001c26);
}
</style>
