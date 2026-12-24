<template>
  <section class="vestibule" :aria-label="playtest.text.rooms[room]">
    <AmbientLight :src="painting" />
    <div ref="view" class="vestibule-view">
      <!-- What can be clicked lies above the picture, so a click on the picture itself has hit nothing. -->
      <SoftPicture class="painting" :src="painting" @click="phase === 'search' && $emit('miss')" />
      <!-- Painted states (`arrival/`); lamp, sign and the glow of the cell come from here. -->
      <!-- As in the other rooms every patch is there from the start: a find fades in, a later visit shows it at once. -->
      <img v-for="(place, id) in places" :key="id" class="part gone" :class="{ on: found.includes(id) }" :src="place.gone" :style="place.patch"
        alt="" decoding="sync" :data-gone="id" draggable="false" />
      <img class="part gone" :class="{ on: toolboxOpen }" :src="boxOpen" :style="parts.toolboxOpen" alt="" decoding="sync"
        data-part="toolbox-open" draggable="false" />
      <template v-if="cellShown">
        <img ref="cell" class="part cell" :src="cell" :style="parts.cell" alt="" data-part="cell" draggable="false" />
        <span class="part cell-glow" :style="parts.cell" aria-hidden="true"></span>
      </template>
      <img v-if="unlocked" class="part" :src="hatchOpen" :style="parts.hatchOpen" alt="" decoding="sync" data-part="hatch-open" draggable="false" />
      <span class="part lamp" :class="{ ready: unlocked }" :style="parts.lamp" aria-hidden="true"></span>
      <span class="part sign" :style="parts.sign" aria-hidden="true">{{ playtest.text.rooms[corridor] }}</span>

      <!-- The outlines show neither a hand nor a glow, so the pointer does not give away what belongs to the search. -->
      <button v-for="tool in remaining" :key="tool.id" type="button" class="arrival-tool"
        :class="{ hinted: hint?.level === 2 && hint.id === tool.id }" :style="places[tool.id].style" :data-tool="tool.id"
        :aria-label="playtest.text.items[tool.id]" :disabled="phase !== 'search'" :inert="playtest.conversing || null"
        @click="collect(tool.id)">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="reach" :d="places[tool.id].shape" /><path class="glow" :d="places[tool.id].shape" />
        </svg>
      </button>

      <button class="inner-hatch" type="button" :style="hatch.style" :disabled="!unlocked" :inert="playtest.conversing || null"
        :aria-label="unlocked ? playtest.text.rooms[corridor] : ui.lockedHatch" @click="$emit('enter', $event.currentTarget)">
        <DoorShape v-if="unlocked" :place="hatch" />
        <span v-else class="hatch-note"><LockKeyhole aria-hidden="true" /><span v-for="part in ui.lockedHatch.split(' · ')" :key="part">{{ part }}</span></span>
      </button>

      <div v-if="hint" :key="hint.id + hint.level" class="glimmer-hint pointer-events-none absolute rounded-full" :class="'l' + hint.level" :style="hintStyle"></div>

      <slot />
    </div>
  </section>
</template>

<script>
import { LockKeyhole } from 'lucide-vue-next';
import AmbientLight from '../../src/game/ui/AmbientLight.vue';
import { flyToSlot } from '../../src/game/flyToSlot.js';
import DoorShape from './DoorShape.vue';
import SoftPicture from './SoftPicture.vue';
import { hintCircle } from '../../src/engine/hints.js';
import { corridor, vestibule } from './arrival.js';
import { hatch, parts, tools } from './arrival/places.js';
import cell from './arrival/cell.webp?url';
import hatchOpen from './arrival/hatch-open.webp?url';
import boxOpen from './arrival/toolbox-open.webp?url';
import painting from './arrival/room.webp?url';

const percent = style => ['left', 'top', 'width', 'height'].map(side => parseFloat(style[side]));

