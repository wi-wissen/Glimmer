<template>
  <ul ref="ul" class="grid min-w-0 gap-x-[.45em] gap-y-[.35em]" :class="column ? 'content-start' : 'content-center'" :style="gridStyle" :aria-label="game.ui('game.items')">
    <li v-for="it in items" :key="it.id" class="min-w-0">
      <button type="button" :ref="(el) => setRef(it.id, el)"
        class="tap flex w-full min-w-0 items-center gap-[.35em] rounded-theme border px-[.45em] text-left text-[.82em] leading-[1.1] transition-colors"
        :class="[lines > 2 ? 'min-h-[2.6em]' : 'min-h-[2.3em]', it.found ? 'border-accent/40 bg-surface/60 text-ink/80' : hinted === it.id ? 'glimmer-hinted border-accent bg-raised' : selected === it.id ? 'border-accent bg-raised' : 'border-line bg-surface hover:border-accent/60']"
        :aria-pressed="!it.found ? String(selected === it.id) : null" :disabled="it.found"
        :aria-label="game.ui(it.found ? 'game.itemFound' : 'game.itemSelect', { name: it.name })" :title="it.name"
        @click="$emit('select', selected === it.id ? null : it.id)">
        <img v-if="it.found" :src="it.icon" alt="" class="h-[1.7em] w-[1.7em] shrink-0 object-contain" draggable="false" />
        <svg v-else-if="it.key" class="spark h-[.8em] w-[.8em] shrink-0 text-glow" aria-hidden="true"><use href="#spark" /></svg>
        <span class="min-w-0 hyphens-auto" :class="[lines > 2 ? 'line-clamp-3' : 'line-clamp-2', { 'line-through decoration-accent/70 decoration-2': it.found }]" :lang="game.lang">{{ it.name }}</span>
      </button>
    </li>
  </ul>
</template>

<script>
/** Below the scene: narrowest wished column and lowest row (in em of the list), gap between rows, line height of a name. */
const MIN_COLUMN_EM = 7.5;
const MIN_ROW_EM = 2.1;
const ROW_GAP_EM = 0.35;
const LINE_EM = 0.82 * 1.1;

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
  data() { return { widthEm: 0, heightEm: 0 }; },
  computed: {
    /** Below the scene: the fewest rows (at least two) that leave the columns wide enough, as many as the bar height allows. */
    rows() {
      if (this.column || !this.widthEm) return 2;
      const fits = (r) => r * MIN_ROW_EM + (r - 1) * ROW_GAP_EM <= this.heightEm;
      let rows = 2;
      while (fits(rows + 1) && this.widthEm / Math.ceil(this.items.length / rows) < MIN_COLUMN_EM) rows += 1;
      return rows;
    },
    /** Lines a name may take: three when the row is high enough, else two. */
    lines() {
      if (this.column || !this.heightEm) return 3;
      const rowEm = (this.heightEm - (this.rows - 1) * ROW_GAP_EM) / this.rows;
      return rowEm >= 3 * LINE_EM + 0.25 ? 3 : 2;
    },
    gridStyle() {
      if (this.column) return { gridTemplateColumns: 'repeat(auto-fill, minmax(9.5em, 1fr))' };
      return { gridTemplateColumns: `repeat(${Math.ceil(this.items.length / this.rows)}, minmax(0, 1fr))` };
    },
  },
  created() { this.refs = {}; },
  mounted() {
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(this.$refs.ul);
    this.measure();
  },
  beforeUnmount() { this.observer?.disconnect(); },
  methods: {
    measure() {
      const ul = this.$refs.ul;
      if (!ul) return;
      const em = parseFloat(getComputedStyle(ul).fontSize);
      this.widthEm = ul.clientWidth / em;
      this.heightEm = ul.clientHeight / em;
    },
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
