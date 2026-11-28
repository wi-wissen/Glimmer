<template>
  <ul class="grid min-w-0 gap-x-[.45em] gap-y-[.35em]" :class="column ? 'content-start' : 'content-center'" :style="{ gridTemplateColumns: column ? 'repeat(auto-fill, minmax(9.5em, 1fr))' : `repeat(${columns}, minmax(0, 1fr))` }" :aria-label="game.ui('game.items')">
    <li v-for="it in items" :key="it.id" class="min-w-0">
      <button type="button" :ref="(el) => setRef(it.id, el)"
        class="tap flex min-h-[2.6em] w-full min-w-0 items-center gap-[.35em] rounded-theme border px-[.45em] text-left text-[.82em] leading-[1.1] transition-colors"
        :class="it.found ? 'border-accent/40 bg-surface/60 text-ink/80' : hinted === it.id ? 'glimmer-hinted border-accent bg-raised' : selected === it.id ? 'border-accent bg-raised' : 'border-line bg-surface hover:border-accent/60'"
        :aria-pressed="!it.found ? String(selected === it.id) : null" :disabled="it.found"
        :aria-label="game.ui(it.found ? 'game.itemFound' : 'game.itemSelect', { name: it.name })" :title="it.name"
        @click="$emit('select', selected === it.id ? null : it.id)">
        <img v-if="it.found" :src="it.icon" alt="" class="h-[1.7em] w-[1.7em] shrink-0 object-contain" draggable="false" />
        <svg v-else-if="it.key" class="spark h-[.8em] w-[.8em] shrink-0 text-glow" aria-hidden="true"><use href="#spark" /></svg>
        <span class="line-clamp-3 min-w-0 break-words hyphens-auto" :lang="game.lang" :class="{ 'line-through decoration-accent/70 decoration-2': it.found }">{{ it.name }}</span>
      </button>
    </li>
  </ul>
</template>

<script>
/**
 * The names to find: two rows under the scene; beside it as many columns as the bar width allows. Selecting one tells the helper which
 * item to point at; the item the helper currently points at glows.
 */
export default {
  name: 'ItemList',
  inject: ['game'],
  props: {
    items: { type: Array, required: true },
    selected: { type: String, default: null },
    hinted: { type: String, default: null },
    column: { type: Boolean, default: false },
  },
  emits: ['select'],
  computed: { columns() { return this.column ? 2 : Math.max(5, Math.ceil(this.items.length / 2)); } },
  created() { this.refs = {}; },
  methods: {
    setRef(id, el) { if (el) this.refs[id] = el; else delete this.refs[id]; },
    /** Screen rectangle of an item's slot (target of the fly animation). */
    slotRect(id) { return this.refs[id]?.getBoundingClientRect() ?? null; },
  },
};
</script>

<style>
.glimmer-hinted { box-shadow: 0 0 .9em color-mix(in srgb, var(--c-accent) 55%, transparent); animation: glimmer-hinted-kf 1.4s ease-in-out infinite; }
@keyframes glimmer-hinted-kf { 50% { box-shadow: 0 0 .3em color-mix(in srgb, var(--c-accent) 30%, transparent); } }
</style>
