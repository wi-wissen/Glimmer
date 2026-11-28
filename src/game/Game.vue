<template>
  <div class="glimmer-game grid h-full w-full place-items-center bg-black" :style="rootStyle">
    <p v-if="narrow" class="max-w-sm px-6 text-center text-white/80" role="status">{{ ui('game.narrow') }}</p>
    <div v-else ref="stage" class="glimmer-stage relative overflow-hidden bg-bg font-body text-ink" :style="stageStyle" :lang="lang">
      <div v-if="status === 'loading'" class="absolute inset-0 grid place-items-center text-muted" role="status">
        <p class="flex items-center gap-2"><svg class="spark glimmer-pulse text-accent"><use href="#spark" /></svg>{{ ui('game.loading') }}</p>
      </div>
      <div v-else-if="status === 'error'" class="absolute inset-0 grid place-items-center p-8 text-center" role="alert">
        <div class="grid gap-4 justify-items-center">
          <p>{{ ui('game.error') }}</p>
          <a class="btn btn-ghost" :href="homeUrl">{{ ui('game.back') }}</a>
        </div>
      </div>
      <template v-else>
        <MissionMap v-if="screen === 'map'" @start="start" @replay="replay" @restart="resetMission" @settings="settingsOpen = true" />
        <Cutscene v-else-if="screen === 'cutscene' && scene" :key="scene.key" :cutscene="scene.data" @done="onSceneDone" />
        <Room v-else-if="screen === 'room' && room" :key="room.id + '-' + (roomKey ?? 0)" :room="room" :index="roomIndex"
          @complete="continueRoom" @menu="screen = 'map'" @settings="settingsOpen = true" />
        <Minigame v-else-if="screen === 'minigame' && room" :key="'mg-' + room.id" :minigame="room.minigame" :background="`${base}rooms/${room.id}/scene-1376.webp`" @done="onMinigameDone" />
        <Epilogue v-else-if="screen === 'epilogue'" @replay="playOutro" @map="screen = 'map'" />
        <div v-else class="absolute inset-0 grid place-items-center text-muted" role="status">
          <svg class="spark glimmer-pulse text-accent"><use href="#spark" /></svg>
        </div>
      </template>
      <SettingsDialog :open="settingsOpen" @close="settingsOpen = false" />
    </div>
  </div>
</template>

<script>
import { themeStyle, bunnyFontUrl } from '../engine/theme.js';
import { missionStep, currentRoomIndex, roomStep, afterRoom } from '../engine/progress.js';
import { t, localizedPath } from '../i18n/index.js';
import { roomLayout, stageLayout } from '../engine/layout.js';
import { createStore } from './store.js';
import { createAudioPlayer } from './audioPlayer.js';
import MissionMap from './screens/MissionMap.vue';
import Cutscene from './screens/Cutscene.vue';
import Room from './screens/Room.vue';
import Minigame from './screens/Minigame.vue';
import Epilogue from './screens/Epilogue.vue';
import SettingsDialog from './ui/SettingsDialog.vue';

const NARROW_PX = 600;
/** Fallback label while a text is missing: "pocket-watch" → "Pocket watch". */
const humanize = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');