/** The painted arrival airlock. Only Pip's own things can be taken; everything else just lies around. */
export default {
  name: 'ArrivalScene',
  components: { AmbientLight, DoorShape, LockKeyhole, SoftPicture },
  inject: ['game', 'playtest'],
  props: {
    phase: String, found: Array,
    /** Pip's hint: `{ id, level }`, one step more precise each time (`src/engine/hints.js`). */
    hint: Object,
    /** Pip opens his toolbox once all his things are together, and closes it when the cell is out. */
    toolboxOpen: Boolean,
    /** The recovered cell lies in the toolbox until it goes into the case. */
    cellShown: Boolean,
    /** Screen rectangle of the order for a thing. */
    orderSlot: Function,
  },
  emits: ['find', 'miss', 'enter'],
  expose: ['cellRect'],
  data: () => ({ room: vestibule, corridor, painting, cell, hatchOpen, boxOpen, hatch, parts, places: tools }),
  computed: {
    ui() { return this.playtest.arrivalUi; },
    unlocked() { return this.playtest.registered; },
    hintStyle() {
      const [left, top, width, height] = percent(tools[this.hint.id].style);
      const size = { w: 1600, h: 900 };
      const box = [left * 16, top * 9, (left + width) * 16, (top + height) * 9];
      const { x, y, r } = hintCircle(box, size, this.hint.level);
      const high = r * size.w / size.h;
      return { left: `${(x - r) * 100}%`, top: `${(y - high) * 100}%`, width: `${r * 200}%`, height: `${high * 200}%` };
    },
    remaining() { return this.playtest.session.arrival.tools.filter(tool => !this.found.includes(tool.id)); },
  },
  created() { this.flyers = new Set(); },
  beforeUnmount() { for (const flyer of this.flyers) flyer.cancel(); },
  methods: {
    collect(id) {
      const { style, whole } = tools[id];
      const from = this.screenRect((whole ?? { style }).style);
      const slot = this.orderSlot(id);
      this.$emit('find', id);
      this.game.audio?.sfx('found');
      flyToSlot(this.cutOut(id), from, slot, this.flyers);
    },
    screenRect(style) {
      const view = this.$refs.view.getBoundingClientRect();
      const [left, top, width, height] = percent(style);
      return { left: view.left + view.width * left / 100, top: view.top + view.height * top / 100, width: view.width * width / 100, height: view.height * height / 100 };
    },
    /** The thing itself, cut out of the painting along its outline. */
    cutOut(id) {
      const { style, shape, whole } = tools[id];
      if (whole) return Object.assign(document.createElement('img'), { src: whole.src, alt: '' });
      const [left, top, width, height] = percent(style);
      const node = document.createElement('div');
      node.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <clipPath id="cut-${id}"><path d="${shape}"/></clipPath>
        <image href="${painting}" preserveAspectRatio="none" clip-path="url(#cut-${id})" x="${-left / width * 100}" y="${-top / height * 100}"
          width="${10000 / width}" height="${10000 / height}"/></svg>`;
      Object.assign(node.firstChild.style, { display: 'block', width: '100%', height: '100%' });
      return node;
    },
    cellRect() { return this.$refs.cell?.getBoundingClientRect(); },
  },
};
</script>

<style scoped>
.vestibule { position: relative; container-type: size; display: grid; place-items: center; overflow: hidden; background: var(--c-background); }
.vestibule-view { position: relative; width: min(100cqw, 177.777cqh); aspect-ratio: 16/9; overflow: hidden; container-type: inline-size; background: var(--soft-vestibule) center / 100% 100%; }
.painting { position: absolute; inset: 0; width: 100%; height: 100%; }
.part { position: absolute; pointer-events: none; }
.gone { opacity: 0; }
.gone.on { opacity: 1; }
.arrival-tool, .inner-hatch { position: absolute; pointer-events: none; outline: none; }
.arrival-tool { cursor: default; }
.arrival-tool svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.arrival-tool path { vector-effect: non-scaling-stroke; stroke-linejoin: round; }
/* A click just beside the outline still counts. */
.reach { fill: transparent; stroke: transparent; stroke-width: 14px; pointer-events: all; }
.arrival-tool:disabled .reach { pointer-events: none; }
.glow { fill: transparent; stroke: transparent; stroke-width: 3px; pointer-events: none; }
.arrival-tool:is(.hinted, :focus-visible) .glow { fill: #ffe2a040; stroke: #ffe4a5; filter: drop-shadow(0 0 .6cqw #ffd27a); }
.sign {
  display: grid; place-items: center; transform: rotate(-6deg); text-align: center; text-wrap: balance;
  font-family: var(--font-display); font-size: 1.5cqw; font-weight: 700; line-height: 1.05; color: #4b3424;
}
.hatch-note {
  position: absolute; left: 50%; top: 54%; transform: translate(-50%, -50%); width: 66%; display: grid; justify-items: center; gap: .15em;
  padding: .5em .6em; color: #ffe2a6; background: #112833e8; border: 1px solid #ccac7a; border-radius: .55em;
  font-size: clamp(.75rem, 1.3cqw, 1.05rem); font-weight: 700; line-height: 1.2; text-wrap: balance;
}
.hatch-note svg { width: 1.3em; height: 1.3em; }
.lamp {
  --lamp: #f5381a; border-radius: 50%; opacity: .85;
  background: radial-gradient(circle at 40% 32%, #ffffff90, transparent 26%), radial-gradient(circle, var(--lamp) 25%, color-mix(in srgb, var(--lamp) 55%, transparent) 95%);
  box-shadow: 0 0 1.8cqw color-mix(in srgb, var(--lamp) 70%, transparent);
}
.lamp.ready { --lamp: #38dc8c; }
.cell-glow { background: radial-gradient(closest-side, #ffe9b0, transparent); mix-blend-mode: soft-light; }
@media (prefers-reduced-motion: no-preference) {
  .gone { transition: opacity .25s ease-out; }
  .cell { animation: appear .25s ease-out; }
  .cell-glow { animation: cell-glow 2s ease-in-out infinite alternate; }
}
@keyframes appear { from { opacity: 0; } }
@keyframes cell-glow { from { opacity: .3; } }
</style>
