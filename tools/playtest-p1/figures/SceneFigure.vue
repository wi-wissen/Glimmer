<template>
  <svg class="scene-figure" :class="`mood-${mood}`" :data-figure="id" :data-mood="mood" :viewBox="viewBox" aria-hidden="true">
    <defs>
      <filter :id="ref('soft')" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="9" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <radialGradient :id="ref('eye')"><stop v-for="(color, i) in eye" :key="i" :offset="[0, .55, 1][i]" :stop-color="color" /></radialGradient>
      <radialGradient :id="ref('voice')"><stop stop-color="#7dfff0" /><stop offset="1" stop-color="#7dfff0" stop-opacity="0" /></radialGradient>
    </defs>

    <!-- Register hangs from an arm with a ball joint: each part carries the next one. -->
    <g v-if="id === 'register'" class="joint boom" style="transform-origin: 480px -20px">
      <image :href="art.registerRodUpper" v-bind="tall" />
      <g class="joint elbow" style="transform-origin: 627px 200px">
        <image :href="art.registerRodLower" v-bind="tall" />
        <g class="joint hanging" style="transform-origin: 522px 385px">
          <image :href="art.registerBody" v-bind="tall" />
          <g class="joint pose" :style="turned(295, 948, `rotate(${pose.left}deg)`)"><image :href="art.registerArmLeft" v-bind="tall" class="joint arm" style="transform-origin: 295px 948px" /></g>
          <g class="joint pose" :style="turned(694, 951, `rotate(${-pose.right}deg)`)"><image :href="art.registerArmRight" v-bind="tall" class="joint arm other" style="transform-origin: 694px 951px" /></g>
          <g class="mouth" fill="#8fd0ff" opacity=".9"><rect x="470" y="799" width="52" height="7" rx="3" /><rect x="470" y="815" width="52" height="7" rx="3" /></g>
          <g class="joint pose" :style="turned(495, 760, body)"><g class="joint head" style="transform-origin: 495px 574px">
            <image :href="art.registerHead" v-bind="tall" />
            <clipPath :id="ref('lens')"><path d="M334 540C420 490 570 490 658 540C664 660 590 738 495 738S326 660 334 540Z" /></clipPath>
            <g :clip-path="url('lens')"><g class="eye"><g class="pose" :style="look">
              <g class="joint pose" :style="turned(495, 618, `scale(${pose.iris})`)"><circle cx="495" cy="618" r="88" :fill="url('eye')" :filter="url('soft')" /><circle cx="495" cy="618" r="80" fill="none" stroke="#2c5488" stroke-width="5" opacity=".7" /></g>
              <circle cx="495" cy="618" r="37" fill="#0a1422" class="joint pose" :style="turned(495, 618, `scale(${pose.pupil})`)" /><circle cx="465" cy="588" r="19" fill="#fff" opacity=".95" /><circle cx="522" cy="648" r="8" fill="#fff" opacity=".6" />
            </g></g><EyeLids figure="register" :at="[495, 614]" :size="[166, 124]" v-bind="lids" /></g>
          </g></g>
        </g>
      </g>
    </g>

    <g v-else-if="id === 'ranke'" class="growing">
      <image :href="art.rankeBody" v-bind="tall" />
      <g class="joint pose" :style="turned(498, 881, `rotate(${pose.leaves}deg)`)"><image :href="art.rankeArmLeft" v-bind="tall" class="joint arm" style="transform-origin: 498px 881px" /></g>
      <g class="joint pose" :style="turned(531, 856, `rotate(${-pose.leaves}deg)`)"><image :href="art.rankeArmRight" v-bind="tall" class="joint arm other" style="transform-origin: 531px 856px" /></g>
      <g class="joint pose" :style="turned(500, 608, body)"><g class="joint head" style="transform-origin: 500px 608px">
        <image :href="art.rankeHead" v-bind="tall" y="4" />
        <g :filter="url('soft')"><g class="pose" :style="look"><g v-for="(x, i) in [432, 568]" :key="x" class="joint pose"
          :style="turned(x, 432, `rotate(${(i ? -1 : 1) * pose.slant}deg) scale(${pose.wide}, ${pose.open + (i ? -1 : 1) * pose.odd})`)"><g class="eye">
          <ellipse :cx="x" cy="432" rx="34" ry="45" fill="#e4f7a4" /><ellipse :cx="x - 10" cy="416" rx="9.5" ry="11" fill="#fff" opacity=".85" />
        </g></g></g></g>
        <path class="mouth" :d="`M${500 - 38 * pose.mouth} ${524 - 8 * pose.smile}q${38 * pose.mouth} ${30 * pose.smile} ${76 * pose.mouth} 0`" fill="none" stroke="#e4f7a4" stroke-width="11" stroke-linecap="round" />
      </g></g>
    </g>

    <g v-else-if="id === 'pip'" class="joint pose" :style="turned(757, 540, body)"><g class="hovering">
      <image :href="art.pipBody" v-bind="broad" />
      <image :href="art.pipRotorLeft" v-bind="broad" class="joint rotor" style="transform-origin: 530px 205px" />
      <image :href="art.pipRotorRight" v-bind="broad" class="joint rotor" style="transform-origin: 990px 205px" />
      <clipPath :id="ref('lens')"><circle cx="757" cy="576" r="153" /></clipPath>
      <!-- Pip looks at the words beside him. -->
      <g :clip-path="url('lens')"><g class="eye"><g class="pose" :style="look">
        <g class="joint pose" :style="turned(757, 578, `scale(${pose.iris})`)"><circle cx="757" cy="578" r="112" :fill="url('eye')" :filter="url('soft')" /><circle cx="757" cy="578" r="102" fill="none" stroke="#14605e" stroke-width="6" opacity=".7" /></g>
        <circle cx="757" cy="578" r="47" fill="#07111c" class="joint pose" :style="turned(757, 578, `scale(${pose.pupil})`)" /><circle cx="720" cy="540" r="25" fill="#fff" opacity=".95" /><circle cx="792" cy="616" r="10" fill="#fff" opacity=".6" />
      </g></g><EyeLids figure="pip" :at="[757, 576]" :size="[153, 153]" v-bind="lids" /></g>
      <g class="mouth" fill="#c9fff6" :filter="url('soft')"><rect v-for="([x, y], i) in [[676, 788], [742, 793], [810, 788]]" :key="x" :x="x" :y="y" width="30" height="14" rx="7" class="joint pose"
        :style="turned(x + 15, y + 7, `translateY(${(i === 1 ? 7 : -7) * pose.smile}px) rotate(${(1 - i) * 14 * pose.smile}deg) scaleY(${pose.open})`)" /></g>
    </g></g>

    <!-- Schwelle is painted in the corridor; only her eyes and her handle move. -->
    <g v-else-if="id === 'schwelle'">
      <g class="joint door-eyes" style="transform-origin: 340px 290px"><g transform="rotate(-9 340 290)">
        <g v-for="x in [282, 398]" :key="x">
          <circle :cx="x" cy="290" r="41" fill="#26130b" stroke="#2a1508" stroke-width="20" /><circle :cx="x" cy="290" r="41" fill="none" stroke="#c48d38" stroke-width="12" />
          <g class="gaze" :filter="url('soft')"><circle :cx="x" cy="300" r="21" fill="#ffb58f" /><circle :cx="x - 6" cy="298" r="6" fill="#fff" /></g>
          <path class="lid" :d="`M${x - 36} 291A36 36 0 0 1 ${x + 36} 287Z`" fill="#6d5648" stroke="#2a1508" stroke-width="4" />
        </g>
      </g></g>
      <g class="door-handle">
        <path d="M352 517L426 517" stroke="#2a1508" stroke-width="29" stroke-linecap="round" /><path d="M352 516L426 517" stroke="#cf963f" stroke-width="21" stroke-linecap="round" />
        <path d="M354 511L420 511" stroke="#f3d384" stroke-width="5" stroke-linecap="round" />
      </g>
    </g>

    <template v-else>
      <!-- The horn never ends in the air. As a guest it grows out of the lower edge of the picture and fades there. In the
           corridor its foot fades into the painted horn below it, which stands behind the armrest of the bench. -->
      <linearGradient :id="ref('fade')" gradientUnits="userSpaceOnUse" x1="0" x2="0" :y1="guest ? 980 : 1330" :y2="guest ? 1477 : 1435"><stop stop-color="#fff" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient>
      <mask :id="ref('rooted')" maskUnits="userSpaceOnUse" x="-900" y="-1300" width="2800" height="4200"><rect x="-900" y="-1300" width="2800" height="4200" :fill="url('fade')" /></mask>
      <g :mask="url('rooted')"><g class="joint pose" :style="guest ? turned(321, 1500, posture) : null"><g class="joint horn" style="transform-origin: 30% 100%">
        <image :href="art.horn" v-bind="tall" />
        <g class="pose" :style="{ opacity: pose.light }"><ellipse class="glow" cx="728" cy="490" rx="150" ry="280" transform="rotate(-4 728 490)" :fill="url('voice')" /></g>
        <g class="bars" :style="{ '--pale': `${pose.pale * 100}%` }" stroke-width="24" stroke-linecap="round" :filter="url('soft')">
          <g v-for="[path, x, y] in bars" :key="path" class="joint pose" :style="turned(x, y, `scale(${pose.bars}, ${.45 + .55 * pose.bars})`)"><path :d="path" /></g>
        </g>
      </g></g></g>
    </template>
  </svg>
