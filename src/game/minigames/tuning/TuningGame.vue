<template>
  <div class="grid w-[52em] max-w-full gap-[1.2em]">
    <div class="relative overflow-hidden rounded-theme border border-line bg-surface/70">
      <svg :viewBox="`0 0 ${W} ${H}`" class="block h-[15em] w-full" aria-hidden="true" preserveAspectRatio="none">
        <line v-for="i in 7" :key="i" :x1="(i * W) / 8" :x2="(i * W) / 8" y1="0" :y2="H" class="stroke-line" stroke-width="1" />
        <line x1="0" :x2="W" :y1="H / 2" :y2="H / 2" class="stroke-line" stroke-width="1" />
        <path :d="targetPath" fill="none" class="stroke-muted" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" />
        <path :d="currentPath" fill="none" class="glimmer-wave" :class="{ on: solved }" stroke-width="3.5" stroke-linejoin="round" />
      </svg>
      <div class="absolute bottom-0 left-0 h-[.35em] bg-accent transition-[width] duration-200" :style="{ width: match * 100 + '%' }"></div>
    </div>
    <p class="text-center tabular-nums text-muted" aria-live="polite">{{ game.ui('game.tuning.match', { p: Math.round(match * 100) }) }}</p>
    <div class="grid grid-cols-3 gap-[1.6em]">
      <label v-for="p in params" :key="p" class="grid gap-[.4em]">
        <span class="font-display font-bold">{{ game.ui('game.tuning.' + p) }}</span>
        <input type="range" min="0" max="1000" step="1" class="glimmer-range tap" :value="Math.round(values[p] * 1000)" :disabled="solved"
          @input="set(p, $event.target.value / 1000)" />
      </label>
    </div>
  </div>
</template>

<script>
import { PARAMS, normalizeConfig, waveform, wavePath, isTuned, closeness } from '../../../engine/minigames/tuning.js';

/** Three sliders shape a wave that has to match the target. Logic: engine/minigames/tuning.js. */
export default {
  name: 'TuningGame',
  inject: ['game'],
  props: { config: { type: Object, default: () => ({}) }, solved: { type: Boolean, default: false } },
  emits: ['solved'],
  data() {
    const cfg = normalizeConfig(this.config);
    return { W: 800, H: 240, params: PARAMS, target: cfg.target, tolerance: cfg.tolerance, values: { ...cfg.start } };
  },
  computed: {
    targetPath() { return wavePath(waveform(this.target), this.W, this.H); },
    currentPath() { return wavePath(waveform(this.values), this.W, this.H); },
    match() { return closeness(this.values, this.target); },
  },
  methods: {
    set(p, v) {
      this.values[p] = v;
      if (isTuned(this.values, this.target, this.tolerance)) {
        this.values = { ...this.target };
        this.$emit('solved');
      }
    },
  },
};
</script>

<style>
.glimmer-wave { stroke: var(--c-accent); transition: filter .3s; }
.glimmer-wave.on { stroke: var(--c-glow); filter: drop-shadow(0 0 6px var(--c-glow)); }
</style>
