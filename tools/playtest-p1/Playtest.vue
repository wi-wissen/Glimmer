<template>
  <SaveShelf v-if="shelf" :lang="lang" :run="run" :storage-key="slotsKey" :code="arrivingCode"
    @play="resume" @load="loadRun" @adopt="adopt" @received="forgetArrival" @back="closeShelf" />
  <TitleScreen v-else-if="!playing && released" :lang="lang" :mission-title="missionTitle" :goal="ui.goal" :resumable="Boolean(saved)" :retold="retold"
    :problem="storageFailed ? ui.storage : invalid ? ui.invalid : ''" @resume="resume" @start="saved || invalid ? confirmStart() : start()" @saves="openShelf" @ready="preloadStart" />
  <main v-else-if="!playing" class="launch grid min-h-dvh place-items-center px-6 py-10">
    <div class="grid w-full max-w-xl gap-6 rounded-theme border border-line bg-surface p-8 shadow-xl">
      <header class="grid gap-2">
        <h1 class="font-display text-4xl font-semibold">{{ ui.title }}</h1>
        <p>{{ ui.goal }}</p>
        <p class="text-sm text-muted">{{ storageFailed ? ui.storage : ui.temporary }}</p>
        <p v-if="invalid" role="alert">{{ ui.invalid }} {{ invalid }}</p>
        <p v-if="passageProblem" role="alert" class="passage-problem">{{ passageUi.problems[passageProblem] }}
          <a :href="scriptUrl">{{ passageUi.back }}</a></p>
      </header>
      <div class="flex items-center gap-3">
        <label for="playtest-language">{{ ui.language }}</label>
        <select id="playtest-language" v-model="lang" class="min-h-11 rounded-lg border border-line bg-surface px-3">
          <option value="en" lang="en">English</option>
          <option value="de" lang="de">Deutsch</option>
        </select>
      </div>
      <div class="flex flex-wrap items-center gap-4">
        <button v-if="saved" class="btn btn-primary min-h-11" @click="resume">{{ ui.resume }}</button>
        <button type="button" class="btn btn-primary min-h-11" @click="confirmStart()">{{ ui.start }}</button>
        <p class="text-sm text-muted">{{ ui.revision }} <code>{{ revision }}</code></p>
      </div>
      <nav class="grid gap-2" :aria-labelledby="'examples-title'">
        <p id="examples-title" class="text-sm text-muted">{{ talkUi.examples }}</p>
        <div class="flex flex-wrap gap-2">
          <a v-for="(example, id) in dialogues" :key="id" class="btn btn-ghost min-h-11" :data-example="id"
            :href="`?encounter=${id}&lang=${lang}`">{{ example.title[lang] }}</a>
        </div>
      </nav>
      <details>
        <summary class="cursor-pointer text-muted">{{ ui.checkpoints }}</summary>
        <div class="mt-2 grid grid-cols-2 gap-2">
          <button v-for="step in steps" :key="step" class="btn btn-ghost min-h-11"
            :data-checkpoint="step" @click="confirmStart(step)">{{ stepName(step) }}</button>
        </div>
      </details>
    </div>
  </main>

  <main v-else @click.capture="releaseOnMiss" class="grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden bg-bg"
    :class="encounter || passage ? 'grid-rows-[auto_minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)_auto]'">
    <header v-if="passage" class="encounter-bar passage-bar">
      <a :href="scriptUrl" class="encounter-action"><ArrowLeft aria-hidden="true" />{{ passageUi.back }}</a>
      <div class="encounter-title">
        <h1 :title="passageLine.text">{{ speakerName(passageLine.speaker) }}: {{ passageLine.text }}</h1>
        <p v-if="passageSteps.length">
          <template v-for="(step, index) in passageSteps" :key="index"><b>{{ index + 1 }}</b> {{ step }}&ensp;</template>
          <span v-if="passage.follows">{{ passageUi.follows }}</span>
        </p>
        <p v-else>{{ passageUi.now }}</p>
      </div>
      <button type="button" class="encounter-action" @click="startPassage"><RotateCcw aria-hidden="true" />{{ passageUi.restart }}</button>
    </header>
    <header v-else-if="encounter" class="encounter-bar">
      <a href="./" class="encounter-action"><ArrowLeft aria-hidden="true" />{{ talkUi.back }}</a>
      <div class="encounter-title">
        <h1>{{ example.title[lang] }}</h1>
        <p>{{ example.handoverId ? talkUi.handoverExample : talkUi.unvoiced }}</p>
      </div>
      <button type="button" class="encounter-action" :disabled="example.handoverId && (!canReplayHandover || Boolean(caseFlight))" @click="restart">
        <RotateCcw aria-hidden="true" />{{ talkUi.replay }}
      </button>
    </header>
    <Game ref="game" :key="runId" class="min-h-0 min-w-0" :mission-id="session.mission.id" :lang="lang" :room-session="session">
      <template #hall="{ layout }">
        <div class="hall-frame absolute inset-0 grid" :class="layout.mode === 'side' ? 'beside' : 'grid-rows-[minmax(0,1fr)_auto]'">
          <ArrivalScene v-if="inVestibule" ref="airlock" :phase="arrival.phase" :found="arrival.found" :hint="toolHint"
            :toolbox-open="cellInPicture || Boolean(hallFlight)" :cell-shown="cellInPicture" :order-slot="orderSlot"
            @find="findTool" @miss="countMiss" @enter="enterCorridor">
            <SceneDialogue v-if="hallLine" :key="hallKey" :line-id="hallLine" record @close="finishHallLine" />
          </ArrivalScene>
          <LiftCloseup v-else-if="liftClose" ref="lift" :ready="liftReady" :key-visible="keyTrapped || Boolean(caseFlights.length && !hallFlight)"
            @inspect="useLift" @ride="takeLift" @back="leaveCloseup">
            <SceneDialogue v-if="hallConversation" :key="conversation.key" :dialogue="conversation.dialogue"
              @close="endConversation" @reply="recordReply" />
            <SceneDialogue v-else-if="hallLine" :key="hallKey" :line-id="hallLine" record @close="finishHallLine" />
          </LiftCloseup>
          <CorridorScene v-else :label="upper ? ui.upperHall : ui.hall" :upper="upper" :lift-open="liftReady" :camera="hallStage.transform">
            <template v-for="id in roomIds" :key="id">
              <div v-if="speakingDoor(id)" class="door speaking-door" :class="{ 'is-open': doorOpen }" :style="paintedDoor(id).style">
                <span class="open-passage" aria-hidden="true"></span>
                <DoorShape :place="paintedDoor(id)" />
                <span class="door-sign" :style="paintedDoor(id).sign">{{ text.rooms[id] }}</span>
                <template v-if="!hallConversation">
                  <button v-if="doorOpen" type="button" class="door-target" :aria-label="text.rooms[id]" @click="enter(id, $event.currentTarget.closest('.door'))"></button>
                  <button type="button" class="talk" :aria-label="talkUi.talkTo(speakerName(example.speaker))" @click="converse()">
                    <MessageCircle aria-hidden="true" />{{ talkUi.talk }}
                  </button>
                </template>
              </div>
              <button v-else class="door" :aria-label="text.rooms[id]" :class="{ resonating: echoPending && id === session.echo.room }" type="button"
                :style="paintedDoor(id).style" :inert="conversing || null" @click="enter(id, $event.currentTarget)">
                <DoorShape :place="paintedDoor(id)" :resonating="echoPending && id === session.echo.room" />
                <span class="door-sign" :style="paintedDoor(id).sign">{{ text.rooms[id] }}</span>
              </button>
            </template>
            <SceneFigures />
            <button v-if="upper" type="button" class="hatch" :aria-label="text.rooms[session.circuit.room]" :style="hatch.style"
              :inert="conversing || null" @click="enter(session.circuit.room, $event.currentTarget)">
              <DoorShape :place="hatch" />
              <span class="door-sign" :style="hatch.sign">{{ text.rooms[session.circuit.room] }}</span>
            </button>
            <button v-if="liftReady" class="lift" :class="{ upstairs: upper }" type="button" :inert="conversing || null" @click="takeLift()">
              <component :is="upper ? 'ChevronsDown' : 'ChevronsUp'" aria-hidden="true" />
              <span>{{ upper ? ui.down : ui.up }}</span>
            </button>
            <button v-else-if="!encounter" class="lift out-of-service" type="button" :inert="conversing || null" @click="inspectLift">
              <span><LockKeyhole aria-hidden="true" />{{ deckUi.inspectLift }}</span>
            </button>
            <div v-if="story && !upper && !conversing" class="ship-station">
              <button v-if="heldItem || shipHasAnswers" type="button" class="ship-talk" @click="askShip"><span><MessageCircle aria-hidden="true" />{{ heldItem ? talkUi.showItem(heldItem.name) : arrivalUi.talkShip }}</span></button>
              <ul :aria-label="ui.objective" class="ship-objectives">
                <li><span :class="{ complete: soundDone }" aria-hidden="true"></span>{{ arrivalUi.sound }}</li>
                <li><span :class="{ complete: senderDone }" aria-hidden="true"></span>{{ arrivalUi.transmitter }}</li>
              </ul>
            </div>
            <button v-if="story && !upper && !conversing" type="button" class="vestibule-return" @click="returnToVestibule">
              <ArrowLeft aria-hidden="true" />{{ arrivalUi.back }}
            </button>
            <template #dialogue>
              <SceneDialogue v-if="hallConversation" :key="conversation.key" :dialogue="conversation.dialogue" :tail="hallStage.tail"
                :saved="conversations[conversation.id]" :record="conversation.id === 'arrival-questions'"
                @progress="progress(conversation.id, $event)" @close="endConversation" @reply="recordReply" />
              <SceneDialogue v-else-if="hallLine" :key="hallKey" :line-id="hallLine" :tail="hallStage.tail" record @close="finishHallLine" />
            </template>
          </CorridorScene>
          <HandoverFlight v-if="hallFlight" :key="hallFlight.itemId" class="hall-flight" :entry="inventory.find(({ id }) => id === hallFlight.itemId)"
            :caption="ui.reward" kind="search" :source="hallFlight.source" :shown="hallFlight.shown" :continue-label="talkUi.continueHandover"
            :measure-opening="() => $refs.hallCase?.openingRect()"
            @center="hallFlight.shown = true" @approach="$refs.hallCase?.receive($event)" @land="hallFlight.landed = true" @finish="caseFlights.shift()" />
          <DebugSkip v-if="showTools" search :inert="conversing || null" @skip="skipTools" />
          <PanelFrame class="briefing" :title="hallTitle" :spotlight="spotlight"
            :listing="showTools" :progress="showTools ? ' · ' + arrival.found.length + '/' + session.arrival.tools.length : ''"
            :pip="showTools ? (toolCharge < 1 ? 'wait' : 'search') : inVestibule ? 'talk' : 'tips'" :charge="showTools ? toolCharge : null"
            :hint="toolHint ? shelfUi('game.hintTarget', { name: speakerName('pip'), item: text.items[toolHint.id] }) : ''" @hint="hintTool" @companion="talkToPip">
            <ul v-if="showTools" ref="orders" class="list-tools" :aria-label="arrivalUi.search">
              <li v-for="{ id, sorted, next } in toolOrders" :key="id" :data-order="id" :class="{ sorted, 'next-order': next }">{{ text.items[id] }}</li>
            </ul>
            <template #inventory>
              <ToolCase ref="hallCase" :ui="ui" :entries="caseEntries" :selected="session.store.state.selected" @select="session.store.select($event)" />
            </template>
          </PanelFrame>
        </div>
      </template>
      <template #settings="{ close }">
        <div v-if="passage" class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-ghost min-h-11" @click="close(); startPassage()">{{ passageUi.restart }}</button>
          <a class="btn btn-ghost min-h-11" :href="scriptUrl">{{ passageUi.back }}</a>
        </div>
        <div v-else-if="encounter" class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-ghost min-h-11" :disabled="Boolean(caseFlight)" @click="close(); restart()">{{ talkUi.replay }}</button>
          <a class="btn btn-ghost min-h-11" href="./">{{ talkUi.back }}</a>
        </div>
        <div v-else class="flex flex-wrap gap-2">
          <button v-if="!recording" type="button" class="btn btn-ghost min-h-11" @click="close(); openShelf()">{{ shelfUi('saves.title') }}</button>
          <button type="button" class="btn btn-ghost min-h-11" @click="close(); confirmStart()">{{ ui.start }}</button>
          <button type="button" class="btn btn-ghost min-h-11" @click="close(); exit()">{{ ui.exit }}</button>
        </div>
      </template>
    </Game>
  </main>

  <p v-if="playing && storageFailed" role="alert" class="pointer-events-none fixed inset-x-0 top-0 z-30 bg-black/80 text-center text-sm text-white">{{ ui.storage }}</p>
  <NoticeBar v-if="loaded" :key="loaded.at" :text="shelfUi('saves.done.load')" :undo="loaded.before ? shelfUi('saves.undo') : ''" @undo="undoLoad()" @gone="loaded = null" />
  <dialog ref="confirm" class="m-auto w-[min(90%,30rem)] rounded-theme border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-black/60"
    aria-labelledby="confirm-title">
    <form method="dialog" class="grid gap-4">
      <p id="confirm-title">{{ playing ? ui.restart : saved || invalid ? ui.replace : step === 'start' ? ui.confirm : stepName(step) }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="submit" class="btn btn-ghost min-h-11" autofocus>{{ ui.cancel }}</button>
        <button type="button" class="btn btn-primary min-h-11" @click="start">{{ ui.start }}</button>
      </div>
    </form>
  </dialog>
</template>

<script>
import CorridorScene from './CorridorScene.vue';
import DeckLight from './DeckLight.vue';
import GardenLight from './GardenLight.vue';
import DoorShape from './DoorShape.vue';
import { doors, hatch, upperDoors } from './corridor/places.js';
import LiftCloseup from './LiftCloseup.vue';
import ArrivalScene from './ArrivalScene.vue';
import { cell, corridor, scanner, vestibule } from './arrival.js';
import { dialogueUi } from './dialogues.js';
import HandoverFlight from './HandoverFlight.vue';
import PanelFrame from './PanelFrame.vue';
import RoomDialogue from './RoomDialogue.vue';
import SceneDialogue from './SceneDialogue.vue';
import SceneFigures from './figures/SceneFigures.vue';
import { companyOf } from './figures/moods.js';
import { guests, places, residents, shot, transformOf } from './figures/stage.js';
import { ArrowLeft, ChevronsUp, ChevronsDown, LockKeyhole, MessageCircle, RotateCcw } from 'lucide-vue-next';
import { markRaw } from 'vue';
import lens from './repaints/case/resonance-lens/icon.webp?url';
import cellIcon from './repaints/case/scanner-cell/icon.webp?url';
import serviceKey from './repaints/case/service-key/icon.webp?url';
import cabinetResonance from './cabinet/resonance.webp?url';
import cabinetDecor from './cabinet/decor.webp?url';
import { paintedItems } from './cabinet/paintedItems.js';
import { repaintedDecor, repaintedItems } from './repaints/repaints.js';
import AdventureBar from './AdventureBar.vue';
import { devices } from './devices/devices.js';
import ToolCase from './ToolCase.vue';
import Game from '../../src/game/Game.vue';
import { resolveDialogue } from '../../src/engine/dialogue.js';
import { openOrders } from '../../src/engine/progress.js';
import { HINT_LEVELS, helperCharge } from '../../src/engine/hints.js';
import { detectLanguage, resolveLanguage } from '../../src/engine/language.js';
import { createPreloader, liftCloseup, neighbours, shipOf, upperHall } from './preload.js';
import { travel } from './travel.js';
import { placePictures } from './placePictures.js';
import { OPEN_ORDERS, factsOf, knownReplies, objectiveOf, repliesLeft, storyTalkOf } from './objective.js';
import { PIP_TALK, pipTalkOf } from './pipTalk.js';
import { openPassage, readerUrl } from './passages.js';
import { describeSteps, passageUi } from './passageText.js';
import { checkpoint, exampleRun, isWinding, restore, snapshot, steps } from './runs.js';
import { recordDialogue, recordSession } from './recordPlaythrough.js';
import TitleScreen from './TitleScreen.vue';
import DebugSkip from './DebugSkip.vue';
import SaveShelf from './saves/SaveShelf.vue';
import NoticeBar from './saves/NoticeBar.vue';
import { newCounts } from './closing/counts.js';
import { changeSlots } from '../../src/engine/saveSlots.js';
import { findCode } from '../../src/engine/saveCode.js';
import { t } from '../../src/i18n/index.js';
import { withBase } from '../../src/i18n/base.js';
import { adventureKey } from '../../src/engine/missionProgress.js';
import { loadSave } from '../../src/engine/save.js';
import { fixture, passages, released, revision } from 'virtual:glimmer-playtest';

// Capture is opt-in on the existing local preview origin and keeps all state in memory.
// The published game knows no test entries, so nothing in its address changes a run by itself.
const params = new URLSearchParams(released ? '' : location.search);
const recording = params.get('record-playthrough') === '1';
const { reactions, lift, ui: deckUi } = { ...fixture.lowerDeck, reactions: fixture.dialogue.refs.story };
const [grille, panel] = lift.fixtures;
const ship = shipOf(fixture);
const conversations = fixture.dialogue.conversations;
// Brings the skip arrow into the published game, typed or as `?debug` in the address. No secret: the built files show it.
const SKIP_WORD = 'debug';
const emit = detail => document.dispatchEvent(new CustomEvent('glimmer:playthrough', { detail }));

const storageKey = released ? adventureKey(fixture.mission.id) : `glimmer:preview:${fixture.mission.id}:${fixture.tuning.id}:${revision}`;
const dialogues = fixture.dialogue.examples;
// An entry from the script names a passage and the script version it was planned from, nothing else.
// Its run stays in memory: a reload starts at the entry again, and no saved run is read or changed.
const passageNumber = params.get('passage');
const passageProblem = passageNumber === null ? null
  : params.get('v') !== passages.version ? 'stale'
    : !/^[1-9]\d*$/.test(passageNumber) || !passages.plans[passageNumber - 1] ? 'unknown'
      : passages.plans[passageNumber - 1].reason ?? null;
const passage = passageNumber === null || passageProblem ? null : passages.plans[passageNumber - 1];

// A speaker example starts at a legal checkpoint. Its run and conversation progress live under its
// own preview key, apart from the playtest run and from every normal save.
const requested = passage ? passage.example : params.get('encounter');
const encounter = Object.hasOwn(dialogues, requested ?? '') ? requested : null;
const encounterKey = encounter && `${storageKey}:encounter:${encounter}`;

/** Only well-formed `{ node, used }` entries for known conversations survive a reload. */
function savedConversations(value) {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([id, entry]) => (Object.hasOwn(dialogues, id) || Object.hasOwn(conversations, id) || id === 'arrival-questions')
    && typeof entry?.node === 'string' && Array.isArray(entry.used)));
}

