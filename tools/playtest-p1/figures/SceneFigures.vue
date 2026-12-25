<template>
  <!-- The small voice tints the whole picture. The crystal stays above the tint. -->
  <div class="voice-tint" :class="{ on: whisper }" aria-hidden="true"></div>
  <component :is="drawings[id] ?? 'SceneFigure'" v-for="id in figures" :id="id" :key="id" v-bind="id === 'crystal' ? { picture, whisper, mood: moodOf(id) } : { mood: moodOf(id), toward: playtest.heard?.side }"
    class="placed" :class="{ speaking: speaking === id, talking: speaking === id && playtest.heard.talking, quiet: playtest.heard?.quiet, listening: playtest.heard && speaking !== id, whisper, 'is-open': id === 'schwelle' && playtest.doorOpen }"
    :style="style(id)" />
</template>

<script>
import CrystalLight from './CrystalLight.vue';
import FlickFigure from './FlickFigure.vue';
import SceneFigure from './SceneFigure.vue';
import { actorOf } from './moods.js';
import { places, styleOf } from './stage.js';

/** The figures that belong to the scene on screen. Place it inside the picture, so the camera moves them along. */
export default {
  name: 'SceneFigures',
  components: { CrystalLight, FlickFigure, SceneFigure },
  inject: ['playtest'],
  props: {
    /** Address of the room picture, which the crystal lights up. */
    picture: String,
  },
  data: () => ({ drawings: { crystal: 'CrystalLight', flick: 'FlickFigure' } }),
  computed: {
    speaking() { return this.playtest.speakingFigure; },
    whisper() { return this.playtest.quietVoice; },
    /** The crystal is part of the painted room and only wakes when the ship speaks. Schwelle appears in her own example. */
    figures() {
      const { residents, heard, encounter } = this.playtest;
      return [...new Set(Object.values(residents))]
        .filter(id => (id === 'crystal' ? heard : id !== 'schwelle' || encounter === 'door'));
    },
  },
  methods: {
    /** Without a mood of its own a figure listens, or speaks calmly. */
    moodOf(id) {
      const { residents, heard } = this.playtest;
      const actor = actorOf(Object.keys(residents).find(speaker => residents[speaker] === id));
      return heard?.moods?.[actor] ?? (heard && this.speaking !== id ? 'listen' : 'neutral');
    },
    style(id) { return styleOf(places[id].box); },
  },
};
</script>

<style scoped>
.placed { position: absolute; }
/* Figures added to a finished room throw a soft shadow on what is behind them. */
.placed:is([data-figure=register], [data-figure=ranke], [data-figure=flick]) { filter: drop-shadow(.7rem .7rem .5rem #1a0c0499); }
.voice-tint {
  position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; opacity: 0;
  background: radial-gradient(circle at 50% 40%, #8d74e8, #4a2f9e 45%, #24124f);
}
.voice-tint.on { opacity: .82; }
@media (prefers-reduced-motion: no-preference) { .voice-tint { transition: opacity .8s; } }
</style>
