<template>
  <ul class="grid min-w-0 content-center gap-x-[.45em] gap-y-[.35em]" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }" :aria-label="game.ui('game.items')">
    <li v-for="it in items" :key="it.id" class="min-w-0">
      <button type="button" :ref="(el) => setRef(it.id, el)"
        class="tap flex h-[2.6em] w-full min-w-0 items-center gap-[.35em] rounded-theme border px-[.45em] text-left text-[.82em] leading-[1.1] transition-colors"
        :class="it.found ? 'border-line/60 bg-surface/50 text-muted' : selected === it.id ? 'border-accent bg-raised' : 'border-line bg-surface hover:border-accent/60'"
        :aria-pressed="!it.found ? String(selected === it.id) : null" :disabled="it.found"
        :aria-label="game.ui(it.found ? 'game.itemFound' : 'game.itemSelect', { name: it.name })" :title="it.name"
        @click="$emit('select', selected === it.id ? null : it.id)">
        <img v-if="it.found" :src="it.icon" alt="" class="h-[1.7em] w-[1.7em] shrink-0 object-contain" draggable="false" />
        <svg v-else-if="it.key" class="spark h-[.8em] w-[.8em] shrink-0 text-glow" aria-hidden="true"><use href="#spark" /></svg>
        <span class="line-clamp-2 min-w-0 break-words hyphens-auto" :lang="game.lang" :class="{ 'line-through': it.found }">{{ it.name }}</span>
      </button>
    </li>
  </ul>
</template>

<script>
/** The names to find (two rows). Selecting one tells the helper which item to point at. */
export default {
  name: 'ItemList',
  inject: ['game'],
  props: {
    items: { type: Array, required: true },
    selected: { type: String, default: null },
  },
  emits: ['select'],
  computed: { columns() { return Math.max(5, Math.ceil(this.items.length / 2)); } },
  created() { this.refs = {}; },
  methods: {
    setRef(id, el) { if (el) this.refs[id] = el; else delete this.refs[id]; },
    /** Screen rectangle of an item's slot (target of the fly animation). */
    slotRect(id) { return this.refs[id]?.getBoundingClientRect() ?? null; },
  },
};
</script>
