<template>
  <div class="grid min-w-0 items-center gap-x-[.8em] gap-y-[.4em]" :class="vertical ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-[auto_minmax(0,1fr)]'">
    <button type="button" class="tap glimmer-charge relative grid h-[4.6em] w-[4.6em] shrink-0 place-items-center rounded-full" :class="{ 'self-start': !vertical }"
      :style="{ '--p': Math.round(charge * 100) }" :aria-label="label" :title="label" :aria-disabled="charge < 1 || null" @click="$emit('ask')">
      <span class="absolute inset-[.32em] grid place-items-center rounded-full bg-surface" :class="{ 'glimmer-ready': charge >= 1 }">
        <img :src="image" alt="" class="h-[70%] w-[70%] object-contain" draggable="false" />
      </span>
    </button>
    <div class="grid min-w-0 content-center gap-[.25em]">
      <!-- With a hint, "Pip is looking for: …" takes the place of the plain name. -->
      <p v-if="target && !vertical" class="break-words font-display font-bold leading-tight text-accent hyphens-auto" :lang="game.lang" aria-live="polite">{{ target }}</p>
      <p v-else class="font-display font-bold leading-none text-accent">{{ name }}</p>
      <p v-if="!vertical" data-bark class="glimmer-bark text-[.8em] leading-snug text-muted" aria-live="polite">{{ bark }}</p>
    </div>
    <!-- Beside the scene the bark gets the full width under the avatar. -->
    <!-- Beside the scene the column next to the avatar is narrow: what the hint points at gets its own line. -->
    <p v-if="vertical && target" class="col-span-2 font-display font-bold leading-tight text-accent hyphens-auto" :lang="game.lang" aria-live="polite">{{ target }}</p>
    <p v-if="vertical" data-bark class="col-span-2 text-[.85em] leading-snug text-muted" aria-live="polite">{{ bark }}</p>
  </div>
</template>

<script>
/** The mission's hint helper: avatar with charge ring, name, what it points at, and its latest bark (never cut off). */
export default {
  name: 'HintHelper',
  inject: ['game'],
  props: {
    name: { type: String, required: true },
    image: { type: String, required: true },
    bark: { type: String, default: '' },
    /** What the current hint points at ("Pip is looking for: Monocle"); empty without a hint. */
    target: { type: String, default: '' },
    /** Layout beside the scene: the bark wraps under the avatar. */
    vertical: { type: Boolean, default: false },
    charge: { type: Number, default: 1 },
  },
  emits: ['ask'],
  computed: {
    label() { return this.game.ui(this.charge < 1 ? 'game.helperCharging' : 'game.helper', { name: this.name }); },
  },
};
</script>

<style>
/* The whole bark stays readable; only in an extreme case the text scrolls instead of being cut. */
.glimmer-bark { max-height: 5.6em; overflow-y: auto; scrollbar-width: none; }
.glimmer-charge { background: conic-gradient(var(--c-accent) calc(var(--p) * 1%), var(--c-line) 0); }
.glimmer-charge[aria-disabled] { cursor: wait; }
.glimmer-ready { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c-accent) 60%, transparent); animation: glimmer-ready-kf 2.4s ease-out infinite; }
@keyframes glimmer-ready-kf { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c-accent) 55%, transparent); } 70%, 100% { box-shadow: 0 0 0 .7em transparent; } }
</style>