</template>

<script>
import { useId } from 'vue';
import EyeLids from './EyeLids.vue';
import horn from './horn.webp?url';
import pipBody from './pip-body.webp?url';
import pipRotorLeft from './pip-rotor-left.webp?url';
import pipRotorRight from './pip-rotor-right.webp?url';
import { cutouts, poses } from './poses.js';
import rankeArmLeft from './ranke-arm-left.webp?url';
import rankeArmRight from './ranke-arm-right.webp?url';
import rankeBody from './ranke-body.webp?url';
import rankeHead from './ranke-head.webp?url';
import registerArmLeft from './register-arm-left.webp?url';
import registerArmRight from './register-arm-right.webp?url';
import registerBody from './register-body.webp?url';
import registerHead from './register-head.webp?url';
import registerRodLower from './register-rod-lower.webp?url';
import registerRodUpper from './register-rod-upper.webp?url';

const art = { horn, pipBody, pipRotorLeft, pipRotorRight, rankeArmLeft, rankeArmRight, rankeBody, rankeHead, registerArmLeft, registerArmRight, registerBody, registerHead, registerRodLower, registerRodUpper };
const tall = { width: 1024, height: 1536 };
const broad = { width: 1536, height: 1024 };
/** Size of the drawing in a scene. */
const canvas = { schwelle: '0 0 600 1140', pip: '0 0 1536 1024' };
/** The three lights in the bell of the horn, each with its middle. */
const bars = [['M604 484L800 516', 702, 500], ['M600 545L786 604', 693, 574.5], ['M604 602L752 676', 678, 639]];
const eyes = { register: ['#e6f4ff', '#8fbdee', '#33639c'], pip: ['#d8fff8', '#5fd4c8', '#1b7d79'] };

