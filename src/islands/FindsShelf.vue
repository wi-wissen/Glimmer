<template>
  <div class="grid gap-2">
    <p class="text-sm text-muted">{{ finds.length ? countText.replace('{n}', finds.length) : emptyText }}</p>
    <ul class="grid gap-2" style="grid-template-columns: repeat(auto-fill, minmax(4.5rem, 1fr))">
      <li v-for="f in shown" :key="f.key" class="grid aspect-square place-items-center rounded-theme border border-line bg-surface">
        <img :src="f.icon" alt="" class="h-3/4 w-3/4 object-contain" loading="lazy" />
      </li>
      <li v-for="n in empty" :key="'e' + n" class="grid aspect-square place-items-center rounded-theme border border-dashed border-line">
        <svg class="spark h-3.5 w-3.5 text-line"><use href="#spark" /></svg>
      </li>
    </ul>
  </div>
</template>

<script>
import { loadSave } from '../engine/save.js';

const SLOTS = 12;

/** Items found across all missions, read from the save games in this browser. */
export default {
  name: 'FindsShelf',
  props: {
    missions: { type: Array, required: true },
    emptyText: { type: String, required: true },
    countText: { type: String, required: true },
  },
  data() {
    const finds = [];
    for (const m of this.missions) {
      let save;
      try { save = loadSave(window.localStorage, m.id); } catch { continue; }
      for (const [room, ids] of Object.entries(save.found)) {
        for (const id of ids) finds.push({ key: `${m.id}/${room}/${id}`, icon: `/missions/${m.id}/rooms/${room}/items/${id}/icon.webp` });
      }
    }
    return { finds };
  },
  computed: {
    shown() { return this.finds.slice(-SLOTS); },
    empty() { return Math.max(0, SLOTS - this.shown.length); },
  },
};
</script>
