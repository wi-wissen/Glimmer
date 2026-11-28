<template>
  <div class="grid gap-[.4em]">
    <p v-if="speaker" class="font-display text-[1.15em] font-bold text-accent">{{ speaker }}</p>
    <p class="glimmer-subs leading-snug" :class="size" aria-live="polite">
      <template v-for="(c, i) in cues" :key="i"><span :class="{ on: i <= active }">{{ c.text }}</span>{{ i < cues.length - 1 ? ' ' : '' }}</template>
    </p>
  </div>
</template>

<script>
/** Subtitle text; words up to `active` are lit (active ≥ cues.length shows the whole line). */
export default {
  name: 'Subtitles',
  props: {
    speaker: { type: String, default: '' },
    cues: { type: Array, default: () => [] },
    active: { type: Number, default: Infinity },
    size: { type: String, default: 'text-[1.6em]' },
  },
};
</script>

<style>
.glimmer-subs span { opacity: .32; transition: opacity .12s; }
.glimmer-subs span.on { opacity: 1; }
</style>
