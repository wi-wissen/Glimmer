<template>
  <div class="grid content-center gap-[.3em]">
    <p class="text-[.8em] font-bold uppercase tracking-wider text-muted">{{ game.ui('game.inventory') }}</p>
    <!-- Beside the scene the slots wrap into rows; below it they sit in one row. -->
    <ul class="gap-[.4em]" :class="column ? 'grid grid-cols-[repeat(auto-fill,minmax(4.3em,1fr))] justify-items-center' : 'flex'">
      <li v-for="e in entries" :key="e.id" class="grid justify-items-center gap-[.15em]" :class="column ? 'w-full' : 'w-[4.8em]'">
        <button type="button" class="tap flex h-[3.3em] w-[3.3em] items-center justify-center overflow-hidden rounded-theme border-2 bg-surface p-[.35em] transition-colors"
          :class="selected === e.id ? 'border-accent bg-raised glimmer-selected' : 'border-line hover:border-accent/60'"
          :aria-pressed="String(selected === e.id)" :aria-label="game.ui('game.inventoryUse', { name: e.name })" :title="e.name"
          @click="$emit('select', selected === e.id ? null : e.id)">
          <img :src="e.icon" alt="" class="block h-full w-full object-contain" draggable="false" />
        </button>
        <span class="line-clamp-2 w-full text-center text-[.8em] leading-tight text-muted hyphens-auto" :lang="game.lang">{{ e.name }}</span>
      </li>
    </ul>
  </div>
</template>

<script>
/** Items carried over from earlier rooms. Select one, then click the spot in the scene where it belongs. */
export default {
  name: 'Inventory',
  inject: ['game'],
  props: { entries: { type: Array, required: true }, selected: { type: String, default: null }, column: { type: Boolean, default: false } },
  emits: ['select'],
};
</script>

<style>
.glimmer-selected { box-shadow: 0 0 .8em color-mix(in srgb, var(--c-accent) 60%, transparent); }
</style>
