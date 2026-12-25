<template>
  <div class="speech-card" :class="{ 'is-inline': inline }" :data-speaker="speaker" :style="{ '--speaker': look.color }">
    <span ref="symbol" class="speaker-symbol" aria-hidden="true">
      <slot name="symbol">
        <img v-if="look.symbol === 'helper'" :src="game.helper.image" alt="" draggable="false" />
        <component v-else :is="icon" />
      </slot>
    </span>
    <div class="speech-bubble">
      <p class="glimmer-speaker font-display">{{ game.speakerName(speaker) }}</p>
      <p class="glimmer-subs" :class="{ quiet: look.quiet }" aria-live="polite">
        <template v-for="(cue, i) in words" :key="i"><span :class="{ on: i <= active }">{{ cue.text }}</span>{{ i < words.length - 1 ? ' ' : '' }}</template>
      </p>
    </div>
  </div>
</template>

<script>
import { AudioWaveform, BookOpen, DoorClosed, Leaf, MessageCircle, Radio, Wrench } from 'lucide-vue-next';
import { wordCues } from '../../engine/subtitles.js';

/** Symbols a cast entry can name (see `SpeakerSymbol` in src/content/schemas.js); `helper` is the mission's helper picture. */
const ICONS = { signal: Radio, whisper: AudioWaveform, door: DoorClosed, book: BookOpen, leaf: Leaf, tool: Wrench };

/**
 * The one look for everyone who speaks: round symbol, name and words.
 * Colour and symbol come from the mission's cast. Words up to `active` are lit (Infinity lights all).
 */
export default {
  name: 'SpeechCard',
  inject: ['game'],
  props: {
    /** Cast id of the speaker. */
    speaker: { type: String, required: true },
    cues: { type: Array, default: null },
    /** Plain text for a line that is only read, instead of `cues`. */
    text: { type: String, default: '' },
    active: { type: Number, default: Infinity },
    /** Inside a panel: full width and a little smaller. */
    inline: { type: Boolean, default: false },
  },
  computed: {
    look() { return this.game.speakerLook(this.speaker); },
    icon() { return ICONS[this.look.symbol] ?? MessageCircle; },
    words() { return this.cues ?? wordCues(this.text, []); },
  },
};
</script>

<style>
/* Its place: at the bottom centre of the picture, in every view. */
.speech-place {
  position: absolute; inset: auto 0 0; z-index: 20; display: flex; justify-content: center;
  padding: 0 2.5% clamp(.75rem, 2.2vh, 1.75rem); pointer-events: none;
}
/* Every colour of a card follows from the speaker's one colour. */
.speech-card {
  --speech-surface: color-mix(in srgb, var(--speaker) 22%, #101820);
  --speech-border: color-mix(in srgb, var(--speaker) 74%, #101820);
  --speech-ink: color-mix(in srgb, var(--speaker) 74%, white);
  display: flex; align-items: flex-start; gap: .8em; min-width: 0; max-width: min(100%, 42em);
  font-size: clamp(16px, min(1.25vw, 2.2vh), 32px); line-height: 1.38; text-align: left; color: #fff0d6;
}
/* Lines the player clicks through keep one width, so the card stays in place from line to line. */
.speech-card.is-steady { width: 42em; }
.speech-card.is-steady .speech-bubble { flex: 1; }
.speaker-symbol {
  flex: none; display: grid; place-items: center; width: 3.3em; height: 3.3em; border-radius: 50%; color: var(--speech-ink);
  border: 2px solid var(--speech-border); background: radial-gradient(circle at 40% 35%, color-mix(in srgb, var(--speaker) 42%, #0a2028), #0a2028 78%);
  box-shadow: 0 .3em .8em #030c1299;
}
.speaker-symbol :is(img, svg) { width: 68%; height: 68%; object-fit: contain; }
.speaker-symbol svg { width: 56%; height: 56%; }
.speech-bubble {
  position: relative; min-width: min(14em, 100%); padding: .7em 1.05em .8em; border: 1px solid var(--speech-border); border-radius: .74em;
  background: linear-gradient(145deg, var(--speech-surface), #101f27 88%); box-shadow: 0 .6em 1.65em #080e17a5;
}
.speech-bubble::before {
  content: ''; position: absolute; left: -.42em; top: 1.25em; width: .75em; height: .75em; transform: rotate(45deg);
  background: var(--speech-surface); border-left: 1px solid var(--speech-border); border-bottom: 1px solid var(--speech-border);
}
.glimmer-speaker { margin-bottom: .2em; font-size: 1.12em; font-weight: 700; line-height: 1.2; color: var(--speech-ink); }
.glimmer-subs { text-wrap: pretty; }
.glimmer-subs.quiet { font-style: italic; }
/* `spoken-words` lights up the same way outside a card, e.g. in the tool case. */
:is(.glimmer-subs, .spoken-words) span { opacity: .32; transition: opacity .12s; }
:is(.glimmer-subs, .spoken-words) span.on { opacity: 1; }
.speech-card.is-inline { max-width: none; font-size: 1rem; gap: .7em; }
.is-inline .speech-bubble { flex: 1; padding: .5em .9em .6em; box-shadow: none; }
.is-inline .speaker-symbol { width: 2.8em; height: 2.8em; box-shadow: none; }
</style>
