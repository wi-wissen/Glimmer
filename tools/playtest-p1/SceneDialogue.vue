<template>
  <section v-show="!paused" ref="root" class="scene-dialogue" :aria-label="name" :data-phase="choosing ? 'choices' : 'speaking'"
    :data-line="line.lineId" :data-guest="guest" :class="{ 'has-guest': guest, 'from-right': guest === 'pip' && crowded, 'has-tail': tail !== null, choosing }" :style="{ '--tail': tail }"
    @click.stop="skip" @pointerdown.stop="downs++">
    <div class="dialogue-frame">
      <!-- Whoever takes part stays until the end. The horn is rooted at the edge of the picture; Pip hovers beside the card. -->
      <GuestFigure ref="horn" id="horn" :shown="guests.includes('horn')" v-bind="stateOf('horn')" />
      <div class="speaker-row">
        <GuestFigure ref="pip" id="pip" :shown="guests.includes('pip')" :right="crowded" v-bind="stateOf('pip')" />
        <SpeechCard v-if="line.lineId" ref="card" class="is-steady" :speaker="line.speaker" :cues="cues" :active="active" :data-voice="voiced || null" />
      </div>
      <!-- One box for the chosen reply and the next replies: it stays and only changes its height. -->
      <div v-if="panel" ref="panel" class="reply-panel">
        <ol v-if="choosing" class="choices" :aria-label="ui.replies">
          <li v-for="(entry, position) in offered" :key="entry.index ?? 'farewell'">
            <button type="button" :class="{ farewell: entry.farewell }" :aria-keyshortcuts="String(position + 1)" @click.stop="pick(position, $event)">
              <span class="choice-number">{{ position + 1 }}</span>
              <span>{{ entry.text }}</span>
            </button>
          </li>
        </ol>
        <p v-else class="spoken-choice"><strong>{{ game.speakerName('visitor') }}</strong> {{ game.line(chosen.labelId).text }}</p>
      </div>
    </div>
  </section>
</template>

<script>
import {
  chooseReply, closesAfterLine, continuesAfterLine, dialogueLines, dialogueStep, finishLine, greetingStep, openChoices, savedDialogue, startDialogue,
} from '../../src/engine/dialogue.js';
import { readingTimeMs, sentenceNumbers, wordCues } from '../../src/engine/subtitles.js';
import SpeechCard from '../../src/game/ui/SpeechCard.vue';
import { revealWords, speakLine } from '../../src/game/speech.js';
import { dialogueUi } from './dialogues.js';
import GuestFigure from './figures/GuestFigure.vue';
import { companyOf, moodsAt, moodsOf } from './figures/moods.js';

/** How far apart, in CSS px, the two clicks of a double click can be and still mean the same spot. */
const SAME_SPOT = 40;
/** How long a line at least stays once a click has completed it. */
const COMPLETED_MS = 1500;

/**
 * In-scene conversation: the latest counterpart line in the shared speech card, whose words light up as they
 * are spoken, and the remaining replies in a list directly below it. A click completes a line that is still
 * running and leads on from a complete one. Once a line has been spoken the next replies appear by themselves;
 * the last reply always leaves.
 * Everyone who takes part stays in the picture, listens and reacts (figures/moods.js). Whoever has no figure in the
 * scene joins beside the card, the card points at the speaker.
 * Timing follows the words or the reading time, never audio events, so muted or missing audio works.
 */
