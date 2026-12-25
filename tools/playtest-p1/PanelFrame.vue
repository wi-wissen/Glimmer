<template>
  <footer class="instrument-panel" :class="{ side, receiving: playtest.caseFlight }" :data-spotlight="spotlight" :style="side ? { width: game.layout.barW + 'px' } : { height: game.layout.barH + 'px' }">
    <div class="switches">
      <button type="button" :aria-label="game.ui('game.settings')" @click="game.settingsOpen = true"><Settings /></button>
      <button type="button" :disabled="!game.fullscreenAvailable"
        :aria-label="game.ui(game.fullscreen ? 'game.fullscreenExit' : 'game.fullscreen')" @click="game.toggleFullscreen()">
        <component :is="game.fullscreen ? 'Minimize' : 'Maximize'" />
      </button>
    </div>
    <!-- Settings and fullscreen remain usable while the conversation holds the other controls. -->
    <div class="bar-slot" :inert="held">
      <button type="button" class="pip-companion" :class="{ 'has-item': showing }"
        :aria-label="showing ? game.helper.name : ui.helpTitle" :disabled="!pipAction" @click="pipAction">
        <span class="pip-charge" :class="{ charging: charge !== null, ready: charge === 1 }" :style="{ '--charge': Math.round((charge ?? 0) * 100) }">
          <PipPortrait :blinks="Boolean(pipAction)" />
        </span>
        <!-- With an item in hand a click is about the item, so the button names Pip instead of the hint. -->
        {{ showing ? game.helper.name : ui.help }}
        <span v-if="playtest.inVestibule" class="scanner-light" :class="{ ready: playtest.registered }"
          role="img" :aria-label="playtest.registered ? playtest.arrivalUi.ready : playtest.arrivalUi.unpowered"></span>
      </button>
    </div>
    <PipAdvice ref="advice" :topic="playtest.helpTopic" />
    <div class="guide" :class="{ listing, replay }">
      <div role="status">
        <strong>{{ ui.objective }}{{ progress }}</strong>
        <p class="objective">{{ hint || playtest.cue }}</p>
        <p v-if="selected" class="held">{{ ui.held }} · {{ game.itemName(selected) }}</p>
      </div>
      <div class="bar-slot" :inert="held"><slot /></div>
    </div>
    <div class="bar-slot" :inert="held"><slot name="inventory" /></div>
    <button type="button" class="location-control" :inert="free ? null : held" :class="{ 'leave-area': back }" :disabled="!back" @click="$emit('leave')">
      <small v-if="!back">{{ ui.here }}</small>
      <component :is="back ? 'DoorOpen' : playtest.location ? 'Orbit' : playtest.upper ? 'Telescope' : 'Rocket'" aria-hidden="true" />
      <span>{{ back || title }}</span>
    </button>
  </footer>
</template>

<script>
import { DoorOpen, Maximize, Minimize, Orbit, Settings, Rocket, Telescope } from 'lucide-vue-next';
import PipAdvice from './PipAdvice.vue';
import PipPortrait from './PipPortrait.vue';

export default {
  name: 'PanelFrame',
  components: { DoorOpen, Maximize, Minimize, Orbit, Settings, Rocket, Telescope, PipAdvice, PipPortrait },
  inject: ['game', 'playtest'],
  props: { progress: { type: String, default: '' }, listing: Boolean, replay: Boolean, title: { type: String, required: true }, hint: String, back: String,
    /** `pip` or `case`: the control that a line is about. */
    spotlight: String,
    /** What Pip does without an item in the player's hand: give `tips` on the current task, point at a `search` target,
     *  just `talk`, or `wait` until he can help again. */
    pip: { type: String, default: 'tips' },
    /** During a search: how far Pip has recovered from his last hint (0…1), shown as a ring around him. */
    charge: { type: Number, default: null },
    /** The way out stays open although a line waits: the room cannot be shown yet. */
    free: Boolean },
  emits: ['leave', 'ask', 'hint', 'companion'],
  computed: {
    ui() { return this.playtest.ui; },
    side() { return this.game.layout.mode === 'side'; },
    selected() { return this.game.store.state.selected; },
    /** A click gives or shows Pip the item in the player's hand. */
    showing() { return Boolean(this.playtest.story && this.selected); },
    /** Pip's button does one thing at a time; without anything to do it rests. */
    pipAction() {
      if (this.free) return null;
      if (this.showing || this.pip === 'talk') return () => this.$emit('companion');
      if (this.pip === 'search') return () => this.$emit('hint');
      if (this.pip === 'tips' && this.game.roomSession.dialogue.refs.guidance[this.playtest.helpTopic]) return this.openAdvice;
      return null;
    },
    held() { return this.playtest.conversing || null; },
  },
  methods: {
    openAdvice() {
      this.$emit('ask');
      this.$refs.advice.open();
    },
  },
};
</script>

