<template>
  <svg class="flick" data-figure="flick" :data-mood="stance" :class="[`arms-${stance}`, { working, holding, presenting: act !== null }]" :viewBox="viewBox" aria-hidden="true">
    <defs>
      <clipPath :id="ref('chamber')"><rect x="608" y="460" width="318" height="289" rx="30" /></clipPath>
      <clipPath :id="ref('grown')"><rect class="grown" x="-200" :y="-168 * grown" width="400" height="300" /></clipPath>
      <clipPath :id="ref('lens')"><circle r="1" /></clipPath>
      <radialGradient :id="ref('eye')"><stop stop-color="#fff3cf" /><stop offset=".55" stop-color="#f7bd4e" /><stop offset="1" stop-color="#a5610f" /></radialGradient>
      <radialGradient :id="ref('warm')" cy=".7"><stop stop-color="#ffe09a" /><stop offset="1" stop-color="#ffb84a" stop-opacity=".25" /></radialGradient>
      <radialGradient :id="ref('floor')"><stop stop-color="#070c12" stop-opacity=".8" /><stop offset="1" stop-color="#070c12" stop-opacity="0" /></radialGradient>
    </defs>
    <ellipse cx="767" cy="986" rx="205" ry="24" :fill="url('floor')" />

    <g :transform="placeOf('spool')"><g class="spool"><image v-bind="image('spool')" /></g></g>
    <g :transform="placeOf('wheel')"><g class="wheel"><image v-bind="image('wheel')" /></g></g>
    <g :transform="placeOf('treadle')"><image v-bind="image('treadle')" /></g>
    <image v-bind="image('body')" />

    <!-- The chamber: the thumb hat grows on its tray, which sinks as the hat gets taller. -->
    <rect class="glow" :style="{ opacity: pose.glow }" x="608" y="460" width="318" height="289" rx="30" :fill="url('warm')" />
    <g :clip-path="url('chamber')"><g class="nozzle"><g :transform="placeOf('nozzle')"><image v-bind="image('nozzle')" /></g></g></g>
    <g class="lift" :style="{ transform: `translateY(${84 * (grown - 1)}px)` }">
      <g :transform="placeOf('tray')"><image v-bind="image('tray')" /></g>
      <g v-if="!holding && !given" :transform="placeOf('hat')"><g :clip-path="url('grown')"><image v-bind="image('hat')" /></g></g>
    </g>

    <g :transform="`translate(0 ${neck})`"><g class="tilt pose" :style="{ transform: `translateY(${pose.lift}px) rotate(${pose.tilt}deg)` }"><g class="nod">
      <image v-bind="image('head')" />
      <g v-for="([x, y, r], i) in lenses" :key="x" :transform="`translate(${x} ${y}) scale(${r})`" :clip-path="url('lens')">
        <g class="pose" :style="{ transform: `translate(${gaze}px, ${pose.gy}px)` }"><g class="look"><g class="blink">
          <circle r=".78" :fill="url('eye')" /><circle r=".33" fill="#1c1004" class="pose" :style="{ transform: `scale(${pose.pupil})` }" /><circle cx="-.27" cy="-.27" r=".17" fill="#fff" opacity=".95" />
        </g></g></g>
        <EyeLids figure="flick" :lid="Math.max(0, pose.lid + (i ? 1 : -1) * pose.odd)" :low="pose.low" :slant="(i ? -1 : 1) * pose.slant" />
      </g>
      <image v-if="wearsHat" :href="topHat" x="572" y="-30" width="302" height="171" preserveAspectRatio="none" transform="rotate(-9 723 141)" />
    </g></g></g>

    <g v-for="(arm, side) in arms" :key="side" class="arm" :class="side" :transform="`translate(${arm.shoulder.join(' ')})${arm.mirrored ? ' scale(-1 1)' : ''}`">
      <g class="turn" :style="{ rotate: `${angles[side][0]}deg` }"><g class="swing">
        <image v-bind="limb(`upper-${side}`, arm.upper.from)" />
        <g :transform="`translate(${arm.upper.length} 0)`"><g class="turn" :style="{ rotate: `${angles[side][1]}deg` }"><g class="swing fore">
          <image v-bind="limb(`fore-${side}`, arm.fore.from)" />
          <!-- The hat stays upright while the arm turns, so it turns along even before the claw holds it. -->
          <g v-if="side === 'right'" :transform="`translate(${arm.fore.length} 0)`">
            <g class="turn" :style="{ rotate: `${-angles.right[0] - angles.right[1]}deg` }"><g class="held"><g :transform="`scale(${placed.hat.scale})`"><image v-bind="image('hat')" /></g></g></g>
          </g>
        </g></g></g>
      </g></g>
    </g>
  </svg>
</template>

<script>
import { useId } from 'vue';
import EyeLids from './EyeLids.vue';
import { arms, canvas, hatStages, lenses, neck, parts, placed, poses, rescued } from './flick.js';

const files = import.meta.glob('./flick-*.webp', { eager: true, import: 'default', query: '?url' });
/** The ways of the hand: into the chamber, out with the hat, and back. */
const REACH_MS = 900;

/**
 * Flick prints one tiny hat during the whole act, and it grows with the player's progress. When it is finished he
 * takes it out and shows it, and the player wears it when pressing Send. The top hat found on his bench is safe with
 * him. The parts and joints are in flick.js, how they were painted and cut in
 * assets-src/stillgrund/figures/figures.md. The parent sets the state as classes: `talking` while his words run,
 * `listening` while someone else speaks. What he feels is `mood`: a pose in flick.js, unless the hat keeps his hands busy.
 */
