<template>
  <!-- Painted lids over an eye from above and below. Place it inside the clip of the glass; `size` is half its width and height. -->
  <g :transform="`translate(${at.join(' ')}) scale(${size.join(' ')})`">
    <linearGradient :id="shade" x2="0" y2="1"><stop stop-color="#080402" stop-opacity=".6" /><stop offset="1" stop-color="#080402" stop-opacity="0" /></linearGradient>
    <g class="pose" :style="{ transform: `translateY(${-1.2 + 2.1 * lid}px) rotate(${slant}deg)` }">
      <rect x="-1.7" y=".03" width="3.4" height=".42" :fill="`url(#${shade})`" /><image v-bind="upper" />
    </g>
    <g class="pose" :style="{ transform: `translateY(${1.2 - 2.1 * low}px)` }"><image v-bind="lower" /></g>
  </g>
</template>

<script>
import { useId } from 'vue';

const files = import.meta.glob('./*-lid-*.webp', { eager: true, import: 'default', query: '?url' });
/** Height by width of each painted lid. */
const shapes = { register: [291 / 563, 102 / 562], pip: [345 / 523, 121 / 523], flick: [243 / 373, 93 / 372] };
/** Wider than the glass, so a tilted lid still covers it from side to side. */
const width = 3.4;

/**
 * How the lids were painted and cut: assets-src/stillgrund/figures/figures.md.
 * The parent's `.pose` class lets them glide from mood to mood.
 */
export default {
  name: 'EyeLids',
  props: {
    figure: { type: String, required: true },
    at: { type: Array, default: () => [0, 0] }, size: { type: Array, default: () => [1, 1] },
    /** How far the eye is covered, 0–1, and the tilt of the upper lid in degrees. */
    lid: { type: Number, default: 0 }, low: { type: Number, default: 0 }, slant: { type: Number, default: 0 },
  },
  data: () => ({ shade: `lid-${useId()}` }),
  computed: {
    /** The rims bulge a little into the eye: by .15 from above, by .12 from below. */
    upper() { const height = this.tall(0); return this.picture('upper', .15 - height, height); },
    lower() { return this.picture('lower', -.12, this.tall(1)); },
  },
  methods: {
    tall(part) { return shapes[this.figure][part] * width * this.size[0] / this.size[1]; },
    picture(part, y, height) {
      return { href: files[`./${this.figure}-lid-${part}.webp`], x: -width / 2, y, width, height, preserveAspectRatio: 'none' };
    },
  },
};
</script>