<style scoped>
/* The look of one search order, shared by the toolbar's lists. */
.instrument-panel {
  --slip-paper: linear-gradient(#f8ecce, #e6d0a3); --slip-ink: #2d2113; --slip-edge: #b08a52;
  --slip-shadow: inset 0 0 0 1px #fff8, 0 2px 0 #0006;
}
.bar-slot { display: contents; }
.pip-companion {
  position: relative; display: grid; align-content: center; justify-items: center; align-self: center;
  width: 96px; height: 104px; gap: .2em; cursor: pointer;
  border: 1px solid #54777b; border-radius: .7em; background: #10232e; color: #97eddb; font-size: .82em; font-weight: 700;
}
.pip-charge { position: relative; display: grid; place-items: center; width: 4.4rem; height: 4.4rem; }
.pip-charge.charging::before {
  content: ''; position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(#97eddb calc(var(--charge) * 1%), #54777b66 0);
  mask: radial-gradient(closest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
}
.pip-companion .pip-portrait { width: 3.5rem; }
.charging .pip-portrait { width: 3.1rem; }
/* The portrait dims while Pip recovers, the ring stays bright. */
.pip-companion:disabled:has(.charging) { opacity: 1; }
.pip-companion:disabled .charging .pip-portrait { opacity: .55; }
@media (prefers-reduced-motion: no-preference) {
  .pip-charge.ready { border-radius: 50%; animation: pip-ready 2.4s ease-out infinite; }
}
@keyframes pip-ready { 0% { box-shadow: 0 0 0 0 #97eddb77; } 70%, 100% { box-shadow: 0 0 0 .5rem transparent; } }
.pip-companion:enabled:hover, .pip-companion.has-item { border-color: #9af4e1; background: #2b5155; }
.scanner-light { position: absolute; right: .4rem; bottom: .4rem; width: .44rem; height: .44rem; border-radius: 50%; background: #e19668; }
.scanner-light.ready { background: #a4ffb4; box-shadow: 0 0 .45rem #a4ffb4; }
.switches { display: grid; align-content: center; gap: .25em; }
.switches button {
  display: grid; place-items: center; width: 44px; height: 44px; color: #b6d9d4;
  border-radius: .55em; cursor: pointer; background: #06182299;
}
.switches button:enabled:hover { color: #fff; background: #376269; }
button:disabled { cursor: default; opacity: .65; }
.guide {
  position: relative;
  display: flex; align-items: stretch; justify-content: center; min-width: 0;
  gap: 1em; padding-inline-start: 52px;
}
.guide [role=status] {
  flex: 1 1 0; align-self: center; min-width: 0; max-width: 55ch;
  line-height: 1.3; text-align: center; text-wrap: balance;
}
.guide.replay [role=status] { max-width: min(55ch, 100% - 17rem); }
.guide strong { color: #ffda92; }
.guide p { margin-top: .22em; font-size: .95em; }
.guide .held { color: #91e6da; font-weight: 700; }
.guide.listing { padding-inline-start: 0; }
.guide.listing [role=status] { max-width: 25ch; }
.location-control {
  display: flex; flex-direction: column; justify-content: center; align-items: center;
  height: 104px; align-self: center; gap: .35em; border-radius: .65em; border: 1px solid #618d8b;
  background: #10232e; color: #c1e0df;
}
.leave-area {
  background: linear-gradient(150deg,#63472d,#34291f); color: #ffdf9a; border-color: #e8ba74; cursor: pointer;
}
.leave-area:hover { background: #714825; color: white; }
.location-control svg { width: 3.1em; height: 3.1em; stroke-width: 1.55; }
.location-control small { font-size: .73em; line-height: 1.1; }
.location-control:disabled svg { width: 2.45em; height: 2.45em; }
.location-control span { padding-inline: .25em; font-size: .85em; font-weight: 750; line-height: 1.15; overflow-wrap: anywhere; }
@media (max-width: 1050px) {
  .guide { gap: .55em; font-size: .9em; }
}
@media (max-width: 860px) {
  .guide.replay { padding-left: 0; }
  .guide.replay [role=status] { max-width: none; }
  .guide.replay :deep(.memory-replay) { position: static; width: 7.5rem; padding: .5em; }
  .guide.replay :deep(.memory-replay svg) { display: none; }
}

/* Beside the scene: controls and way out on top, Pip next to the case, then the task and its list. */
.side .switches { grid-area: switches; display: flex; align-content: stretch; }
.side .pip-companion { grid-area: pip; width: 100%; }
.side :deep(.case-action) { grid-area: case; width: 100%; }
.side .location-control { grid-area: place; flex-direction: row; width: 100%; height: 44px; padding-inline: .3em; gap: .25em; }
.side .location-control small { display: none; }
.side .location-control svg { flex: none; width: 1.4em; height: 1.4em; }
.side .location-control span { padding: 0; font-size: .8em; line-height: 1.05; }
.side .guide { grid-area: guide; flex-direction: column; justify-content: flex-start; min-height: 0; padding: 0; gap: .7em; font-size: 1em; }
.side .guide [role=status] { flex: none; align-self: stretch; max-width: none; }
.side .guide :deep(.memory-replay) { position: static; align-self: stretch; width: auto; justify-content: center; }
.side .guide :deep(.memory-replay svg) { display: block; }
</style>