async function fetchJson(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/**
 * Root of the game island: loads mission and texts, applies the mission theme, owns the screen flow
 * (map → intro → rooms → outro → epilogue). Child screens reach shared things through inject: ['game'].
 */
export default {
  name: 'Game',
  components: { MissionMap, Cutscene, Room, Minigame, Epilogue, SettingsDialog },
  provide() { return { game: this }; },
  props: { missionId: { type: String, required: true }, lang: { type: String, required: true } },
  data() {
    return {
      status: 'loading', roomKey: 0, replaying: false, mission: null, text: null, store: null, audio: null,
      screen: 'map', scene: null, sceneCount: 0, room: null, roomIndex: 0, settingsOpen: false, narrow: false,
      win: { w: 1280, h: 720, coarse: false }, fullscreen: false,
      fullscreenAvailable: false,
    };
  },
  computed: {
    base() { return `/missions/${this.missionId}/`; },
    homeUrl() { return localizedPath(this.lang, '/'); },
    rootStyle() {
      if (!this.mission) return '';
      // The manifest has no "raised" colour: derive it from surface and text so it fits light and dark themes.
      return `${themeStyle(this.mission.theme)}; --c-raised: color-mix(in srgb, var(--c-surface) 84%, var(--c-text))`;
    },
    /** Room screen: scene + bar, as large as the window allows (engine/layout.js). Other screens: 16:9. */
    layout() {
      const { w, h, coarse } = this.win;
      return this.screen === 'room' ? roomLayout(w, h, { coarse, crop: this.roomCrop }) : { mode: 'stage', ...stageLayout(w, h) };
    },
    /** Item-free margin at each edge of the scene (minus a safety margin): may be cut off instead of black margins. */
    roomCrop() {
      const r = this.room;
      if (!r?.items?.length) return {};
      const boxes = [...r.items.map((i) => i.bbox), ...(r.interactions ?? []).map((i) => i.bbox)];
      const { width: W, height: H } = r.scene, m = 0.03;
      return {
        top: Math.max(0, Math.min(...boxes.map((b) => b[1])) / H - m),
        bottom: Math.max(0, 1 - Math.max(...boxes.map((b) => b[3])) / H - m),
        left: Math.max(0, Math.min(...boxes.map((b) => b[0])) / W - m),
        right: Math.max(0, 1 - Math.max(...boxes.map((b) => b[2])) / W - m),
      };
    },
    stageStyle() {
      const l = this.layout;
      return { width: `${l.stageW}px`, height: `${l.stageH}px`, fontSize: `${l.fontPx}px` };
    },
    helper() {
      const h = this.mission?.helper;
      return h ? { name: h.name[this.lang] ?? h.name.en, image: this.asset(h.image) } : null;
    },
  },
  async mounted() {
    this.onResize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.fullscreenAvailable = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);
    window.addEventListener('pointerdown', this.unlockAudio, { once: false, capture: true });
    window.addEventListener('keydown', this.unlockAudio, { capture: true });
    try {
      const [mission, text] = await Promise.all([
        fetchJson(`${this.base}mission.json`),
        fetchJson(`${this.base}text/${this.lang}.json`),
      ]);
      this.mission = mission;
      this.text = text;
      this.loadFonts(mission.theme?.fonts);
      this.store = createStore(this.missionId);
      this.audio = createAudioPlayer({ base: this.base, tracks: mission.music?.tracks ?? [], getSettings: () => this.store.state.settings });
      this.status = 'ready';
      this.preloadScenes();
    } catch (e) {
      console.error(e);
      this.status = 'error';
    }
  },
  beforeUnmount() {
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
    window.removeEventListener('pointerdown', this.unlockAudio, { capture: true });
    window.removeEventListener('keydown', this.unlockAudio, { capture: true });
    this.audio?.destroy();
  },
  methods: {
    /** Cutscene backgrounds load in the background, so a scene never starts on an empty backdrop. */
    preloadScenes() {
      const load = () => {
        for (const c of Object.values(this.mission.cutscenes ?? {})) { const img = new Image(); img.src = this.asset(c.background); }
      };
      if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 3000 }); else setTimeout(load, 1000);
    },
    ui(key, vars) { return t(this.lang, key, vars); },
    asset(path) { return `${this.base}${path}`; },
    line(id) { return this.text?.lines?.[id] ?? null; },
    speakerName(id) { const c = this.mission?.cast?.[id]; return c ? (c.name[this.lang] ?? c.name.en) : ''; },
    itemName(id) { return this.text?.items?.[id] ?? humanize(id); },
    roomName(id) { return this.text?.rooms?.[id] ?? humanize(id); },
    pick(list) { return list?.length ? list[Math.floor(Math.random() * list.length)] : ''; },
    onResize() {
      this.narrow = window.innerWidth < NARROW_PX;
      this.win = { w: window.innerWidth, h: window.innerHeight, coarse: Boolean(window.matchMedia?.('(pointer: coarse)').matches) };
    },
    onFullscreenChange() { this.fullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement); },
    /** Fullscreen API with the webkit fallback (iPad); a refusal by the browser changes nothing. */
    async toggleFullscreen() {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.());
        } else {
          const el = document.documentElement;
          await (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.());
        }
      } catch (e) {
        console.warn('Fullscreen not available', e);
      }
      this.onFullscreenChange();
    },
    unlockAudio() {
      if (!this.audio || this.audio.unlocked) return;
      this.audio.unlock();
    },
    loadFonts(fonts) {
      const url = bunnyFontUrl(fonts);
      if (!url || document.querySelector(`link[data-glimmer-font="${this.missionId}"]`)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.dataset.glimmerFont = this.missionId;
      document.head.appendChild(link);
    },

    // ---- Flow ----
    start() {
      this.replaying = false;
      const s = missionStep(this.store.state.save, this.mission);
      if (s.step === 'intro') this.playScene(this.mission.intro, () => this.enterRoom(currentRoomIndex(this.store.state.save, this.mission) ?? 0));
      else if (s.step === 'outro') this.screen = 'epilogue';
      else this.enterRoom(s.index);
    },
    async enterRoom(index) {
      const id = this.mission.rooms[index];
      if (!id) { this.playOutro(); return; }
      this.screen = 'loading';
      try {
        this.room = await fetchJson(`${this.base}rooms/${id}/room.json`);
        this.roomIndex = index;
        this.continueRoom();
      } catch (e) {
        console.error(e);
        this.status = 'error';
      }
    },
    /** Decide what comes next inside the current room (see engine/progress.js roomStep). */
    continueRoom() {
      const r = this.room, s = this.store;
      const step = roomStep(r, { found: s.found(r.id), used: s.used(r.id), minigameDone: s.minigameDone(r.id), seen: s.state.save.seenScenes });
      if (step === 'enter') this.playScene(r.enter, () => { this.screen = 'room'; });
      else if (step === 'play') this.screen = 'room';
      else if (step === 'minigame') this.screen = 'minigame';
      else if (step === 'leave') this.playScene(r.leave, () => this.continueRoom());
      else {
        s.finishRoom(this.roomIndex);
        if (this.replaying) { this.replaying = false; this.screen = 'map'; return; }
        const next = afterRoom(this.mission, this.roomIndex);
        if (next.step === 'room') this.enterRoom(next.index);
        else this.playOutro();
      }
    },
    onMinigameDone() {
      this.store.finishMinigame(this.room.id);
      this.continueRoom();
    },
    playOutro() { this.playScene(this.mission.outro, () => { this.screen = 'epilogue'; }); },
    playScene(id, then) {
      const data = this.mission.cutscenes?.[id];
      if (!data) { this.store.markSeen(id); then(); return; }
      this.scene = { id, data, then, key: `${id}-${++this.sceneCount}` };
      this.screen = 'cutscene';
    },
    onSceneDone() {
      const { id, then } = this.scene;
      this.store.markSeen(id);
      this.scene = null;
      then();
    },
    /** Music and voices stop while the tab is hidden and continue when it is shown again. */
    onVisibility() {
      const hidden = document.visibilityState === 'hidden';
      this.audio?.hold('hidden', hidden);
      if (hidden) this.audio?.stopVoice();
    },
    /** Play room `index` again (a finished room from the map, or the current room from the start). */
    replay(index) {
      const id = this.mission.rooms[index];
      const finished = index < this.store.state.save.room;
      if (finished) this.store.replayRoom(id); else this.store.resetRoom(id);
      this.replaying = finished;
      this.enterRoom(index);
    },
    restartRoom() {
      if (!this.room) return;
      this.store.resetRoom(this.room.id);
      this.settingsOpen = false;
      this.roomKey = (this.roomKey ?? 0) + 1;
    },
    resetMission() {
      this.store.reset();
      this.settingsOpen = false;
      this.room = null;
      this.screen = 'map';
    },
  },
};
</script>

<style>
/* Stage size and font size come from engine/layout.js; all game sizes are in em of the stage font size. */
.glimmer-stage {
  line-height: 1.4;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.glimmer-stage button { cursor: pointer; }
.glimmer-stage button:disabled { cursor: default; }
@keyframes glimmer-pulse-kf { 0%, 100% { opacity: .4; transform: scale(.85); } 50% { opacity: 1; transform: scale(1.1); } }
.glimmer-pulse { animation: glimmer-pulse-kf 1.4s ease-in-out infinite; }
/* Tap targets of at least 44 px on touch screens. */
@media (pointer: coarse) {
  .glimmer-stage .tap { min-width: 44px; min-height: 44px; }
}
</style>
