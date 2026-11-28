<template>
  <section class="absolute inset-0 grid place-items-center overflow-hidden bg-bg">
    <img :src="cover" alt="" class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30" draggable="false" />
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent,var(--c-background)_75%)]"></div>
    <div class="relative grid max-w-[40em] justify-items-center gap-[1em] rounded-theme border border-line bg-surface/85 px-[3em] py-[2.4em] text-center shadow-2xl backdrop-blur">
      <svg class="spark glimmer-pulse h-[2.4em] w-[2.4em] text-glow" aria-hidden="true"><use href="#spark" /></svg>
      <p class="text-[.85em] font-bold uppercase tracking-[.14em] text-muted">{{ game.ui('game.epilogue.title') }}</p>
      <h1 class="font-display text-[2.2em] font-bold leading-tight">{{ title }}</h1>
      <p class="text-muted">{{ game.ui('game.epilogue.text') }}</p>
      <ul class="flex flex-wrap justify-center gap-[.5em]">
        <li v-for="f in finds" :key="f.key" class="flex h-[2.8em] w-[2.8em] items-center justify-center overflow-hidden rounded-theme border border-line bg-bg/60 p-[.3em]">
          <img :src="f.icon" alt="" class="block h-full w-full object-contain" loading="lazy" draggable="false" />
        </li>
      </ul>
      <div class="mt-[.6em] flex flex-wrap justify-center gap-[.8em]">
        <a class="tap btn btn-primary" :href="game.homeUrl"><svg class="spark" aria-hidden="true"><use href="#spark" /></svg>{{ game.ui('game.epilogue.back') }}</a>
        <GameButton @click="$emit('replay')">{{ game.ui('game.epilogue.replay') }}</GameButton>
        <GameButton @click="$emit('map')">{{ game.ui('game.map') }}</GameButton>
      </div>
    </div>
  </section>
</template>

<script>
import GameButton from '../ui/GameButton.vue';

/** End card after the outro cutscene, with everything found and the way back to the collection. */
export default {
  name: 'Epilogue',
  components: { GameButton },
  inject: ['game'],
  emits: ['replay', 'map'],
  computed: {
    title() { const t = this.game.mission.title; return t[this.game.lang] ?? t.en; },
    cover() { return this.game.asset('cover.webp'); },
    finds() {
      return Object.entries(this.game.store.state.save.found).flatMap(([room, ids]) =>
        ids.map((id) => ({ key: `${room}/${id}`, icon: this.game.asset(`rooms/${room}/items/${id}/icon.webp`) })));
    },
  },
};
</script>