export default {
  name: 'FlickFigure',
  components: { EyeLids },
  inject: ['playtest'],
  props: {
    mood: { type: String, default: 'neutral' },
    /** Where he looks while he listens: at a guest at the left (-1) or at the right (1) of the card. */
    toward: { type: Number, default: -1 },
  },
  data: () => ({
    uid: useId(), arms, lenses, neck, placed, viewBox: canvas.join(' '),
    /** Where he is with showing the hat: null, `reach`, `show` or `return`. */
    act: null,
  }),
  computed: {
    circuit() { return this.playtest.session.circuit; },
    /** His line about the finished hat is on screen. */
    showing() {
      const { events, beats } = this.playtest.session.lowerDeck;
      return this.playtest.heard?.lineId === events[beats.dodge].lines.at(-1);
    },
    given() { return this.playtest.facts.sent; },
    finished() { return this.playtest.facts.used(this.circuit.room).includes(this.circuit.interaction); },
    grown() { return hatStages[this.finished ? 2 : this.playtest.facts.searchDone(this.circuit.room) ? 1 : 0]; },
    working() { return !this.playtest.heard && !this.finished; },
    holding() { return this.act === 'show' || this.act === 'return'; },
    stance() {
      if (this.act) return this.act === 'show' ? 'show' : 'reach';
      return this.playtest.heard ? this.mood : 'rest';
    },
    pose() { return poses[this.stance]; },
    angles() { return this.pose; },
    gaze() { return this.stance === 'listen' ? -this.toward * this.pose.gx : this.pose.gx; },
    wearsHat() { return this.playtest.facts.found(this.circuit.room).includes(rescued); },
    topHat() { return this.playtest.asset(`rooms/${this.circuit.room}/items/${rescued}/sprite.webp`); },
  },
  watch: {
    showing: {
      immediate: true,
      handler(showing) {
        clearTimeout(this.timer);
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (still) this.act = showing ? 'show' : null;
        else if (showing) this.then('reach', 'show');
        else if (this.act) this.then(this.holding ? 'return' : 'reach', null);
      },
    },
  },
  beforeUnmount() { clearTimeout(this.timer); },
  methods: {
    then(now, next) {
      this.act = now;
      this.timer = setTimeout(() => { this.act = next; }, REACH_MS);
    },
    ref(name) { return `flick-${this.uid}-${name}`; },
    url(name) { return `url(#${this.ref(name)})`; },
    placeOf(id) {
      const { at, scale } = placed[id];
      return `translate(${at.join(' ')}) scale(${scale})`;
    },
    /** A part with its joint at the origin, so it turns and grows around it. */
    image(id) { return this.limb(id, placed[id]?.from ?? [0, 0]); },
    limb(id, [x, y]) {
      const [left, top, width, height] = parts[id];
      return { href: files[`./flick-${id}.webp`], x: left - x, y: top - y, width, height };
    },
  },
};
</script>

<style scoped>
.flick { display: block; overflow: visible; pointer-events: none; user-select: none; }
.flick g { transform-origin: 0 0; }
.flick :is(.tilt, .nod) { transform-origin: 768px 322px; }
.glow { mix-blend-mode: screen; }
/* From the tray into the claw. */
.held { visibility: hidden; transform: translate(-55px, 44px); }
.holding .held { visibility: visible; }
.arms-show .held { transform: translate(18px, 8px) rotate(-6deg); }

@media (prefers-reduced-motion: no-preference) {
  .turn { transition: rotate .85s ease-in-out; }
  .held { transition: transform .85s ease-in-out; }
  .glow { transition: opacity .5s; }
  .lift, .grown { transition: transform 2.4s ease-in-out, y 2.4s ease-in-out; }
  .swing { animation: swing 5.2s ease-in-out infinite; }
  .swing.fore { animation-duration: 4.1s; }
  .left .swing { animation-direction: reverse; }
  .speaking:not(.presenting) .swing { animation: wave 2.6s ease-in-out infinite; }
  .speaking:not(.presenting) .swing.fore { animation-duration: 1.9s; }
  /* He drums with one claw while he waits for his turn. */
  .arms-listen .left .swing.fore { animation: drum .8s ease-in-out infinite; }
  .nod { animation: nod 5.6s ease-in-out infinite; }
  .talking .nod { animation: chat 1.5s ease-in-out infinite; }
  .blink { animation: blink 4.6s infinite; }
  .talking:not(.quiet) .glow { animation: flicker .9s ease-in-out infinite alternate; }
  .working .nozzle { animation: print 1.3s ease-in-out infinite alternate; }
  .working .look { animation: follow 1.3s ease-in-out infinite alternate; }
  .working .spool { animation: turn 9s linear infinite; }
  .working .wheel { animation: turn 4s linear infinite; }
}
@keyframes swing { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
@keyframes wave { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes drum { 0%, 60%, 100% { transform: none; } 30% { transform: rotate(-5deg); } }
@keyframes nod { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.2deg); } }
@keyframes chat { 0%, 100% { transform: rotate(-3deg); } 50% { transform: translateY(5px) rotate(3deg); } }
@keyframes blink { 0%, 95%, 100% { transform: none; } 97.5% { transform: scaleY(.08); } }
@keyframes flicker { 0% { opacity: .22; } 35% { opacity: .6; } 60% { opacity: .35; } 100% { opacity: .72; } }
@keyframes print { from { transform: translateX(-62px); } to { transform: translateX(62px); } }
@keyframes follow { from { transform: translateX(-.2px); } to { transform: translateX(.2px); } }
@keyframes turn { to { transform: rotate(360deg); } }
</style>
