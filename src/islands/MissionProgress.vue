<template>
  <div v-if="started" class="grid gap-1" aria-live="polite">
    <div class="flex gap-1.5" aria-hidden="true">
      <svg v-for="i in rooms" :key="i" class="spark h-5 w-5" :class="i <= done + 1 ? 'text-accent' : 'text-line'"><use href="#spark" /></svg>
    </div>
    <p class="text-sm text-muted">{{ label }}</p>
  </div>
</template>

<script>
import { loadSave } from '../engine/save.js';
import { t } from '../i18n/index.js';

/** Progress of one mission from the save game in this browser; renders nothing before the first visit. */
export default {
  name: 'MissionProgress',
  props: { missionId: { type: String, required: true }, rooms: { type: Number, required: true }, lang: { type: String, required: true } },
  data() {
    let save = null;
    try { save = loadSave(window.localStorage, this.missionId); } catch { /* storage unavailable */ }
    return { save };
  },
  computed: {
    started() { return Boolean(this.save && (this.save.room > 0 || Object.keys(this.save.found).length)); },
    done() { return this.save?.room ?? 0; },
    label() { return t(this.lang, 'mission.room', { n: Math.min(this.done + 1, this.rooms), total: this.rooms }); },
  },
};
</script>
