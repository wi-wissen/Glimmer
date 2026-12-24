<template>
  <main class="title-backdrop relative grid min-h-dvh place-items-center px-6 py-10">
    <div class="title-picture absolute inset-0" aria-hidden="true">
      <SoftPicture class="h-full w-full object-cover" :src="picture" @ready="$emit('ready')" />
    </div>
    <div class="relative grid w-full max-w-xl gap-6 rounded-theme border border-line bg-surface p-8 text-ink shadow-xl">
      <header class="grid gap-3">
        <h1 class="font-display text-4xl font-semibold leading-tight text-balance">{{ missionTitle }}</h1>
        <p class="text-lg">{{ goal }}</p>
        <p v-if="retold" class="text-sm text-muted">{{ ui('adventure.retold') }}</p>
        <p v-if="problem" role="alert">{{ problem }}</p>
      </header>
      <div class="flex flex-wrap items-center gap-4">
        <button v-if="resumable" type="button" class="btn btn-primary min-h-11" @click="$emit('resume')">{{ ui('game.continue') }}</button>
        <button type="button" class="btn min-h-11" :class="resumable ? 'btn-ghost' : 'btn-primary'" @click="$emit('start')">
          {{ ui(resumable ? 'game.restartMission' : 'game.start') }}</button>
        <button type="button" class="btn btn-ghost min-h-11" @click="$emit('saves')">{{ ui('saves.title') }}</button>
        <a class="btn btn-ghost min-h-11" :href="home">{{ ui('game.back') }}</a>
      </div>
    </div>
  </main>
</template>

<script>
import { localizedPath, t } from '../../src/i18n/index.js';
import SoftPicture from './SoftPicture.vue';
import picture from './corridor/lower.webp?url';

/** Where the published adventure starts, and where "Exit" leads. */
export default {
  name: 'TitleScreen',
  components: { SoftPicture },
  props: {
    lang: { type: String, required: true },
    missionTitle: { type: String, required: true },
    goal: { type: String, required: true },
    resumable: Boolean,
    retold: Boolean,
    problem: { type: String, default: '' },
  },
  /** `ready`: the picture behind the menu is there, so the first place can load. */
  emits: ['resume', 'start', 'saves', 'ready'],
  data: () => ({ picture }),
  computed: {
    home() { return localizedPath(this.lang, '/'); },
  },
  methods: {
    ui(key) { return t(this.lang, key); },
  },
};
</script>

<style scoped>
/* The same dimming as on the backdrop, so only the picture gets sharper. */
.title-picture::after { content: ''; position: absolute; inset: 0; background: linear-gradient(#071a2466, #071a24b3); }
</style>
