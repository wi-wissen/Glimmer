<template>
  <div class="grid content-center gap-[.3em]">
    <p class="text-[.75em] font-bold uppercase tracking-wider text-muted">{{ game.ui('game.inventory') }}</p>
    <ul class="flex gap-[.4em]">
      <li v-for="e in entries" :key="e.id">
        <button type="button" class="tap flex h-[3.3em] w-[3.3em] items-center justify-center overflow-hidden rounded-theme border-2 bg-surface p-[.35em] transition-colors"
          :class="selected === e.id ? 'border-accent bg-raised glimmer-selected' : 'border-line hover:border-accent/60'"
          :aria-pressed="String(selected === e.id)" :aria-label="game.ui('game.inventoryUse', { name: e.name })" :title="e.name"
          @click="$emit('select', selected === e.id ? null : e.id)">
          <img :src="e.icon" alt="" class="block h-full w-full object-contain" draggable="false" />
        </button>
      </li>
    </ul>
  </div>
</template>

<script>
/** Items carried over from earlier rooms. Select one, then click the spot in the scene where it belongs. */
export default {
  name: 'Inventory',
  inject: ['game'],
  props: { entries: { type: Array, required: true }, selected: { type: String, default: null } },
  emits: ['select'],
};
</script>

<style>
.glimmer-selected { box-shadow: 0 0 .8em color-mix(in srgb, var(--c-accent) 60%, transparent); }
</style>
