<template>
  <section v-if="entry" class="grid items-center gap-5 overflow-hidden rounded-theme border border-accent/60 bg-surface shadow-[0_0_2rem_color-mix(in_srgb,var(--c-glow)_18%,transparent)] sm:grid-cols-[minmax(0,16rem)_1fr]"
    aria-live="polite">
    <img :src="`/missions/${entry.id}/cover.webp`" alt="" class="h-full max-h-48 w-full object-cover sm:max-h-none" />
    <div class="grid gap-3 p-5 sm:pl-0">
      <p class="text-xs font-bold uppercase tracking-[.14em] text-accent">{{ ui('home.welcomeBack') }}</p>
      <h2 class="font-display text-2xl leading-tight">{{ entry.title }}</h2>
      <div class="flex gap-1.5" aria-hidden="true">
        <svg v-for="i in entry.rooms" :key="i" class="spark h-5 w-5" :class="i <= entry.done + 1 ? 'text-accent' : 'text-line'"><use href="#spark" /></svg>
      </div>
      <p class="text-sm text-muted">
        {{ ui('mission.room', { n: Math.min(entry.done + 1, entry.rooms), total: entry.rooms }) }}
        · {{ ui('home.foundOf', { n: entry.found, total: entry.items }) }}
      </p>
      <a class="btn btn-primary justify-self-start text-lg" :href="entry.href">
        <svg class="spark"><use href="#spark" /></svg>{{ ui('mission.continue') }}
      </a>
    </div>
  </section>
</template>

<script>
import { loadSave } from '../engine/save.js';
import { t } from '../i18n/index.js';

/**
 * "Continue" card on the home page: the first started, unfinished mission from the save games in this
 * browser, with its progress. Renders nothing for first-time visitors. The continued mission is hidden in
 * the collection below ([data-mission-card]), so no mission shows twice; an emptied section
 * ([data-mission-section]) is hidden as well.
 */
export default {
  name: 'ContinuePlaying',
  props: {
    /** [{ id, title, rooms, items, href }] in collection order. */
    missions: { type: Array, required: true },
    lang: { type: String, required: true },
  },
  data() {
    let entry = null;
    for (const m of this.missions) {
      let save;
      try { save = loadSave(window.localStorage, m.id); } catch { continue; }
      const found = Object.values(save.found).reduce((n, ids) => n + ids.length, 0);
      const started = save.room > 0 || found > 0 || save.seenScenes.length > 0;
      if (started && save.room < m.rooms) { entry = { ...m, done: save.room, found }; break; }
    }
    return { entry };
  },
  mounted() {
    if (!this.entry) return;
    document.querySelectorAll(`[data-mission-card="${this.entry.id}"]`).forEach((el) => { el.hidden = true; });
    document.querySelectorAll('[data-mission-section]').forEach((sec) => {
      if (!sec.querySelector('[data-mission-card]:not([hidden])')) sec.hidden = true;
    });
  },
  methods: { ui(key, vars) { return t(this.lang, key, vars); } },
};
</script>
