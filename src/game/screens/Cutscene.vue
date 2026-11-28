<template>
  <section class="absolute inset-0 overflow-hidden bg-bg" @click.self="next">
    <img :src="background" alt="" class="glimmer-kenburns pointer-events-none absolute inset-0 h-full w-full object-cover" style="filter: brightness(.5) saturate(.85)" draggable="false" />
    <div class="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent via-bg/80 to-bg px-[4em] pb-[2.4em] pt-[7em]">
      <div class="grid max-w-[72%] gap-[.8em]">
        <Subtitles v-if="current" :speaker="speaker" :cues="cues" :active="active" class="min-h-[6.5em]" />
        <div class="flex items-center gap-[.8em]">
          <GameButton variant="primary" @click="next">{{ game.ui('game.next') }}</GameButton>
          <GameButton v-if="voiced" @click="startLine">{{ game.ui('game.listen') }}</GameButton>
          <button type="button" class="tap px-[.6em] text-muted underline" @click="finish">{{ game.ui('game.skip') }}</button>
        </div>
      </div>
      <ol class="absolute bottom-[2.4em] right-[4em] flex gap-[.4em]" aria-hidden="true">
        <li v-for="(l, i) in lines" :key="l" class="h-[.5em] w-[.5em] rounded-full" :class="i <= idx ? 'bg-accent' : 'bg-line'"></li>
      </ol>
    </div>
  </section>
</template>

<script>
import { wordCues } from '../../engine/subtitles.js';
import { speakLine } from '../speech.js';
import GameButton from '../ui/GameButton.vue';
import Subtitles from '../ui/Subtitles.vue';

/**
 * Narration over a background image. Voiced lines highlight word by word; unvoiced lines show in full.
 * Each line moves on by itself after its spoken length or reading time; Next and Skip are always there.
 */
export default {
  name: 'Cutscene',
  components: { GameButton, Subtitles },
  inject: ['game'],
  props: { cutscene: { type: Object, required: true } },
  emits: ['done'],
  data() { return { idx: 0, cues: [], active: Infinity, voiced: false }; },
  computed: {
    lines() { return this.cutscene.lines.filter((id) => this.game.line(id)); },
    current() { return this.game.line(this.lines[this.idx]); },
    speaker() { return this.current ? this.game.speakerName(this.current.speaker) : ''; },
    background() { return this.game.asset(this.cutscene.background); },
  },
  mounted() {
    this.onKey = (e) => { if (e.key === 'Escape') this.finish(); };
    window.addEventListener('keydown', this.onKey);
    // Story time: the background music pauses until the scene is over.
    this.game.audio?.hold('cutscene');
    if (!this.lines.length) this.finish();
    else this.startLine();
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKey);
    this.stopLine();
    this.game.audio?.hold('cutscene', false);
  },
  methods: {
    stopLine() {
      clearTimeout(this.timer);
      this.speech?.stop();
      this.speech = null;
      this.token = (this.token ?? 0) + 1;
    },
    async startLine() {
      this.stopLine();
      const token = this.token;
      const id = this.lines[this.idx];
      const line = this.current;
      this.cues = wordCues(line.text, []);
      this.active = Infinity;
      this.voiced = false;
      const speech = await speakLine({
        base: this.game.base, lang: this.game.lang, lineId: id, text: line.text, audio: this.game.audio,
        hasVoice: Boolean(this.game.mission?.voices?.includes(this.game.lang)),
        onTick: (i) => { if (token === this.token) this.active = i; },
      });
      if (token !== this.token) { speech.stop(); return; }
      this.speech = speech;
      this.cues = speech.cues;
      this.voiced = speech.voiced;
      this.timer = setTimeout(() => this.next(), speech.durationMs);
    },
    next() {
      if (this.idx + 1 >= this.lines.length) { this.finish(); return; }
      this.idx++;
      this.startLine();
    },
    finish() {
      if (this.finished) return;
      this.finished = true;
      this.stopLine();
      this.$emit('done');
    },
  },
};
</script>

<style>
@keyframes glimmer-kenburns-kf { from { transform: scale(1.04); } to { transform: scale(1.12) translate(-1%, -1%); } }
.glimmer-kenburns { animation: glimmer-kenburns-kf 30s ease-out forwards; }
</style>