export default {
  name: 'SceneDialogue',
  components: { GuestFigure, SpeechCard },
  inject: ['playtest', 'game'],
  props: {
    dialogue: Object,
    lineId: String,
    record: Boolean,
    /** Where an earlier visit left off: `{ node, used }`. */
    saved: { type: Object, default: null },
    /** Where the speaking figure is across the scene (0–1), or null without one. */
    tail: { type: Number, default: null },
  },
  emits: ['progress', 'close', 'reply', 'handover'],
  data() {
    return {
      state: this.dialogue ? startDialogue(this.dialogue, this.saved) : null,
      // Coming back to a conversation that has run before: a short greeting, then the remaining replies.
      greeting: this.dialogue ? greetingStep(this.dialogue, this.saved) : null,
      said: null,
      // The reply just given; it stays on screen until the next replies are offered.
      chosen: null,
      // Pointer presses so far, and how many there had been when the replies appeared.
      downs: 0, downsAtChoices: 0, pickClicked: false, paused: false, voiced: null, quiet: false, cues: [], active: Infinity, choosing: false };
  },
  computed: {
    lang() { return this.playtest.lang; },
    ui() { return dialogueUi[this.lang]; },
    step() {
      if (this.lineId) return { line: { lineId: this.lineId, speaker: this.game.line(this.lineId).speaker } };
      return this.greeting ?? dialogueStep(this.dialogue, this.state);
    },
    /** Without a first line the replies stand alone until someone answers. */
    silent() { return !this.lineId && !this.step.line; },
    /** The line on screen: the one last spoken, which can outlast the step that produced it. */
    line() { return this.said ?? this.step.line ?? { speaker: this.dialogue.speaker }; },
    name() { return this.game.speakerName(this.line.speaker); },
    spoken() { return this.game.line(this.step.line.lineId); },
    guest() { return this.playtest.guestOf(this.line.speaker); },
    /** Everyone beside the card, also while someone else speaks. */
    guests() {
      const speakers = this.dialogue ? companyOf(dialogueLines(this.dialogue).map(({ lineId: id, speaker }) => ({ id, speaker }))) : this.playtest.company;
      return [...new Set([...speakers, this.line.speaker].map(speaker => this.playtest.guestOf(speaker)).filter(Boolean))];
    },
    /** The horn has the left side, so Pip moves to the right. */
    crowded() { return this.guests.includes('horn'); },
    /** Some words of the line are still to be spoken. */
    running() { return !this.choosing && !this.paused && this.active < this.cues.length - 1; },
    talking() { return this.running || (!this.choosing && !this.paused && Boolean(this.voiced)); },
    script() { return moodsOf({ id: this.line.lineId, speaker: this.line.speaker }, this.lang); },
    sentences() { return sentenceNumbers(this.cues.map(({ text }) => text)); },
    moods() { return moodsAt(this.script, this.sentences, this.active); },
    voice() {
      const { talking, quiet, moods, line: { speaker, lineId } } = this;
      return { speaker, talking, quiet, lineId, moods, side: this.guest === 'pip' && this.crowded ? 1 : -1 };
    },
    /** What the box below the card shows. */
    panel() { return this.choosing ? 'choices' : this.chosen && 'reply'; },
    /** Remaining replies, then the way out. */
    offered() {
      const offered = openChoices(this.dialogue, this.state).filter(({ choice }) => !choice.hidden)
        .map(({ index, choice }) => ({ index, choice, text: this.game.line(choice.labelId).text }));
      const farewellId = this.dialogue.nodes[this.state.node].farewellId ?? this.dialogue.farewellId;
      if (farewellId) offered.push({ farewell: true, text: this.game.line(farewellId).text });
      else if (this.dialogue.closeLabel) offered.push({ farewell: true, text: this.dialogue.closeLabel });
      return offered;
    },
  },
  watch: {
    panel: 'resizePanel',
    /** The next line of the same scene. */
    lineId() {
      this.recordedStep = false;
      this.begin();
    },
    voice: { immediate: true, handler(voice) { this.playtest.voice = voice; } },
    paused(paused) {
      // A dialog on top stops the line; afterwards the line starts again from its beginning.
      if (paused) this.silence();
      else if (!this.choosing) this.begin();
    },
  },
  mounted() {
    window.addEventListener('keydown', this.onKeydown);
    // Settings and fullscreen stay usable. While a modal dialog is open the conversation steps
    // aside and ignores digits; it returns unchanged when the dialog closes.
    this.modals = new MutationObserver(this.checkModals);
    this.modals.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
    this.checkModals();
    this.begin();
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown);
    this.silence();
    this.modals.disconnect();
    this.playtest.voice = null;
  },
  methods: {
    stateOf(guest) {
      const speaking = this.guest === guest;
      const mood = this.moods[guest === 'horn' ? 'ship' : guest] ?? (speaking ? 'neutral' : 'listen');
      return { mood, class: { speaking, talking: speaking && this.talking, quiet: this.quiet, whisper: speaking && this.playtest.quietVoice } };
    },
    begin() {
      if (this.silent) this.showChoices();
      else this.speak();
    },
    checkModals() { this.paused = Boolean(document.querySelector('dialog[open]')); },
    /** Speak the current line: recorded voice for existing lines, word-by-word reading time otherwise. */
    async speak() {
      this.silence();
      this.choosing = false;
      this.said = this.step.line;
      const { id: lineId, text, voiced } = this.spoken;
      this.cues = wordCues(text, []);
      this.active = this.paused ? Infinity : -1;
      this.quiet = true;
      this.startedAt = performance.now();
      if (this.paused) return;
      const token = this.token;
      const { game } = this;
      if (this.record && !this.recordedStep) {
        game.roomSession.onDialogue?.(this.spoken);
        this.recordedStep = true;
      }
      const speech = await speakLine({
        base: game.base, lang: this.lang, lineId, text, audio: game.audio, hasVoice: voiced,
        isCurrent: () => token === this.token && !this.paused && document.visibilityState !== 'hidden',
        onTick: this.lightUp.bind(this, token),
      });
      if (token !== this.token) { speech.stop(); return; }
      this.speech = speech;
      this.cues = speech.cues;
      if (speech.voiced) this.voiced = lineId;
      // A line followed by replies hands over as soon as it is complete: the recorded words have been
      // spoken, or every word is revealed. A line followed by another line keeps its reading time.
      const choicesNext = this.leadsToChoices();
      let doneMs = speech.durationMs;
      if (speech.voiced) {
        if (choicesNext) doneMs = Math.round(Math.max(0, ...speech.cues.map((cue) => cue.end)) * 1000);
      } else if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && speech.cues.length > 1) {
        this.reveal = revealWords(speech.cues.map(({ text: word }) => word), this.lightUp.bind(this, token));
        doneMs = choicesNext ? this.reveal.doneMs : Math.max(doneMs, this.reveal.stayMs);
      } else if (choicesNext) doneMs = 0;
      this.lineTimer = setTimeout(() => { if (token === this.token) this.lineDone(true); }, doneMs);
    },
    /** Words up to `index` are spoken; `quiet` in a pause between them. */
    lightUp(token, index, quiet = false) {
      if (token !== this.token) return;
      this.active = index;
      this.quiet = quiet;
    },
    /** The player has read ahead: the whole line is lit and its recording ends. It leads on after the usual reading time. */
    completeLine() {
      this.silence();
      this.active = Infinity;
      const { token } = this;
      const restMs = readingTimeMs(this.spoken.text) - (performance.now() - this.startedAt);
      this.lineTimer = setTimeout(() => { if (token === this.token) this.lineDone(true); }, Math.max(COMPLETED_MS, restMs));
    },
    /** True when the replies come right after the current line. */
    leadsToChoices() {
      if (this.lineId || closesAfterLine(this.dialogue, this.state)) return false;
      if (this.greeting) return true;
      const { dialogue, state } = this;
      if (!continuesAfterLine(dialogue, state)) return true;
      const next = finishLine(dialogue, state);
      return state.reply !== null && (next.node === state.node || !dialogue.nodes[next.node].line) && !continuesAfterLine(dialogue, next);
    },
    /** Stop the line's timers; the recording too, unless its last word has simply been spoken. */
    silence(keepVoice = false) {
      this.token = (this.token ?? 0) + 1;
      this.reveal?.stop();
      clearTimeout(this.lineTimer);
      if (keepVoice) this.lingering = this.speech;
      else {
        this.speech?.stop();
        this.lingering?.stop();
        this.lingering = null;
      }
      this.speech = null;
      this.voiced = null;
    },
    /** A spoken (or skipped) line is over: follow on by itself, or offer the remaining replies. */
    lineDone(keepVoice = false) {
      if (this.paused || document.querySelector('dialog[open]')) return;
      const { handoverId, line } = this.step;
      const handover = handoverId ? { eventId: handoverId, lineId: line.lineId } : null;
      // A recording may trail a little after its last word; it fades out under the replies.
      this.silence(keepVoice);
      this.active = Infinity;
      if (this.lineId || (!this.greeting && closesAfterLine(this.dialogue, this.state))) {
        if (handover) this.setState(finishLine(this.dialogue, this.state), handover);
        this.$emit('close', this.giverBox());
        return;
      }
      this.recordedStep = false;
      if (this.greeting) {
        this.greeting = null;
        this.showChoices();
      } else if (continuesAfterLine(this.dialogue, this.state)) {
        const before = this.state;
        this.setState(finishLine(this.dialogue, before), handover);
        // A reply that loops back to the same question keeps the response on screen and offers the
        // remaining replies at once instead of repeating the question. So does one that leads to replies without a line.
        const looped = before.reply !== null && (this.state.node === before.node || this.silent) && !continuesAfterLine(this.dialogue, this.state);
        if (looped) this.showChoices();
        else this.speak();
      } else this.showChoices(handover);
    },
    showChoices(handover) {
      this.choosing = true;
      this.chosen = null;
      this.downsAtChoices = this.downs;
      // The conversation has now been heard: the next visit starts with a short greeting.
      this.saveProgress(this.state, handover);
      this.focusReplies();
    },
    /**
     * Whether a click is the second one of a double click; ask once for every click. Android tablets count
     * taps up to 100 px apart as one double tap, so it also has to land where the click before it did.
     */
    repeats(event) {
      // Keys press a button without a position.
      if (!event?.detail) return false;
      const last = this.clickedAt;
      this.clickedAt = { x: event.clientX, y: event.clientY };
      return event.detail > 1 && (!last || Math.hypot(event.clientX - last.x, event.clientY - last.y) <= SAME_SPOT);
    },
    /**
     * A click or tap on the conversation: it completes a running line, and leads on from a complete one. Replies follow
     * a complete line at once.
     */
    skip(event) {
      // The second click of a double click on a reply leaves its answer alone.
      const afterPick = this.repeats(event) && this.pickClicked;
      this.pickClicked = false;
      if (this.paused || this.choosing || afterPick) return;
      if (this.running && !this.leadsToChoices()) this.completeLine();
      else this.lineDone();
    },
    setState(state, handover) {
      this.state = state;
      this.saveProgress(state, handover);
    },
    saveProgress(state, handover) {
      const saved = savedDialogue(this.dialogue, state);
      if (handover) {
        this.$emit('handover', { ...handover, saved, source: this.giverBox() });
      } else this.$emit('progress', saved);
    },
    /** Where an item handed over after this line starts its way to the case: at the one who speaks. */
    giverBox() {
      const { speakingFigure } = this.playtest;
      const giver = (speakingFigure && document.querySelector(`[data-figure="${speakingFigure}"]`)) ?? this.$refs[this.guest]?.$el ?? this.$refs.card.$el;
      return giver.getBoundingClientRect();
    },
    /** Glide from the height the box has now to the one it needs, instead of opening from nothing each time. */
    async resizePanel() {
      const from = this.$refs.panel?.offsetHeight ?? 0;
      this.growing?.cancel();
      await this.$nextTick();
      const { panel } = this.$refs;
      if (!panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const frame = height => ({ height: `${height}px`, overflowY: 'hidden' });
      this.growing = panel.animate([frame(from), frame(panel.offsetHeight)], { duration: 220, easing: 'ease-out' });
    },
    focusReplies() {
      this.$nextTick(() => {
        if (!this.paused) this.$refs.root?.querySelector('.choices button')?.focus({ preventScroll: true });
      });
    },
    /** One reply per press: replies vanish while the answer is spoken, so repeats find nothing. */
    pick(position, event) {
      if (this.repeats(event) || this.paused || !this.choosing) return;
      // A click that was pressed before the replies appeared (one that skipped the line) chooses none.
      if (event?.detail > 0 && this.downs === this.downsAtChoices) return;
      const entry = this.offered[position];
      if (!entry) return;
      this.choosing = false;
      this.pickClicked = event?.detail > 0;
      if (entry.farewell) {
        this.silence();
        this.$emit('close');
        return;
      }
      this.$emit('reply', entry.choice);
      if (!entry.choice.response) {
        this.silence();
        this.$emit('close');
        return;
      }
      this.chosen = entry.choice;
      this.recordedStep = false;
      this.setState(chooseReply(this.dialogue, this.state, entry.index));
      this.speak();
    },
    onKeydown(event) {
      // A held Enter that skipped a line must not go on to activate the reply focused afterwards.
      if (event.key === 'Enter' && event.repeat && event.target?.closest?.('.scene-dialogue')) {
        event.preventDefault();
        return;
      }
      if (this.paused || event.defaultPrevented || event.repeat || event.isComposing
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || event.target?.closest?.('input, textarea, select, [contenteditable], dialog')
        || document.querySelector('dialog[open]')) return;
      // Enter works like a click on the conversation; it never activates a reply that appears afterwards.
      if (event.key === 'Enter' && !this.choosing && !event.target?.closest?.('button, a')) {
        event.preventDefault();
        this.skip();
        return;
      }
      if (!this.choosing || !/^[1-9]$/.test(event.key)) return;
      const position = Number(event.key) - 1;
      if (!this.offered[position]) return;
      event.preventDefault();
      this.pick(position);
    },
  },
};
</script>

