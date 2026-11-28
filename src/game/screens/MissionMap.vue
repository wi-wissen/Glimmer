<template>
  <section class="absolute inset-0 grid grid-rows-[auto_auto_1fr] overflow-hidden">
    <img :src="cover" alt="" class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-sm" draggable="false" @error="hide" />
    <div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-bg/60 via-bg/80 to-bg"></div>

    <header class="relative flex items-start justify-between gap-[1em] px-[3em] pt-[2em]">
      <a :href="game.homeUrl" class="tap btn btn-ghost !px-[1em] !py-[.4em]">← {{ game.ui('game.back') }}</a>
      <div class="flex gap-[.6em]">
        <GameButton v-if="game.fullscreenAvailable" variant="icon" :label="game.ui(game.fullscreen ? 'game.fullscreenExit' : 'game.fullscreen')" @click="game.toggleFullscreen()">
          <component :is="game.fullscreen ? 'Minimize' : 'Maximize'" class="h-[1.3em] w-[1.3em]" aria-hidden="true" />
        </GameButton>
        <GameButton variant="icon" :label="game.ui('game.settings')" @click="$emit('settings')">
          <Settings class="h-[1.3em] w-[1.3em]" aria-hidden="true" />
        </GameButton>
      </div>
    </header>

    <div class="relative grid max-w-[60em] gap-[.7em] px-[3em] pt-[1.4em]">
      <p class="text-[.85em] font-bold uppercase tracking-[.14em] text-muted">{{ genre }}</p>
      <h1 class="font-display text-[2.6em] font-bold leading-[1.05]">{{ title }}</h1>
      <p class="max-w-[46em] text-[1.05em] text-muted">{{ tagline }}</p>
      <div class="mt-[.5em] flex flex-wrap items-center gap-[.8em]">
        <GameButton variant="primary" class="text-[1.1em]" @click="$emit('start')">{{ game.ui(started ? 'game.continue' : 'game.start') }}</GameButton>
        <template v-if="started">
          <GameButton v-if="!confirmRestart" @click="confirmRestart = true"><RotateCcw class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ game.ui('game.restartMission') }}</GameButton>
          <template v-else>
            <span class="text-[.9em] text-muted">{{ game.ui('game.restartMissionConfirm') }}</span>
            <GameButton @click="confirmRestart = false; $emit('restart')">{{ game.ui('game.restartMissionYes') }}</GameButton>
            <GameButton @click="confirmRestart = false">{{ game.ui('game.cancel') }}</GameButton>
          </template>
        </template>
      </div>
    </div>

    <div class="relative grid content-end gap-[1em] px-[3em] pb-[2.2em]">
      <h2 class="font-display text-[1.2em] font-bold">{{ game.ui('game.map') }}</h2>
      <ol class="grid gap-[1em]" :style="{ gridTemplateColumns: `repeat(${Math.max(3, rooms.length)}, minmax(0, 1fr))` }">
        <li v-for="(r, i) in rooms" :key="r.id" class="relative grid overflow-hidden rounded-theme border bg-surface transition"
          :class="[r.state === 'current' ? 'border-accent shadow-[0_0_1.2em_color-mix(in_srgb,var(--c-accent)_30%,transparent)]' : 'border-line',
                   r.state !== 'locked' ? 'cursor-pointer hover:-translate-y-[2px] hover:border-accent' : '']">
          <div class="relative aspect-video">
            <div class="absolute inset-0 bg-raised"></div>
            <img :src="r.thumb" alt="" class="relative h-full w-full object-cover" :class="{ 'opacity-30 grayscale': r.state === 'locked' }" draggable="false" @error="hide" />
            <svg v-if="r.state === 'done'" class="spark absolute right-[.5em] top-[.5em] h-[1.4em] w-[1.4em] text-glow drop-shadow" aria-hidden="true"><use href="#spark" /></svg>
          </div>
          <div class="grid gap-[.25em] p-[.8em]">
            <p class="text-[.8em] tabular-nums text-muted">{{ game.ui('game.roomOf', { n: i + 1, total: rooms.length }) }}</p>
            <h3 class="font-display text-[1.05em] font-bold leading-tight">{{ r.name }}</h3>
            <p class="text-[.85em]" :class="r.state === 'current' ? 'text-accent' : 'text-muted'">{{ game.ui('game.room.' + r.state) }}</p>
            <!-- Whole card is the button: done rooms can be played again, the current one continues. -->
            <button v-if="r.state !== 'locked'" type="button" class="tap absolute inset-0 rounded-theme" :aria-label="`${r.name}: ${game.ui(r.state === 'done' ? 'game.room.replay' : started ? 'game.continue' : 'game.start')}`"
              @click="r.state === 'done' ? $emit('replay', i) : $emit('start')"></button>
            <span v-if="r.state === 'done'" class="inline-flex items-center gap-[.3em] text-[.85em] font-bold text-accent"><RotateCcw class="h-[1em] w-[1em]" aria-hidden="true" />{{ game.ui('game.room.replay') }}</span>
            <GameButton v-if="r.state === 'current' && r.found > 0" class="relative z-10 justify-self-start !py-[.3em] text-[.85em]" @click.stop="$emit('replay', i)"><RotateCcw class="h-[1em] w-[1em]" aria-hidden="true" />{{ game.ui('game.room.restart') }}</GameButton>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>

<script>
import { isRoomFinished, isRoomUnlocked, foundCount } from '../../engine/progress.js';
import { Settings, Maximize, Minimize, RotateCcw } from 'lucide-vue-next';
import GameButton from '../ui/GameButton.vue';

/** Mission start screen: title, rooms in order (locked until the previous one is done), start/continue. */
export default {
  name: 'MissionMap',
  components: { GameButton, Settings, Maximize, Minimize, RotateCcw },
  inject: ['game'],
  emits: ['start', 'settings', 'replay', 'restart'],
  data() { return { confirmRestart: false }; },
  methods: {
    /** Missing images (content still in the works) disappear instead of showing a broken icon. */
    hide(e) { e.target.style.visibility = 'hidden'; },
  },
  computed: {
    m() { return this.game.mission; },
    title() { return this.m.title[this.game.lang] ?? this.m.title.en; },
    tagline() { return this.m.tagline[this.game.lang] ?? this.m.tagline.en; },
    genre() { return this.m.genre[this.game.lang] ?? this.m.genre.en; },
    cover() { return this.game.asset('cover.webp'); },
    save() { return this.game.store.state.save; },
    started() { return this.save.seenScenes.length > 0 || foundCount(this.save) > 0; },
    rooms() {
      return this.m.rooms.map((id, i) => ({
        id,
        name: this.game.roomName(id),
        thumb: this.game.asset(`rooms/${id}/thumb.webp`),
        state: isRoomFinished(this.save, i) ? 'done' : isRoomUnlocked(this.save, i) ? 'current' : 'locked',
        found: (this.save.found[id] ?? []).length,
      }));
    },
  },
};
</script>
