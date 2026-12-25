<template>
  <section class="closeup" :aria-label="ui.inspectLift">
    <AmbientLight :src="painting" />
    <div class="closeup-view">
      <img class="painting" :src="painting" alt="" draggable="false" />
      <!-- Painted states (`corridor/`); the lamp and the glint of the key are light and come from here. -->
      <img v-if="!keyVisible" class="part" :src="keyGone" :style="parts.keyGone" alt="" data-part="key-gone" draggable="false" />
      <span v-else ref="key" class="part key-glint" :style="parts.glint" aria-hidden="true"></span>
      <template v-if="ready">
        <img class="part" :src="keyInPanel" :style="parts.keyInPanel" alt="" data-part="key-in-panel" draggable="false" />
        <img class="part" :src="gateOpen" :style="parts.gateOpen" alt="" data-part="gate-open" draggable="false" />
      </template>
      <span class="part lamp" :class="{ ready }" :style="parts.lamp" aria-hidden="true"></span>
      <p class="lift-status" :class="{ ready }" role="status">{{ ready ? ui.ready : ui.maintenance }}</p>
      <template v-if="!playtest.conversing">
        <button v-if="ready" type="button" class="lift-spot" :style="spots['lift-gate'].style" data-spot="lift-gate" @click="$emit('ride')">
          <DoorShape :place="spots['lift-gate']" />
          <span class="sign"><ChevronsUp aria-hidden="true" />{{ playtest.ui.up }}</span>
        </button>
        <button type="button" class="lift-spot above" :style="spots['lift-panel'].style" data-spot="lift-panel" @click="$emit('inspect', 'lift-panel')">
          <DoorShape :place="spots['lift-panel']" />
          <span class="sign">{{ ready ? ui.keyInstalled : ui.panel }}</span>
        </button>
        <button v-if="!ready" type="button" class="lift-spot below" :style="spots['lift-grille'].style" data-spot="lift-grille" @click="$emit('inspect', 'lift-grille')">
          <DoorShape :place="spots['lift-grille']" />
          <span class="sign">{{ ui.grille }}</span><span v-if="keyVisible" class="sr-only">{{ ui.keyVisible }}</span>
        </button>
        <button type="button" class="step-back" @click="$emit('back')"><ArrowLeft aria-hidden="true" />{{ ui.stepBack }}</button>
      </template>
      <slot />
    </div>
  </section>
</template>

<script>
import { ArrowLeft, ChevronsUp } from 'lucide-vue-next';
import AmbientLight from '../../src/game/ui/AmbientLight.vue';
import DoorShape from './DoorShape.vue';
import { liftParts, liftSpots } from './corridor/places.js';
import painting from './corridor/lift-closeup.webp?url';
import gateOpen from './corridor/lift-gate-open.webp?url';
import keyGone from './corridor/lift-key-gone.webp?url';
import keyInPanel from './corridor/lift-key-in-panel.webp?url';

/** Painted close-up of the lift in the lower corridor: its control panel and the grille with the lost key. */
export default {
  name: 'LiftCloseup',
  components: { AmbientLight, ArrowLeft, ChevronsUp, DoorShape },
  inject: ['playtest'],
  props: { ready: Boolean, keyVisible: Boolean },
  emits: ['inspect', 'ride', 'back'],
  expose: ['keyRect'],
  data: () => ({ painting, gateOpen, keyGone, keyInPanel, parts: liftParts, spots: liftSpots }),
  computed: { ui() { return this.playtest.deckUi; } },
  methods: { keyRect() { return this.$refs.key?.getBoundingClientRect(); } },
};
</script>

<style scoped>
.closeup { position: relative; container-type: size; display: grid; place-items: center; overflow: hidden; background: var(--c-background); }
.closeup-view { position: relative; width: min(100cqw, 177.777cqh); aspect-ratio: 16/9; overflow: hidden; container-type: inline-size; }
.painting { position: absolute; inset: 0; width: 100%; height: 100%; }
.part { position: absolute; pointer-events: none; }
/* Only the painted outline and its label react. */
.lift-spot { position: absolute; pointer-events: none; outline: none; }
.sign, .lift-status, .step-back {
  display: flex; align-items: center; gap: .4em; padding: .3em .65em; color: #ffe2a6; background: #112833f2;
  border: 1px solid #ccac7a; border-radius: .55em; font-size: clamp(.78rem, 1.4cqw, 1.1rem); font-weight: 700; line-height: 1.15; white-space: nowrap;
}
.sign { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: auto; cursor: pointer; }
.above .sign { top: -2%; transform: translate(-50%, -100%); }
.below .sign { top: 97%; }
.sign svg, .step-back svg { width: 1.2em; height: 1.2em; }
/* Hangs on the brass band above the gate. */
.lift-status { position: absolute; left: 32.6%; top: 12.4%; transform: translate(-50%, -50%); color: #f0a07f; border-color: #8d7a63; }
.lift-status.ready { color: #a4f6d0; }
.step-back { position: absolute; left: 3%; bottom: 3%; min-height: 44px; color: #cfe7df; border-color: #54777b; font-weight: 400; cursor: pointer; }
.step-back:hover, .step-back:focus-visible { background: #31555a; outline: 2px solid #ffdc97; }
.lamp {
  --lamp: #f5381a; border-radius: 50%;
  background: radial-gradient(circle at 40% 34%, #ffffff80, transparent 24%), radial-gradient(circle, var(--lamp) 30%, color-mix(in srgb, var(--lamp) 45%, #1c0d08) 95%);
  opacity: .92; box-shadow: 0 0 1.6cqw color-mix(in srgb, var(--lamp) 70%, transparent);
}
.lamp.ready { --lamp: #38dc8c; }
.key-glint { background: radial-gradient(closest-side, #ffe9b0, transparent); mix-blend-mode: soft-light; opacity: .55; }
@media (prefers-reduced-motion: no-preference) {
  .key-glint { animation: key-glint 2.6s ease-in-out infinite; }
}
@keyframes key-glint { 50% { opacity: 1; } }
</style>