<style scoped>
.scene-dialogue {
  position: absolute; inset: 0; z-index: 21; container-type: size;
  color: #fff0d6; text-align: left; cursor: default;
}
/* Everything sits low over the scene: the card, and the replies directly below it. */
.dialogue-frame {
  position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: .65rem;
  padding: 1rem 2.5% clamp(.75rem, 2.2vh, 1.75rem);
}
.dialogue-frame { --card: min(42em, 95cqw); font-size: clamp(16px, min(1.25vw, 2.2vh), 32px); }
.reply-panel { width: var(--card); }
.speaker-row { position: relative; display: flex; flex: 0 1 auto; width: var(--card); }
.speech-card { flex: 1; }
/* The figures show who speaks, so the card has no symbol. It points left to a guest or up to the figure in the scene. */
.speech-card :deep(.speaker-symbol) { display: none; }
.speech-card :deep(.speech-bubble) { z-index: 2; }
.speech-card :deep(.speech-bubble)::before { display: none; }
.has-guest .speech-card :deep(.speech-bubble)::before { display: block; }
.from-right .speech-card :deep(.speech-bubble)::before { left: auto; right: -.42em; transform: rotate(225deg); }
.has-tail .speech-card :deep(.speech-bubble)::before {
  display: block; top: -.42em; transform: rotate(135deg);
  left: clamp(1.2em, var(--tail) * 100cqw - 50cqw + var(--card) / 2 - .4em, var(--card) - 2em);
}
/* With replies open the card stands above the horn's bell. */
.has-guest.choosing[data-guest=horn] .speech-card :deep(.speech-bubble)::before { display: none; }
.speech-card :deep(.speech-bubble) { max-height: 100%; }
.reply-panel {
  flex: none; max-width: 100%; max-height: 64cqh; overflow-y: auto; scrollbar-width: thin;
  font-size: clamp(16px, min(1.25vw, 2.2vh), 32px); line-height: 1.38;
  border-left: 2px solid #d3a66eb4; border-radius: 3px 1.2em 1.2em 3px;
  background: linear-gradient(90deg, #091923f6 8%, #0c2027ea 64%, #13252beb); box-shadow: 0 .8em 2.2em #070e15a6;
  padding: .5em .9em .6em;
}
.choices { display: grid; gap: .1em; font-family: var(--font-display, Georgia, serif); font-size: 1.04em; font-weight: 540; }
.choices button {
  position: relative; display: grid; width: 100%; grid-template-columns: 1.1em minmax(0, 1fr); align-items: baseline; gap: .56em;
  min-height: 44px; padding: .2em .3em; text-align: left; line-height: 1.23; color: #fff0d6;
  border: 0; border-radius: .4em; background: none; cursor: pointer; text-wrap: pretty;
}
.choices button:hover, .choices button:focus-visible { color: #ffda93; background: #ffffff0d; outline: none; }
.choices button:hover .choice-number::after, .choices button:focus-visible .choice-number::after {
  content: ''; position: absolute; left: -.5em; top: 50%; width: .28em; aspect-ratio: 1;
  background: #ffe1a0; box-shadow: 0 0 .55em #ffe1a0; transform: translateY(-50%) rotate(45deg);
}
.choice-number { color: #e4b46e; font-size: .79em; font-weight: 740; font-variant-numeric: tabular-nums; }
.choices .farewell { color: #cfe3de; font-style: italic; }
.spoken-choice { color: #b7d7d2; font-family: var(--font-display, Georgia, serif); font-size: 1.05em; }
.spoken-choice strong { color: #8fc9c0; margin-right: .3em; font-family: Figtree, system-ui, sans-serif; font-size: .85em; }
</style>
