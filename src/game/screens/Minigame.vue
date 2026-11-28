<template>
  <section class="absolute inset-0 grid grid-rows-[auto_1fr_auto] overflow-hidden bg-bg">
    <img v-if="background" :src="background" alt="" class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-[3px]" />
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--c-accent)_12%,transparent),transparent_70%)]"></div>
    <header class="relative grid justify-items-center gap-[.3em] px-[3em] pt-[1.6em] text-center">
      <h2 class="font-display text-[2em] font-bold">{{ game.ui(`game.${minigame.type}.title`) }}</h2>
      <p class="max-w-[40em] text-muted">{{ game.ui(`game.${minigame.type}.help`) }}</p>
    </header>
    <div class="relative grid min-h-0 place-items-center px-[3em] py-[1em]">
      <component :is="component" :config="minigame.config ?? {}" :solved="solved" @solved="onSolved" />
    </div>
    <footer class="relative flex min-h-[5em] items-center justify-center gap-[1em] pb-[1.6em]">
      <template v-if="solved">
        <p class="font-display text-[1.4em] text-accent" role="status">{{ game.ui('game.minigame.solved') }}</p>
        <GameButton ref="cont" variant="primary" @click="$emit('done')">{{ game.ui('game.minigame.continue') }}</GameButton>
      </template>
      <Transition name="glimmer-fade">
        <GameButton v-if="!solved && canSkip" @click="$emit('done')">{{ game.ui('game.minigame.skip') }}</GameButton>
      </Transition>
    </footer>
  </section>
</template>

<script>
import GameButton from '../ui/GameButton.vue';
import ConduitsGame from '../minigames/conduits/ConduitsGame.vue';
import TuningGame from '../minigames/tuning/TuningGame.vue';

const TYPES = { conduits: ConduitsGame, tuning: TuningGame };
const SKIP_AFTER_MS = 20000;

/** Hosts one mini-game type from room.json; always skippable after a while. Unknown types are skipped. */
export default {
  name: 'Minigame',
  components: { GameButton },
  inject: ['game'],
  props: { minigame: { type: Object, required: true }, background: { type: String, default: '' } },
  emits: ['done'],
  data() { return { solved: false, canSkip: false }; },
  computed: { component() { return TYPES[this.minigame.type] ?? null; } },
  mounted() {
    if (!this.component) { this.$emit('done'); return; }
    this.skipTimer = setTimeout(() => { this.canSkip = true; }, SKIP_AFTER_MS);
  },
  beforeUnmount() { clearTimeout(this.skipTimer); },
  methods: {
    onSolved() {
      if (this.solved) return;
      this.solved = true;
      this.game.audio?.sfx('solved');
      this.$nextTick(() => this.$refs.cont?.$el?.focus());
    },
  },
};
</script>