/** Where a run stands. The close-up of the lift belongs to its corridor. */
const placeOf = ({ location, arrival }, upper) => location ?? (arrival?.inside ? vestibule : upper ? upperHall : corridor);

export default {
  name: 'Playtest',
  props: {
    /** The published page has one language and shows the mission's title. */
    pageLang: { type: String, default: null },
    missionTitle: { type: String, default: '' },
  },
  components: { NoticeBar, SaveShelf, TitleScreen, DebugSkip, ArrowLeft, ArrivalScene, CorridorScene, DoorShape, HandoverFlight, LiftCloseup, LockKeyhole, MessageCircle, PanelFrame, Game, RotateCcw, SceneDialogue, SceneFigures, ToolCase, ChevronsUp, ChevronsDown },
  provide() { return { playtest: this, travel: (change) => this.travel(change) }; },
  data() {
    return {
      released, recording, retold: false, skippable: !released,
      // The saves: whether they are on screen, whether a game waits behind them, the text of the automatic
      // save, the code of a save from another device, and what a load has just replaced.
      shelf: false, interrupted: false, run: null, arrivingCode: null, loaded: null, slotsKey: `${storageKey}:slots`,
      lang: this.pageLang ?? (encounter || passageNumber ? resolveLanguage(params.get('lang'), navigator.languages) : detectLanguage(navigator.languages)),
      session: { ...fixture, icons: { [fixture.recipe.output]: lens, [cell]: cellIcon, [panel.needs]: serviceKey }, devices, signs: { [fixture.echo.search]: cabinetResonance }, decor: { ...repaintedDecor, cabinet: cabinetDecor }, assets: { ...paintedItems, ...repaintedItems }, lights: { [fixture.transfer.room]: markRaw(DeckLight), [fixture.garden.room]: markRaw(GardenLight) }, toolbar: markRaw(AdventureBar), overlay: markRaw(RoomDialogue), onMiss: this.countMiss, store: checkpoint(fixture, 'start') },
      runId: 0, playing: false, saved: null, invalid: '', storageFailed: false, step: 'start',
      revision, steps, dialogues, encounter, passage, passageProblem, conversation: null, conversationKey: 0, conversations: {}, caseFlights: [],
      // Pip's hint in the airlock: `{ id, level }`, and when he gave it.
      toolHint: null, toolHintAt: null, now: Date.now(), closeup: false, remarks: [],
      // Pairs which got their own remark, and how often another failed attempt got a varied one.
      mismatches: { tried: [], repeats: 0 },
      // The success Pip has already summed up. Without a new one he only says hello.
      pipTold: null,
      // What the closing log counts (closing/counts.js), or null in a run from before there were counts.
      counts: null,
      // Who has the word in the conversation on screen: `{ speaker, talking, lineId }`. The figures and the camera follow it.
      voice: null,
      // The same for a remark in a room, which the figures follow but not the camera.
      remark: null,
      // The room on screen once its own pictures are there.
      readyRoom: null,
    };
  },
  created() {
    this.preloader = createPreloader();
    if (passage) {
      this.startPassage();
      return;
    }
    if (encounter) {
      // The player opens the first conversation: the click also unlocks the recorded voices.
      if (!this.resumeEncounter()) this.startEncounter(false);
      return;
    }
    if (recording) {
      this.session.onCue = this.recordCue;
      this.session.onDialogue = (line, values, delivery) => {
        recordDialogue(fixture.dialogue.lines, emit, this.storyRoom, line, values, delivery);
      };
      return;
    }
    let raw;
    try { raw = window.localStorage.getItem(storageKey); }
    catch { this.storageFailed = true; }
    this.run = raw || null;
    if (!raw) this.retold = released && this.startedBefore();
    else {
      try {
        this.saved = restore(fixture, revision, raw);
        this.lang = this.pageLang ?? this.saved.lang;
      } catch { this.invalid = revision; }
    }
    this.receive();
  },
  mounted() {
    this.preload();
    window.addEventListener('hashchange', this.receive);
    if (this.skippable) return;
    if (new URLSearchParams(location.search).has(SKIP_WORD)) this.skippable = true;
    else {
      this.typed = '';
      window.addEventListener('keydown', this.readSkipWord, { capture: true });
    }
  },
  beforeUnmount() {
    clearInterval(this.clock);
    window.removeEventListener('hashchange', this.receive);
    window.removeEventListener('keydown', this.readSkipWord, { capture: true });
  },
  computed: {
    hatch: () => hatch,
    arrival() { return this.session.store.state.save.arrival; },
    arrivalUi() { return fixture.arrival.ui[this.lang]; },
    story() { return Boolean(this.arrival); },
    inVestibule() { return Boolean(this.arrival?.inside); },
    storyRoom() { return this.location ?? (this.story && !this.upper ? (this.inVestibule ? vestibule : corridor) : null); },
    /** Where the player is, with a name for each of the two corridors. */
    place() {
      return this.liftClose ? liftCloseup : placeOf(this.save, this.upper);
    },
    /** Changes when there is something new to load ahead; null while a room is still opening. */
    preloadKey() {
      if (!this.playing || (this.location && this.readyRoom !== this.location)) return null;
      return [this.runId, this.place, this.story, this.liftReady].join(' ');
    },
    hallTitle() {
      if (this.inVestibule) return this.arrivalUi.vestibule;
      if (this.upper) return this.ui.upperHall;
      return this.story ? this.text.rooms[corridor] : this.ui.hall;
    },
    registered() { return Boolean(this.arrival && !['intro', 'search', 'found', 'carry'].includes(this.arrival.phase)); },
    arrivalLine() { return fixture.arrival.sequences[this.arrival?.phase]?.[this.arrival.line] ?? null; },
    /** The story line on screen, wherever the player is: `{ id, line, lineId }`. */
    beat() {
      const { playing } = this.session.store.state.save.story;
      return playing ? { ...playing, lineId: fixture.lowerDeck.events[playing.id].lines[playing.line] } : null;
    },
    hallBeat() { return this.location ? null : this.beat; },
    hallLine() { return this.hallFlight ? null : this.arrivalLine ?? this.hallBeat?.lineId ?? this.remarks[0] ?? null; },
    hallKey() { return this.hallBeat && !this.arrivalLine ? this.hallBeat.id : this.arrivalLine ? this.arrival.phase : this.hallLine; },
    /** Everyone who takes part in the story scene on screen. */
    company() {
      const ids = this.arrivalLine ? fixture.arrival.sequences[this.arrival.phase] : this.beat ? fixture.lowerDeck.events[this.beat.id].lines : [];
      return companyOf(ids.map(id => fixture.dialogue.lines[id]));
    },
    deckUi() { return deckUi[this.lang]; },
    save() { return this.session.store.state.save; },
    facts() { return factsOf(fixture, this.session.store.state); },
    liftUsed() { return this.facts.used(lift.place); },
    liftReady() { return this.facts.liftReady; },
    keyTrapped() { return this.facts.keyTrapped; },
    /** An interrupted line about the lift continues in its close-up. */
    liftClose() { return !this.location && !this.upper && (this.closeup || Boolean(this.hallBeat && this.hallBeat.id.startsWith('lift.'))); },
    /** Who can be addressed in the current room, next to the timed story lines. Nobody is while the picture is being searched (RoomDialogue.vue). */
    talkPartner() {
      if (this.encounter || this.conversing) return null;
      if (this.location === fixture.garden.room) return { story: true, anchor: 'ranke', speaker: 'ranke' };
      if (this.location === fixture.circuit.room) {
        return this.senderDone && !this.facts.dodged ? { story: true, anchor: 'sender', speaker: 'ship' } : { story: true, anchor: 'flick', speaker: 'flick' };
      }
      // Before the confession the drafts lead to a talk, and after the reply it opens by itself.
      if (this.location === fixture.transfer.room && this.facts.confessed && !this.facts.wound) return { story: true, anchor: 'window', speaker: 'ship' };
      if (this.location === fixture.echo.room) return { story: true, anchor: 'register', speaker: 'register' };
      if (this.location === fixture.goal.room && !this.soundDone) return { story: true, anchor: 'crystal', speaker: 'ship' };
      return null;
    },
    /** What the player can ask the ship in the lower corridor. */
    shipQuestions() { return knownReplies(fixture.dialogue.questions, this.facts); },
    shipHasAnswers() { return repliesLeft(this.shipQuestions, this.conversations['arrival-questions']); },
    /** The beetle ticks. Sending is up to the player. */
    canSend() { return this.facts.wound && !this.facts.sent && !this.conversing && this.location === fixture.transfer.room; },
    /** The ship has pointed them out itself. */
    draftsOpen() { return this.location === fixture.transfer.room && this.facts.caught && !this.facts.confessed && !this.conversing; },
    /** Song and reply are over, and the ship waits for what the player says about them. */
    replyAwaited() { return this.location === fixture.transfer.room && this.facts.replied && !this.facts.complete && !this.conversing; },
    /** What Pip says and offers when he is asked for a hint, or null while nothing is left to do. */
    pipTalk() { return pipTalkOf(fixture, this.session.store.state, this.pipTold); },
    /** The open orders for Pip's things. A find makes room for the next one. */
    toolCharge() { return helperCharge(this.now, this.toolHintAt); },
    toolOrders() {
      const ids = fixture.arrival.tools.map(({ id }) => id);
      const { found } = this.arrival;
      return openOrders(ids, found, OPEN_ORDERS).map(id => ({ id, sorted: found.includes(id), next: ids.indexOf(id) >= OPEN_ORDERS }));
    },
    cellInPicture() { return this.arrival?.phase === 'found' && this.arrival.line === 0; },
    /** Pip's cell or the service key on its way into the case. */
    hallFlight() { return this.location ? null : this.caseFlight; },
    /** What lies in the case here. An item in the picture or in the air is not in it yet. */
    caseEntries() {
      return this.inventory.filter(({ id }) => !(id === cell && this.cellInPicture) && !this.caseFlights.some(flight => flight.itemId === id && !flight.landed));
    },
    /** The first handover shows the player round: where Pip is, where the case is. */
    spotlight() {
      if (!this.inVestibule || this.hallFlight) return null;
      if (this.arrival.phase === 'carry' && !this.remarks.length) return this.session.store.state.selected === cell ? 'pip' : 'case';
      return fixture.arrival.spotlights[this.hallLine] ?? null;
    },
    showTools() { return this.inVestibule && this.arrival.phase === 'search'; },
    soundDone() { return Boolean(this.session.store.state.save.puzzle?.result); },
    senderDone() { return Boolean(this.session.store.state.save.circuit?.result); },
    upper() { return this.session.store.state.upper; },
    roomIds() { return this.upper ? ship.upper : ship.lower; },
    ui() { return fixture.ui[this.lang]; },
    passageUi() { return passageUi[this.lang]; },
    passageLine() { return resolveDialogue(fixture.dialogue.lines, passage.lineId, this.lang, passage.parameters?.[this.lang]); },
    passageSteps() { return describeSteps(fixture, passage, this.lang); },
    /** Back to the same passage. The reader restores its filters and position itself. */
    scriptUrl() { return readerUrl + (this.lang === 'de' ? '' : 'en.html') + (passages.plans[passageNumber - 1] ? '#passage-' + passageNumber : ''); },
    talkUi() { return dialogueUi[this.lang]; },
    example() { return dialogues[this.encounter]; },
    canReplayHandover() { return this.session.store.canOfferHandover(this.example?.handoverId); },
    waitingForHandover() {
      if (!this.canReplayHandover) return false;
      const { itemId } = fixture.dialogue.handovers[this.example.handoverId];
      const { inventory, consumed } = this.session.store.state.save;
      return ![...inventory, ...consumed].some(entry => entry.id === itemId);
    },
    /** The item on its way into the case. With `afterStory` it waits until the scene about it is over. */
    caseFlight() {
      const [next = null] = this.caseFlights;
      return next?.afterStory && this.beat ? null : next;
    },
    /** The tool case, navigation and hints wait until dialogue and case flights are over. */
    conversing() { return Boolean(this.conversation || this.beat || this.hallLine || this.caseFlight); },
    /** The door opens once the conversation has reached its open state, and stays open. */
    doorOpen() { return this.encounter === 'door' && this.conversations.door?.node === 'open'; },
    /** Speakers with a figure of their own in the scene on screen. */
    residents() { return residents[this.location ?? (this.inVestibule || this.upper || this.liftClose ? null : 'hall')] ?? {}; },
    heard() { return this.voice ?? this.remark; },
    speakingFigure() { return this.residents[this.heard?.speaker] ?? null; },
    quietVoice() { return Boolean(fixture.mission.cast[this.heard?.speaker]?.look?.quiet); },
    /** The figure a conversation is about. The camera stays with it while others join in. */
    cameraFigure() {
      if (!this.voice) return null;
      const subject = this.conversation ? this.conversation.dialogue.speaker : this.arrivalLine ? 'ship' : this.beat ? this.beatSubject : this.voice.speaker;
      return this.residents[subject ?? 'ship'] ?? null;
    },
    /** Whoever of the room has a word in the story line on screen, even while someone else speaks. */
    beatSubject() {
      return Object.keys(this.residents).find(speaker => this.company.includes(speaker));
    },
    hallStage() { return this.stage(); },
    hallConversation() { return this.conversation?.dialogue.scene === 'hall' && !this.location ? this.conversation : null; },
    text() { return fixture.texts[this.lang]; },
    inventory() {
      return this.session.store.state.save.inventory.map(({ room, id }) => ({
        id, name: this.text.items[id],
        icon: this.session.icons[id] ?? this.asset('rooms/' + room + '/items/' + id + '/icon.webp'),
      }));
    },
    heldItem() { return this.inventory.find(({ id }) => id === this.session.store.state.selected) ?? null; },
    location() { return this.session.store.state.save.location; },
    /** The ship opens the shutters of the deck for its greeting and leaves them open. */
    shuttersOpen() { return this.facts.sent && this.beat?.id !== fixture.lowerDeck.beats.send; },
    memoryHeard() { return this.save.story.heard.includes(fixture.lowerDeck.beats.echo); },
    /** The Cabinet has changed and still waits for help. */
    echoPending() { return this.facts.changed; },
    cue() {
      if (this.inVestibule) return this.arrivalUi[this.registered ? 'enter' : ['intro', 'search'].includes(this.arrival.phase) || this.cellInPicture ? 'search' : 'carry'];
      if (this.arrival?.phase === 'welcome') return this.arrivalUi.sound + ' · ' + this.arrivalUi.transmitter;
      if (this.story && !this.location && this.objective === 'intro') return this.arrivalUi.console;
      if (this.waitingForHandover) return this.talkUi.talkTo(this.speakerName(this.example.speaker));
      return this.ui[this.objective];
    },
    objective() { return objectiveOf(fixture, this.session.store.state); },
  },
  watch: {
    preloadKey: 'preload',
    'session.store.state.upper'() { this.persist(); },
    // Leaving the scene ends its conversation; nothing stays behind for the next room.
    location(location) {
      this.closeup = false;
      if (this.conversation && (location ?? 'hall') !== this.conversation.dialogue.scene) this.endConversation();
    },
    'session.store.state.save': { flush: 'sync', handler() { this.persist(); } },
    'session.store.state.settings': { flush: 'sync', handler() { this.persist(); } },
    lang: {
      immediate: true,
      handler(lang) {
        if (released) return;
        document.documentElement.lang = lang;
        document.title = passage ? passageUi[lang].title + ' · Glimmer' : encounter ? dialogues[encounter].title[lang] + ' · Glimmer' : fixture.ui[lang].title;
      },
    },
  },
  methods: {
    /** Typing has no effect until the word is complete. */
    readSkipWord({ key, ctrlKey, metaKey, altKey }) {
      if (key.length !== 1 || ctrlKey || metaKey || altKey) return;
      this.typed = (this.typed + key.toLowerCase()).slice(-SKIP_WORD.length);
      if (this.typed === SKIP_WORD) this.skippable = true;
    },
    /** Progress in the mission this story replaces. It stays stored, but cannot be continued. */
    startedBefore() {
      try {
        const { room, found, seenScenes } = loadSave(window.localStorage, fixture.mission.id);
        return room > 0 || seenScenes.length > 0 || Object.keys(found).length > 0;
      } catch { return false; }
    },
    /** First the current place's pictures, among them its figures, then one neighbour after the other. */
    async preload() {
      const key = this.preloadKey;
      this.preloader.stop();
      if (!key) return;
      // The game has measured its window after this, which decides the size of the room pictures.
      await this.$nextTick();
      if (key !== this.preloadKey) return;
      const { rooms, store, signs } = this.session;
      const { imgW, sceneW } = this.$refs.game.layout;
      const view = {
        asset: this.asset, rooms, signs, save: store.state.save, liftReady: this.liftReady,
        doorExample: this.encounter === 'door', sizes: `${imgW ?? sceneW}px`,
      };
      const next = neighbours(this.place, { ...ship, story: this.story, liftReady: this.liftReady });
      this.preloader.start([this.place, ...next].map(place => placePictures(place, view)));
    },
    /** Behind the title screen: the place where the player goes on, or where a new game begins. */
    preloadStart() {
      if (this.playing) return;
      const { store } = this.saved ?? this.session;
      const { save, upper } = store.state;
      const place = this.saved ? placeOf(save, upper) : vestibule;
      this.preloader.start([placePictures(place, {
        asset: this.asset, rooms: store.rooms, signs: this.session.signs, save,
        liftReady: factsOf(fixture, store.state).liftReady, doorExample: false,
        // The game has not measured its window yet: the picture fills it up to its own shape.
        sizes: 'min(100vw, 178vh)',
      })]);
    },
    recordCue(cue) {
      if (recording) emit({ type: 'cue', ...cue });
    },
    /** Outline and name plate of a door in the painting. */
    paintedDoor(id) { return (this.upper ? upperDoors : doors)[this.roomIds.indexOf(id)]; },
    stepName(step) { return this.ui[{ empty: 'emptyConsole', lift: 'liftReady', send: 'beforeSending', deck: 'beforeDrafts', greeting: 'beforeGreeting', ending: 'beforeEnding' }[step] ?? step]; },
    travel(change, door) {
      travel(change, { element: this.$refs.game?.$el, settle: this.settle, door });
    },
    /** The new place is on screen: a room first has to load what it shows. */
    async settle() {
      await this.$nextTick();
      const until = performance.now() + 400;
      while (this.location && this.readyRoom !== this.location && performance.now() < until) {
        await new Promise((resolve) => { setTimeout(resolve, 20); });
      }
    },
    enter(roomId, door) {
      this.travel(() => this.session.store.visit(roomId), door);
    },
    inspectLift() {
      this.travel(() => {
        this.closeup = true;
        this.session.store.inspect(lift.place, panel.id);
      });
    },
    leaveCloseup() {
      this.travel(() => { this.closeup = false; });
    },
    /** Panel or grille in the close-up, with or without an item in hand. */
    useLift(spot) {
      const { store } = this.session;
      const item = store.state.selected;
      store.select(null);
      if (this.conversing) return;
      const { inventory } = this.save;
      const source = this.$refs.lift?.keyRect();
      if (item && store.useFixture(spot, item)) {
        const received = this.save.inventory.filter(entry => !inventory.includes(entry));
        this.caseFlights.push(...received.map(({ id, room }) => ({ itemId: id, room, source, afterStory: true, shown: false, landed: false })));
        return;
      }
      const atGrille = spot === grille.id;
      if (item && !this.liftUsed.includes(spot)) this.remarks = [reactions[atGrille ? 'wrongGrille' : 'wrongPanel']];
      else if (!this.liftUsed.includes(spot)) {
        store.inspect(lift.place, spot);
        // The very first look starts the ship's explanation instead.
        if (!this.beat) this.remarks = [reactions[atGrille ? 'grille' : 'liftLocked']];
      }
    },
    /** Talk to someone in a room. Returns a single line to say, if any. */
    address() {
      const partner = this.talkPartner;
      if (!partner) return null;
      // The first look at the ready transmitter makes the ship change the subject.
      if (partner.anchor === 'sender') {
        this.session.store.inspect(this.location, fixture.circuit.interaction);
        return null;
      }
      this.recordCue({ action: 'talk', room: this.location, speaker: partner.speaker });
      if (partner.speaker === 'flick') return this.flickLine();
      const talk = storyTalkOf(fixture, this.facts);
      if (!talk) return null;
      const { id, dialogue } = talk;
      // Once everything has been answered, only the usual line is left. Before the watering Ranke repeats what the bloom needs.
      if (!repliesLeft(dialogue, this.conversations[id])) return dialogue.nodes.questions.line?.lineId ?? reactions.dryPlant;
      this.openTalk(talk);
      return null;
    },
    openTalk({ id, dialogue }) {
      this.conversation = { id, key: ++this.conversationKey, story: true, effect: null, dialogue: this.withWayOut(dialogue) };
    },
    /** Without a reply that simply leaves, the way out is a plain button. What the player says about the reply is awaited. */
    withWayOut(dialogue) {
      const leaves = dialogue.nodes.questions.choices.some(({ next, effect, hidden }) => next === null && !effect && !hidden);
      return { ...dialogue, closeLabel: dialogue.opens === 'reply' || leaves ? null : this.deckUi.endTalk };
    },
    /** Pip and the player read the ship's drafts on the desk and wonder who wrote them. */
    readDrafts() {
      const { store } = this.session;
      store.select(null);
      store.inspect(this.location, 'drafts');
    },
    discuss() { this.openTalk(storyTalkOf(fixture, this.facts)); },
    /** Flick repeats what matters now. */
    flickLine() {
      const { circuit, recipe, transfer } = fixture;
      // The first time Flick explains the empty mount, it counts as looked at. Otherwise the player would hear it all twice.
      if (!this.facts.prismKnown && !this.facts.used(circuit.room).includes(circuit.interaction) && !this.facts.carries(recipe.output)) {
        this.session.store.inspect(this.location, circuit.interaction);
        return null;
      }
      if (this.facts.sent) return reactions.flickDone;
      if (this.senderDone) return reactions.flickReady;
      if (this.facts.used(circuit.room).includes(circuit.interaction)) return reactions.flickPanel;
      if (this.facts.carries(recipe.output)) return fixture.dialogue.refs.shown.flick[recipe.output][0];
      return this.facts.carries(transfer.target) ? reactions.flickMountPrism : reactions.flickMount;
    },
    finishBeatLine(source) {
      if (!this.beat) return;
      const { id, line } = this.beat;
      const { store } = this.session;
      const before = this.save.inventory;
      if (!store.advanceBeat(id, line)) return;
      for (const { id: itemId, room } of this.save.inventory.filter(entry => !before.includes(entry))) {
        const { sourceSpeakerId } = fixture.lowerDeck.events[id].grants.find(grant => grant.itemId === itemId);
        this.caseFlights.push({ itemId, sourceSpeakerId, room, source, shown: false, landed: false });
      }
    },
    takeLift() {
      this.travel(() => {
        if (!this.session.store.takeLift()) return;
        this.closeup = false;
        this.recordCue({ action: 'lift', room: null, to: this.upper ? 'upper' : 'lower' });
      });
    },
    /** The camera of a scene and where its speaker is, for the part of the picture that is visible. */
    stage(view = { left: 0, top: 0, width: 1, height: 1 }) {
      const { tail, ...camera } = shot(view, places[this.cameraFigure], places[this.speakingFigure]);
      return { tail, transform: transformOf(camera), zoom: camera.zoom };
    },
    /** The figure that joins beside the card because the speaker has none in the scene. */
    guestOf(speaker) { return this.residents[speaker] ? null : guests[speaker] ?? null; },
    asset(path) { return repaintedItems[path] ?? paintedItems[path] ?? withBase('/missions/' + fixture.mission.id + '/' + path); },
    releaseOnMiss(event) {
      const { store } = this.session;
      if (this.conversing || !store.state.selected || event.target.closest('.tool-case, .scene-inspect, .pip-companion, .lift-spot, .ship-talk, .show-target')) return;
      store.select(null);
      // A missed combination must not collect the item underneath the pointer.
      if (event.target.closest('.glimmer-scene') && !event.target.closest('button')) event.stopPropagation();
    },
    findTool(item) {
      if (!this.session.store.arrival({ type: 'find', item })) return;
      if (this.toolHint?.id === item) this.toolHint = null;
      this.recordCue({ action: 'find', room: vestibule, item });
    },
    skipTools() {
      this.remarks = [];
      for (const { id } of this.session.arrival.tools) this.findTool(id);
    },
    /** A thing whose order still waits flies to the list as a whole. */
    orderSlot(id) {
      const { orders } = this.$refs;
      return (orders?.querySelector(`[data-order="${id}"]`) ?? orders)?.getBoundingClientRect();
    },
    /** For Register's closing log. Kept next to the save: the story does not depend on it. */
    count(key) {
      if (!this.counts) return;
      this.counts = { ...this.counts, [key]: this.counts[key] + 1 };
      this.persist();
    },
    countMiss() { if (!this.conversing) this.count('misses'); },
    hintTool() {
      if (this.toolCharge < 1) return;
      const id = this.toolOrders.find(({ sorted }) => !sorted)?.id;
      if (!id) return;
      this.toolHint = { id, level: this.toolHint?.id === id ? Math.min(this.toolHint.level + 1, HINT_LEVELS - 1) : 0 };
      this.count('hints');
      this.now = this.toolHintAt = Date.now();
      clearInterval(this.clock);
      this.clock = setInterval(() => {
        this.now = Date.now();
        if (this.toolCharge === 1) clearInterval(this.clock);
      }, 100);
      this.recordCue({ action: 'hint', room: vestibule });
    },
    enterCorridor(hatchway) {
      this.travel(() => {
        if (!this.session.store.arrival({ type: 'enter' })) return;
        this.recordCue({ action: 'enter', room: corridor });
      }, hatchway);
    },
    returnToVestibule() {
      this.travel(() => {
        if (this.upper || !this.session.store.arrival({ type: 'return' })) return;
        this.recordCue({ action: 'enter', room: vestibule });
      });
    },
    finishHallLine() {
      if (this.arrivalLine) {
        const { phase, line } = this.arrival;
        const source = this.cellInPicture && this.$refs.airlock?.cellRect();
        if (source) this.caseFlights.push({ itemId: cell, room: vestibule, source, shown: false, landed: false });
        if (this.session.store.arrival({ type: 'advance', phase, line }) && phase === 'intro' && this.showTools) {
          this.recordCue({ action: 'search', room: vestibule });
        }
      } else if (this.hallBeat) this.finishBeatLine();
      else this.remarks = this.remarks.slice(1);
    },
    /** What someone says about the item in the player's hand. It is kept and goes back to the case. */
    show(speaker) {
      const { store } = this.session;
      const item = store.state.selected;
      store.select(null);
      this.recordCue({ action: 'show', room: this.storyRoom, item, speaker });
      // At the lift Pip has an idea what the lodestone is good for.
      if (speaker === 'pip' && item === grille.needs && this.facts.liftInspected && this.keyTrapped) return [reactions.pipLodestoneAfterInspection];
      const answers = fixture.dialogue.refs.shown[speaker];
      return answers[item] ?? answers.default;
    },
    /** Speak remarks one after the other in a room. */
    remarkIn(view, [line, ...rest]) {
      if (line) view.say(line, { onEnd: () => this.remarkIn(view, rest) });
    },
    /** Two items which do nothing together: their own remark first, then a different one for each further attempt. */
    mismatch(first, second) {
      if (isWinding(fixture, first, second)) return reactions.beetleEarly;
      this.count('mismatches');
      const { pairs, retry } = fixture.dialogue.refs.case;
      const line = pairs[`${first}:${second}`];
      if (line && !this.mismatches.tried.includes(line)) {
        this.mismatches.tried.push(line);
        return line;
      }
      return retry[this.mismatches.repeats++ % retry.length];
    },
    /** Without an item only the airlock asks for this; everywhere else Pip gives a hint. */
    pipReaction() {
      const { store } = this.session;
      const item = store.state.selected;
      const { unpowered, registered } = fixture.arrival.reactions;
      if (!item) {
        return [this.arrival.phase === 'carry' ? fixture.arrival.sequences.found.at(-1) : registered];
      }
      if (this.inVestibule && store.arrival({ type: 'install', item })) {
        this.recordCue({ action: 'use', room: vestibule, interaction: scanner, item });
        return [];
      }
      if (this.registered) return this.show('pip');
      store.select(null);
      return [unpowered];
    },
    talkToPip() { this.remarks = this.pipReaction(); },
    askShip() {
      if (!this.story || this.upper || this.inVestibule || this.conversing) return;
      if (this.heldItem) {
        this.remarks = this.show('ship');
        return;
      }
      this.recordCue({ action: 'talk-ship', room: corridor });
      this.conversation = {
        id: 'arrival-questions', key: ++this.conversationKey,
        dialogue: { ...this.withWayOut(this.shipQuestions), scene: 'hall' },
      };
    },
    /** Pip sums up, names what is open and asks what to help with. */
    askPip() {
      if (this.conversing || !this.pipTalk) return;
      const { success, dialogue } = this.pipTalk;
      this.conversation = { id: PIP_TALK, key: ++this.conversationKey, dialogue, advised: false };
      this.pipTold = success;
    },
    recordReply(choice) {
      // Every reply to Pip gets a tip. The closing log counts how often the player came for advice, not each tip.
      if (this.conversation?.id === PIP_TALK && !this.conversation.advised) {
        this.conversation.advised = true;
        this.count('hints');
      }
      if (!this.conversation?.story && this.conversation?.id !== 'arrival-questions') return;
      this.conversation.effect = choice.effect;
      this.recordCue({ action: 'choose-reply', room: this.storyRoom ?? corridor, choice: choice.id });
      this.session.onDialogue?.({ ...fixture.dialogue.lines[choice.labelId], id: choice.labelId }, {}, 'text');
    },
    confirmStart(step = 'start') {
      this.step = step;
      this.$refs.confirm.showModal();
    },
    speakingDoor(id) { return this.encounter === 'door' && id === fixture.goal.room; },
    speakerName(id) {
      return fixture.mission.cast[id].name[this.lang];
    },
    /** Address the example's character; the conversation continues where it was left. */
    converse(id = this.encounter) {
      if (this.conversation || this.caseFlight || !dialogues[id]) return;
      const dialogue = dialogues[id];
      if (dialogue.handoverId && !this.session.store.canOfferHandover(dialogue.handoverId)) return;
      this.conversation = { id, dialogue, key: ++this.conversationKey };
    },
    progress(id, saved) {
      if (id === PIP_TALK) return;
      this.conversations = { ...this.conversations, [id]: saved };
      this.persist();
    },
    completeHandover({ eventId, lineId, saved, source }) {
      if (this.conversation?.dialogue.handoverId !== eventId) return null;
      // The store's synchronous save watcher now sees completed dialogue and inventory together.
      this.conversations = { ...this.conversations, [this.conversation.id]: saved };
      if (this.session.store.completeHandover(eventId, lineId)) {
        const { itemId, sourceSpeakerId, room } = fixture.dialogue.handovers[eventId];
        this.caseFlights.push({ itemId, sourceSpeakerId, room, source, shown: false, landed: false });
        return true;
      }
      this.persist();
      return null;
    },
    endConversation() {
      if (!this.conversation) return;
      const { effect, dialogue } = this.conversation;
      this.conversation = null;
      if (dialogue.scene !== this.location) return;
      if (effect === 'search') this.session.store.search();
      const { beats } = fixture.lowerDeck;
      if (Object.hasOwn(beats, effect ?? '')) this.session.store.playBeat(beats[effect]);
    },
    /** Continue an example from its own preview key. A missing or unreadable entry starts afresh. */
    resumeEncounter() {
      let raw;
      try { raw = window.localStorage.getItem(encounterKey); }
      catch { this.storageFailed = true; }
      if (!raw) return false;
      try {
        const data = JSON.parse(raw);
        const { store } = restore(fixture, revision, data.run, this.example.handoverId);
        this.session.store = store;
        this.session.rooms = store.rooms;
        this.conversations = savedConversations(data.conversations);
        this.playing = true;
        return true;
      } catch { return false; }
    },
    /** Build the example's run through legal game actions, in memory only. */
    startEncounter(talk) {
      this.begin(exampleRun(fixture, this.encounter));
      this.persist();
      if (talk) this.converse();
    },
    /** Repeat the recorded run up to the passage. A failure leaves the launcher and every saved run as they are. */
    startPassage() {
      try { this.begin(openPassage(fixture, passages.events, passage)); }
      catch (error) {
        console.error(error);
        this.playing = false;
        this.passageProblem = 'failed';
      }
    },
    /** Put a prepared run on screen. Settings of the current one carry over. */
    begin(store) {
      store.state.settings = this.session.store.state.settings;
      this.runId++;
      this.session.store = store;
      this.session.rooms = store.rooms;
      this.remarks = [];
      this.mismatches = { tried: [], repeats: 0 };
      this.counts = newCounts();
      this.pipTold = null;
      this.closeup = false;
      this.toolHint = this.toolHintAt = null;
      this.conversations = {};
      this.conversation = null;
      this.caseFlights = [];
      this.playing = true;
    },
    restart() {
      if (!this.example.handoverId) return this.startEncounter(true);
      if (!this.canReplayHandover || this.caseFlight) return;
      this.endConversation();
      this.conversations = {};
      this.persist();
      this.converse();
    },
    persist() {
      if (recording || passage || !this.playing) return;
      try {
        const run = snapshot(this.session.store, revision, this.lang, this.encounter ? undefined : this.conversations,
          this.save.story.heard.includes(fixture.lowerDeck.beats.farewell), Date.now(), this.counts);
        if (this.encounter) window.localStorage.setItem(encounterKey, JSON.stringify({ run, conversations: this.conversations }));
        else {
          this.run = run;
          window.localStorage.setItem(storageKey, run);
        }
        this.storageFailed = false;
      } catch { this.storageFailed = true; }
    },
    resume() {
      this.shelf = false;
      this.session.store = this.saved.store;
      this.session.rooms = this.saved.store.rooms;
      this.remarks = [];
      // A lift scene that was interrupted goes on in front of the lift.
      this.closeup = Boolean(this.saved.store.state.save.story?.playing?.id.startsWith('lift.'));
      this.conversation = null;
      this.conversations = savedConversations(this.saved.conversations);
      this.counts = this.saved.counts;
      this.pipTold = null;
      this.playing = true;
      this.persist();
    },
    start() {
      if (this.$refs.confirm.open) this.$refs.confirm.close();
      try {
        const store = checkpoint(fixture, this.step === 'start' ? 'arrival' : this.step);
        if (recording) recordSession(store, this.recordCue);
        this.recordCue({ action: 'start', room: null, checkpoint: this.step });
        if (this.step === 'start') this.recordCue({ action: 'enter', room: vestibule });
        this.invalid = '';
        this.begin(store);
        this.persist();
      } catch (error) {
        this.invalid = [revision, this.step, error.message].join(' · ');
      }
    },
    shelfUi(key, values) { return t(this.lang, key, values); },
    /** The game stops as if it was left, and goes on from there afterwards. */
    openShelf() {
      this.interrupted = this.playing;
      this.loaded = null;
      if (this.playing) this.exit();
      this.shelf = true;
    },
    closeShelf() {
      this.forgetArrival();
      if (this.interrupted) this.resume();
      this.shelf = false;
    },
    /** A link from another device opens the saves. It stays in the address until the player has decided. */
    receive() {
      if (recording || passage || encounter) return;
      this.arrivingCode = findCode(window.location.hash);
      if (this.arrivingCode && !this.shelf) this.openShelf();
    },
    forgetArrival() {
      this.arrivingCode = null;
      if (findCode(window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    },
    /** Make another run the automatic save. The player's settings and the page's language stay. */
    adopt(run) {
      const { settings } = (this.saved?.store ?? this.session.store).state;
      const saved = restore(fixture, revision, run);
      saved.store.state.settings = settings;
      this.saved = saved;
      this.lang = this.pageLang ?? saved.lang;
      this.run = run;
      this.invalid = '';
      this.mismatches = { tried: [], repeats: 0 };
      try {
        window.localStorage.setItem(storageKey, run);
        this.storageFailed = false;
      } catch { this.storageFailed = true; }
    },
    /** `before`: the run that was going on, and what was kept as the previous one until then. */
    loadRun(run, before) {
      this.adopt(run);
      this.resume();
      this.loaded = { at: Date.now(), before };
    },
    undoLoad({ run, previous } = this.loaded.before) {
      this.openShelf();
      this.adopt(run);
      changeSlots(window.localStorage, this.slotsKey, () => ({ previous }));
    },
    exit() {
      this.caseFlights = [];
      this.playing = false;
      this.saved = { store: this.session.store, lang: this.lang, conversations: this.conversations, counts: this.counts };
    },
  },
};
</script>

<style scoped>
.passage-problem a { text-decoration: underline; text-underline-offset: .2em; }
.launch { background: linear-gradient(#071a24a8, #071a24d9), url('./corridor.svg') center / cover; }
/* The painted lift itself is the button; its label hangs below it. */
.lift {
  position: absolute; top: 24%; left: 46.2%; width: 8.4%; height: 26.4%; transform: translateX(-50%);
  font-size: 1.45cqw; cursor: pointer; border: 2px solid transparent; border-radius: .8em;
}
.lift.upstairs { top: 50.4%; left: 40.4%; width: 7.2%; height: 20.2%; }
.lift:hover, .lift:focus-visible { border-color: #ffdc97; background: #ffe2a01f; outline: none; }
.lift svg {
  position: absolute; top: 46%; left: 50%; width: 2em; height: 2em; transform: translate(-50%, -50%);
  color: #96f6dd; filter: drop-shadow(0 0 .3em #06201f);
}
.lift span {
  position: absolute; left: 50%; top: calc(100% + .45em); transform: translateX(-50%); width: max-content;
  padding: .3em .65em; color: #ffe2a6; background: #112833f2; border: 1px solid #ccac7a; border-radius: .55em;
  font-size: clamp(.74rem, 1.4cqw, 1rem); font-weight: 700; line-height: 1.15;
}
.lift.out-of-service span { left: 32%; max-width: 9.5em; display: flex; align-items: center; gap: .4em; text-align: left; text-wrap: balance; }
.lift.out-of-service svg { position: static; flex: none; transform: none; width: 1.15em; height: 1.15em; color: #f0a07f; }
.ship-station { font-size: clamp(.74rem, 1.4cqw, 1rem); }
/* The nook with the speaking horn is the button; its label lies on the bench. */
.ship-talk {
  position: absolute; left: 52.2%; top: 26%; width: 17%; height: 31%; display: flex; align-items: end; justify-content: center;
  color: #f9db9e; line-height: 1.1; border-radius: 1em; cursor: pointer;
}
.ship-talk span {
  display: flex; align-items: center; gap: .5em; max-width: 100%; min-height: 2.4em; padding: .3em .65em; text-align: left; text-wrap: balance;
  background: #112833f2; border: 1px solid #ccac7a; border-radius: .6em;
}
.ship-talk:hover span, .ship-talk:focus-visible span { background: #31555a; }
.ship-talk:focus-visible { outline: 2px solid #ffdc97; }
.ship-talk svg { width: 1.2em; flex: none; }
.vestibule-return {
  position: absolute; left: 3%; bottom: 3%; display: flex; align-items: center; gap: .45em;
  min-height: 44px; padding: .3em .65em; color: #cfe7df; background: #102630ed;
  border: 1px solid #54777b; border-radius: .55em; font-size: clamp(.74rem, 1.4cqw, 1rem);
}
.vestibule-return svg { width: 1.15em; }
.ship-objectives {
  position: absolute; left: 50%; bottom: 3%; transform: translateX(-50%); display: grid; gap: .25em; width: max-content; max-width: 100%; text-align: left;
  padding: .4em .65em; background: #102630ed; border: 1px solid #54777b; border-radius: .55em;
  color: #f5ead0; line-height: 1.2;
}
.ship-objectives li { display: flex; align-items: center; gap: .45em; }
.ship-objectives li > span { width: .43em; height: .43em; flex: none; border: 1px solid #dfb375; border-radius: 50%; }
.ship-objectives .complete { background: #a2edc8; border-color: #a2edc8; }
.hall-flight { grid-area: 1 / 1; }
.beside { grid-template: minmax(0, 1fr) / auto minmax(0, 1fr); }
.beside > * { grid-area: 1 / 2; }
.beside > .briefing { grid-area: 1 / 1; }
.list-tools {
  flex: 1; align-self: center; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: .3em; font-size: .9em; line-height: 1.18;
}
.list-tools li {
  display: grid; place-items: center; min-height: 44px; padding: .3em .8em; text-align: center; text-wrap: balance;
  font-weight: 700; color: var(--slip-ink); background: var(--slip-paper); box-shadow: var(--slip-shadow);
  border: 1px solid var(--slip-edge); border-radius: .65em; overflow-wrap: anywhere;
}
.list-tools .sorted { color: #a9c5be; background: #0c2129; box-shadow: none; font-weight: 500; text-decoration: line-through; border-color: transparent; }
@media (prefers-reduced-motion: no-preference) {
  .list-tools .next-order { animation: next-tool .35s ease-out both; }
}
@keyframes next-tool { from { opacity: 0; transform: translateY(.4em); } }

.encounter-bar {
  display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: .4rem;
  padding: .15rem clamp(.35rem, 2vw, 1.25rem); border-bottom: 1px solid #816647; background: #142a33; color: #fff3da;
}
.encounter-title { text-align: center; line-height: 1.15; }
.encounter-title h1 { font-family: var(--theme-font-display); font-size: clamp(1rem, 2vw, 1.3rem); color: #ffdf9f; }
.encounter-title p { font-size: .75rem; color: #9fc4c0; }
.encounter-action {
  display: inline-flex; align-items: center; gap: .4em; min-height: 44px; padding-inline: .5em; border-radius: .4em;
  justify-self: start; text-align: left; font-size: .9rem; line-height: 1.2; color: #c1e0df; cursor: pointer;
}
.encounter-action:last-child { justify-self: end; }
.encounter-action:hover { background: #254852; color: #fff4d8; }
.encounter-action:disabled { opacity: .5; cursor: default; }
.encounter-action svg { width: 1.15em; height: 1.15em; flex: none; }
.encounter-action:focus-visible { outline: 2px solid #ffe2a0; outline-offset: -2px; }
/* The test skip button keeps the right corner. */
.passage-bar { grid-template-columns: auto minmax(0, 1fr) auto; padding-right: 3.2rem; }
.passage-bar h1 { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: clamp(.9rem, 1.6vw, 1.1rem); }
.passage-bar .encounter-title p { font-size: .85rem; color: #d4e8e4; }
.passage-bar b { color: #ffdf9f; }
.speaking-door { cursor: default; }
.speaking-door:has(.door-target:hover) :deep(.shape), .speaking-door:has(.door-target:focus-visible) :deep(.shape) { fill: #ffe2a024; stroke: #ffdc97; filter: drop-shadow(0 0 .5cqw #ffbe62); }
.door-target { position: absolute; inset: 0; min-width: 44px; min-height: 44px; outline: none; cursor: pointer; pointer-events: auto; }
.talk {
  position: absolute; top: 45%; left: 50%; transform: translate(-50%, -50%);
  display: flex; align-items: center; gap: .35em; min-height: 44px; padding: .25em .65em;
  border: 1px solid #cba674; border-radius: 2em; color: #fff0c6; background: #132d36;
  box-shadow: 0 0 1.4rem #86e7d75e; font-size: clamp(.85rem, 1.55cqw, 1.1rem); font-weight: 700; white-space: nowrap;
}
.talk { cursor: pointer; pointer-events: auto; z-index: 1; }
.is-open .talk { top: 13%; }
.talk:hover, .talk:focus-visible { background: #2e5459; outline: 2px solid #ffdc97; outline-offset: 2px; }
.talk svg { width: 1.15em; height: 1.15em; }
.open-passage { position: absolute; inset: 0; opacity: 0; background: url('./corridor/core-door-open.webp') center / 100% 100%; }
.is-open .open-passage { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .open-passage { transition: opacity 550ms ease-out; }
}
</style>
