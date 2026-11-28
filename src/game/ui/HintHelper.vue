<template>
  <div class="flex min-w-0 items-center gap-[.8em]">
    <button type="button" class="tap glimmer-charge relative grid h-[4.6em] w-[4.6em] shrink-0 place-items-center rounded-full"
      :style="{ '--p': Math.round(charge * 100) }" :aria-label="label" :title="label" :aria-disabled="charge < 1 || null" @click="$emit('ask')">
      <span class="absolute inset-[.32em] grid place-items-center rounded-full bg-surface" :class="{ 'glimmer-ready': charge >= 1 }">
        <img :src="image" alt="" class="h-[70%] w-[70%] object-contain" draggable="false" />
      </span>
    </button>
    <div class="grid min-w-0 gap-[.2em]">
      <p class="font-display font-bold leading-none text-accent">{{ name }}</p>
      <p class="line-clamp-3 text-[.85em] leading-snug text-muted" aria-live="polite">{{ bark }}</p>
    </div>
  </div>
</template>

<script>
/** The mission's hint helper: avatar with charge ring, name and its latest bark. */
export default {
  name: 'HintHelper',
  inject: ['game'],
  props: {
    name: { type: String, required: true },
    image: { type: String, required: true },
    bark: { type: String, default: '' },
    charge: { type: Number, default: 1 },
  },
  emits: ['ask'],
  computed: {
    label() { return this.game.ui(this.charge < 1 ? 'game.helperCharging' : 'game.helper', { name: this.name }); },
  },
};
</script>

<style>
.glimmer-charge { background: conic-gradient(var(--c-accent) calc(var(--p) * 1%), var(--c-line) 0); }
.glimmer-charge[aria-disabled] { cursor: wait; }
.glimmer-ready { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c-accent) 60%, transparent); animation: glimmer-ready-kf 2.4s ease-out infinite; }
@keyframes glimmer-ready-kf { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c-accent) 55%, transparent); } 70%, 100% { box-shadow: 0 0 0 .7em transparent; } }
</style>