/**
 * A figure that speaks: painted parts that turn on their joints, with eyes and mouth lights in code.
 * How it was painted and cut: assets-src/stillgrund/figures/figures.md.
 * The parent sets the state as classes: `talking` while its words run, `quiet` in a pause between them, `listening`,
 * `whisper`, `is-open` (Schwelle). What it feels is `mood` (poses.js).
 */
export default {
  name: 'SceneFigure',
  components: { EyeLids },
  props: {
    id: { type: String, required: true }, guest: Boolean,
    mood: { type: String, default: 'neutral' },
    /** A guest at the right of the card acts mirrored, so it still turns to the words. */
    mirrored: Boolean,
    /** Where a listener of the room looks: at a guest at the left (-1) or at the right (1) of the card. */
    toward: { type: Number, default: -1 },
  },
  data: () => ({ uid: useId(), art, tall, broad, bars }),
  computed: {
    viewBox() { return (this.guest && cutouts[this.id].join(' ')) || canvas[this.id] || '0 0 1024 1536'; },
    eye() { return eyes[this.id] ?? []; },
    pose() {
      const moods = poses[this.id === 'ship' ? 'horn' : this.id];
      return moods?.[this.mood] ?? moods?.neutral;
    },
    side() { return this.mirrored || (this.mood === 'listen' && !this.guest && this.toward > 0) ? -1 : 1; },
    body() {
      const { x, y, turn, size } = this.pose;
      return `translate(${this.side * x}px, ${y}px) rotate(${this.side * turn}deg) scale(${size})`;
    },
    posture() {
      const { x, turn, bend, wide, tall: height } = this.pose;
      return `translateX(${x}px) rotate(${turn}deg) skewX(${-bend}deg) scale(${wide}, ${height})`;
    },
    look() { return { transform: `translate(${this.side * this.pose.gx}px, ${this.pose.gy}px)` }; },
    lids() { return { lid: this.pose.lid, low: this.pose.low, slant: this.side * this.pose.slant }; },
  },
  methods: {
    /** A transform around a point of the painting. */
    turned: (x, y, transform) => ({ transformOrigin: `${x}px ${y}px`, transform }),
    ref(name) { return `figure-${this.uid}-${name}`; },
    url(name) { return `url(#${this.ref(name)})`; },
  },
};
</script>

