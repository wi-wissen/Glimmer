<template>
  <div class="grid gap-3">
    <p class="text-sm text-muted">{{ finds.length ? countText.replace('{n}', finds.length) : emptyText }}</p>
    <ul v-if="finds.length" class="flex flex-wrap gap-2">
      <li v-for="f in shown" :key="f.key" class="flex h-16 w-16 items-center justify-center overflow-hidden rounded-theme border border-line bg-surface p-2">
        <img :src="f.icon" alt="" class="block h-full w-full object-contain" loading="lazy" />
      </li>
      <li v-if="finds.length > shown.length" class="grid h-16 min-w-16 place-items-center rounded-theme border border-dashed border-line px-3 text-sm font-bold text-muted">
        +{{ finds.length - shown.length }}
      </li>
    </ul>
  </div>
</template>

<script>
import { loadSave } from '../engine/save.js';

/** Shown on the shelf: the latest finds only; the text counts all of them. */
const RECENT = 8;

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
      // Rooms in mission order, items in the order they were found: the end of the list is the latest.
      for (const room of m.rooms) {
        for (const id of save.found[room] ?? []) finds.push({ key: `${m.id}/${room}/${id}`, icon: `/missions/${m.id}/rooms/${room}/items/${id}/icon.webp` });
      }
    }
    return { finds };
  },
  computed: {
    shown() { return this.finds.slice(-RECENT).reverse(); },
  },
};
</script>