<style scoped>
.scene-figure { display: block; overflow: visible; pointer-events: none; user-select: none; }
.joint, .growing, .hovering { transform-box: view-box; }
.growing { transform-origin: 50% 100%; }
.eye, .lid, .mouth, .bars path, .door-handle { transform-box: fill-box; transform-origin: center; }
.lid { transform-origin: 50% 0; }
.door-handle { transform-origin: 92% 50%; }
.bars { stroke: color-mix(in srgb, #d5c4ff var(--pale), #9ffff0); }
.whisper .bars { stroke: #d5c4ff; }
.gaze { transition: transform .5s; }
.listening .gaze { transform: translate(-10px, 4px); }
/* The open door shows its leaf much narrower; its own handle is painted there. */
.is-open .door-eyes { transform: translate(-104px, 20px) scale(.42, .8); }
.is-open .door-handle { opacity: 0; }

@media (prefers-reduced-motion: no-preference) {
  .growing { animation: sway 5s ease-in-out infinite; }
  /* The elbow bends against the swing and the body follows a little later, so it stays nearly upright.
     The pace stays the same while talking: a change would make the whole figure jump. */
  .boom { animation: boom 6s ease-in-out infinite; }
  .elbow { animation: elbow 6s ease-in-out -.35s infinite; }
  .hanging { animation: hang 6s ease-in-out .3s infinite both; }
  .hovering { animation: hover 2.6s ease-in-out infinite; }
  .arm { animation: arm 3.8s ease-in-out infinite; }
  .arm.other { animation: arm 4.4s ease-in-out infinite reverse; }
  .talking .arm { animation-duration: 1.3s; }
  .head { animation: nod 4.6s ease-in-out infinite; }
  .talking .head { animation-duration: 1.6s; }
  .rotor { animation: spin .1s linear infinite alternate; }
  .eye { animation: blink 4.6s infinite; }
  .lid { animation: droop 5.4s infinite; }
  .glow { animation: glow 3.2s ease-in-out infinite; }
  .bars { transition: stroke .5s; }
  .guest .horn { animation: nod 4s ease-in-out infinite; }
  .guest.talking .horn { animation: toot .5s ease-in-out infinite alternate; }
  .guest.mood-afraid .horn { animation: tremble .11s linear infinite alternate; }
  .talking:not(.quiet) :is(.mouth, .bars path) { animation: speak .34s steps(3, jump-none) infinite alternate; }
  .talking .bars :nth-child(2) path { animation-delay: -.2s; }
  .talking:not(.quiet) .door-handle { animation: rattle .3s ease-in-out infinite alternate; }
  .door-eyes { transition: transform .55s ease-out; }
}
@keyframes sway { 0%, 100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.4deg); } }
@keyframes boom { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes elbow { 0%, 100% { transform: rotate(6deg); } 50% { transform: rotate(-7deg); } }
@keyframes hang { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(5deg); } }
@keyframes hover { 50% { transform: translateY(-13px) rotate(1.5deg); } }
@keyframes arm { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(7deg); } }
@keyframes nod { 0%, 100% { transform: rotate(-2.4deg); } 50% { transform: rotate(2.8deg); } }
@keyframes spin { to { transform: scale(.86, .7); } }
@keyframes blink { 0%, 93%, 100% { transform: none; } 96% { transform: scaleY(.07); } }
@keyframes droop { 0%, 90%, 100% { transform: none; } 94% { transform: scaleY(1.9); } }
@keyframes glow { 50% { opacity: .7; } }
@keyframes toot { from { transform: scale(.98, 1.01); } to { transform: scale(1.045, .98) rotate(-2deg); } }
@keyframes tremble { from { transform: rotate(-.35deg); } to { transform: rotate(.35deg); } }
@keyframes speak { from { transform: scale(.72, .6); } to { transform: scale(1.12, 1.55); } }
@keyframes rattle { to { transform: rotate(-9deg); } }
</style>

<style>
/* From one mood to the next every part swings a little past its new place. Without motion it is simply there. */
@media (prefers-reduced-motion: no-preference) {
  [data-figure] .pose { transition: transform .5s cubic-bezier(.3, 1.5, .5, 1), opacity .5s; }
}
</style>
