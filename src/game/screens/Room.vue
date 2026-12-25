<template>
  <section class="absolute inset-0 flex" :class="side ? 'flex-row' : 'flex-col'">
    <!-- The scene at its full size (engine/layout.js); the bar sits directly at its bottom or right edge. -->
    <!-- Scene column: the picture centred; any leftover space glows in the picture's edge colours instead of black. -->
    <div class="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-bg">
    <AmbientLight :src="sceneSmall" :width="layout.sceneW" :height="layout.sceneH" :shades="shades" />
    <div v-if="!ready && (slow || failed)" class="room-opening" :role="failed ? 'alert' : 'status'">
      <strong>{{ roomName }}</strong>
      <p>{{ failed ? sessionText.loadError : sessionText.opening }}</p>
      <button v-if="failed" type="button" @click="prepareScene">{{ sessionText.retry }}</button>
    </div>
    <div :key="attempt" class="relative shrink-0 overflow-hidden" :style="sceneStyle" :inert="!ready"
      :class="{ invisible: !ready }">
    <!-- The full picture; when the layout crops item-free edges (instead of black margins), it is shifted inside the view. -->
    <div ref="scene" class="glimmer-scene absolute left-0" :style="imageStyle"
      :class="{ 'cursor-crosshair': selectedInv }" :inert="Boolean(story)" role="application" :aria-label="game.ui('game.scene')"
      @pointerdown="pointerType = $event.pointerType" @click="onSceneClick">
      <img ref="background" :src="alternate || sceneSmall" :srcset="alternate ? null : `${sceneSmall} 1376w, ${sceneLarge} 2752w`" :sizes="`${layout.imgW ?? layout.sceneW}px`" :alt="roomName"
        class="absolute inset-0 h-full w-full select-none" draggable="false" />
      <!-- Decor painted again by an isolated session: part of the picture, below every patch, transparent elsewhere. -->
      <img v-if="decor" :src="decor" alt="" draggable="false" class="room-decor pointer-events-none absolute inset-0 h-full w-full" />
      <img v-for="it in patchItems" :key="'p-' + it.id" :src="itemAsset(it.id, 'patch.webp')" :data-item="it.id" alt="" draggable="false"
        class="glimmer-patch pointer-events-none absolute" :class="{ on: isFound(it.id) || it.id === receivedHandoverItem }" :style="boxStyle(it.patch)" />
      <!-- Painted objects that this visit must not show yet: their place is patched over from the start. -->
      <img v-for="it in hiddenItems" :key="'h-' + it.id" :src="itemAsset(it.id, 'patch.webp')" :data-item="it.id" alt="" draggable="false"
        class="glimmer-patch on pointer-events-none absolute" :style="boxStyle(it.patch)" />
      <!-- Painted light over the picture and its patches, supplied per room by an isolated session. -->
      <component v-if="light" :is="light" />
      <!-- A sign that the room has changed since its last search, supplied by an isolated session: a picture of the whole scene,
        transparent where nothing changed. Targets painted into it (`sign`) have their patches on top and go with it. -->
      <Transition name="glimmer-fade">
        <div v-if="changeSign" class="pointer-events-none absolute inset-0">
          <img :src="changeSign" alt="" draggable="false" class="room-change absolute inset-0 h-full w-full" />
          <img v-for="it in signItems" :key="'s-' + it.id" :src="itemAsset(it.id, 'patch.webp')" :data-item="it.id" alt="" draggable="false"
            class="glimmer-patch absolute" :class="{ on: isFound(it.id) }" :style="boxStyle(it.patch)" />
        </div>
      </Transition>
      <!-- Painted states of the devices: a cover slides open, a hatch gives way to what is behind it. -->
      <template v-for="{ id, covered, closed, open } in devices" :key="'d-' + id">
        <div v-if="closed" class="glimmer-cover pointer-events-none absolute overflow-hidden" :class="{ 'glimmer-shutter': covered }" :style="boxStyle(closed.box)">
          <img :src="closed.src" alt="" class="h-full w-full" draggable="false" />
        </div>
        <img v-if="open" :src="open.src" alt="" class="glimmer-hatch pointer-events-none absolute max-w-none" :class="{ on: !covered }" :style="boxStyle(open.box)" draggable="false" />
      </template>
      <div v-if="room.searchFirst && !searching && !targetSpot" v-for="spot in availableSpots" :key="spot.id"
        class="glimmer-uncovered spot-mark pointer-events-none absolute" :style="boxStyle(spot.bbox)" aria-hidden="true"><SpotShape :spot="spot" /></div>
      <template v-if="game.roomSession && !searching">
        <button v-if="room.exitBox" type="button" class="scene-door" :style="boxStyle(room.exitBox)"
          :aria-label="sessionText.back" @click.stop="travel(() => store.leave())">
          <SpotShape :spot="{ bbox: room.exitBox, shape: room.exitShape }" />
          <span><DoorOpen aria-hidden="true" />{{ sessionText.back }}</span>
        </button>
        <button v-for="spot in room.covered" :key="'search-' + spot.id" type="button" class="scene-search"
          :style="boxStyle(spot.bbox)" :aria-label="sessionText.openSearch" @click.stop="beginSearch">
          <SpotShape :spot="spot" />
          <span><Search aria-hidden="true" /></span>
        </button>
        <button v-for="spot in room.interactions" :key="'inspect-' + spot.id" type="button" class="scene-inspect"
          :style="boxStyle(spot.bbox)" :aria-label="used.includes(spot.id) ? sessionText.openConsole : sessionText.look" @click.stop="interact(spot)"><SpotShape :spot="spot" /></button>
      </template>
      <template v-if="game.roomSession && searching">
        <button v-for="spot in sockets" :key="spot.id" type="button" class="scene-inspect lens-socket"
          :class="{ powered: store.state.save.circuit?.result, 'spot-mark': !store.state.save.circuit?.result && !targetSpot }" :style="boxStyle(spot.bbox)"
          :aria-label="used.includes(spot.id) ? sessionText.circuitTitle : sessionText.mount" @click.stop="interact(spot)">
          <SpotShape :spot="spot" />
        </button>
      </template>
      <!-- A used interaction spot stays lit (e.g. the lantern bloom brightening a dark corner). -->
      <!-- Using an item frees another one: it lifts and shimmers, so the change is visible in the picture. -->
      <img v-if="revealItem && !light" :key="'r-' + revealItem.id" :src="itemAsset(revealItem.id, 'sprite.webp')" alt="" draggable="false"
        class="glimmer-reveal pointer-events-none absolute" :style="boxStyle(revealItem.bbox)" />
      <div v-for="sp in litSpots" :key="'l-' + sp.id" class="glimmer-light pointer-events-none absolute" :style="boxStyle(sp.bbox)"></div>
      <template v-if="game.roomSession">
        <div v-for="part in installed" :key="'part-' + part.id" class="installed-part pointer-events-none absolute" :style="boxStyle(part.box)">
          <img :src="part.src" :alt="game.itemName(part.needs)" class="h-full w-full" />
        </div>
      </template>
      <!-- The spot where the selected inventory item belongs. -->
      <div v-if="targetSpot && !(game.roomSession && targetSpot.unlocks)" :key="'t-' + targetSpot.id" class="glimmer-target spot-mark pointer-events-none absolute" :style="boxStyle(targetSpot.bbox)"><SpotShape :spot="targetSpot" /></div>
      <div v-if="hint" :key="hint.key + hint.level" class="glimmer-hint pointer-events-none absolute rounded-full" :class="'l' + hint.level" :style="hintStyle"></div>
      <div v-for="m in misses" :key="m.id" class="glimmer-miss pointer-events-none absolute" :style="{ left: m.x * 100 + '%', top: m.y * 100 + '%' }"></div>
    </div>
      <Toast :message="toast" />
      <Transition name="glimmer-fade">
        <!-- Click-through: the bubble never blocks items underneath; it closes by itself. -->
        <div v-if="bubble && !bubble.inline" class="room-line speech-place">
          <SpeechCard :speaker="bubble.speaker" :cues="bubble.cues" :active="bubble.active" />
        </div>
      </Transition>
      <!-- Lines before and after the search: the room is already there, the search waits. -->
      <StoryLines v-if="story" :key="story.key" :line-ids="story.data.lines" @done="$emit('story-done')" />
      <!-- Optional layer over the scene supplied by an isolated room session (never by the linear game). -->
      <component v-if="game.roomSession?.overlay" :is="game.roomSession.overlay" />
    </div>

    </div>
    <!-- Bar: controls · helper · items · inventory (below the scene: one row; beside it: a column that may scroll). -->
    <!-- Side bar on the left (the menu sits where reading starts); only the item list scrolls, the rest stays put. -->
    <component v-if="game.roomSession" :is="game.roomSession.toolbar" ref="tools" @settings="$emit('settings')" />
    <div v-else class="glimmer-bar relative z-10 flex min-h-0 min-w-0 shrink-0 overflow-hidden bg-bg" :style="barStyle"
      :class="side ? 'order-first flex-col gap-[.9em] border-r border-line p-[.9em]' : 'items-stretch gap-[1em] border-t border-line px-[1em] py-[.6em]'">
      <div class="flex shrink-0 gap-[.6em]" :class="side ? 'order-first flex-col' : 'order-last flex-col justify-center'">
        <div class="flex gap-[.35em]" :class="side ? '' : 'justify-end'">
          <GameButton v-if="showMenu" variant="bar" :label="game.ui('game.menu')" @click="$emit('menu')"><Menu class="h-[1.25em] w-[1.25em]" aria-hidden="true" /></GameButton>
          <GameButton variant="bar" :label="game.ui('game.settings')" @click="$emit('settings')"><Settings class="h-[1.25em] w-[1.25em]" aria-hidden="true" /></GameButton>
          <GameButton v-if="game.fullscreenAvailable" variant="bar" :label="game.ui(game.fullscreen ? 'game.fullscreenExit' : 'game.fullscreen')" @click="game.toggleFullscreen()">
            <component :is="game.fullscreen ? 'Minimize' : 'Maximize'" class="h-[1.25em] w-[1.25em]" aria-hidden="true" />
          </GameButton>
        </div>
        <div class="grid min-w-0" :class="side ? 'text-left' : 'text-right'">
          <p class="text-[.8em] leading-tight text-muted" :class="side ? '' : 'line-clamp-2 max-w-[9.5em] justify-self-end'" :title="roomName">{{ roomName }}</p>
          <p class="whitespace-nowrap"><span class="font-display text-[1.6em] font-bold leading-none tabular-nums">{{ found.length }}/{{ room.items.length }}</span>
            <span class="ml-[.3em] text-[.8em] text-muted">{{ game.ui('game.found') }}</span></p>
        </div>
      </div>
      <HintHelper v-if="game.helper" class="shrink-0" :class="[side ? '' : 'w-[18em]', { resting: story }]" :inert="Boolean(story)" :vertical="side" :name="game.helper.name" :image="game.helper.image"
        :bark="bark" :target="hintTargetText" :charge="charge" @ask="askHint" />
      <ItemList ref="list" :class="[side ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : 'min-w-0 flex-1 overflow-x-auto', { resting: story }]" :inert="Boolean(story)" :column="side" :items="listItems" :selected="selectedItem" :hinted="hintedItem" @select="selectedItem = $event" />
      <Inventory v-if="inventory.length" class="shrink-0" :class="{ resting: story }" :inert="Boolean(story)" :column="side" :entries="inventory" :selected="selectedInv" @select="selectInventory" />
    </div>
  </section>
</template>

<script>
import { findHit, maskHit } from '../../engine/hitTest.js';
import { hintCircle, hintTarget, helperCharge, DEFAULT_COOLDOWN_MS } from '../../engine/hints.js';
import { flyToSlot } from '../flyToSlot.js';
import { collectableItems, isCollectable, lockingInteraction, openInteractions, interactionOutcome, roomComplete } from '../../engine/progress.js';
import { inOutline } from '../../engine/outline.js';
import { wordCues } from '../../engine/subtitles.js';
import { revealWords, speakLine } from '../speech.js';
import { Search, DoorOpen, Menu, Settings, Maximize, Minimize } from 'lucide-vue-next';
import GameButton from '../ui/GameButton.vue';
import HintHelper from '../ui/HintHelper.vue';
import ItemList from '../ui/ItemList.vue';
import Inventory from '../ui/Inventory.vue';
import SpeechCard from '../ui/SpeechCard.vue';
import StoryLines from '../ui/StoryLines.vue';
import Toast from '../ui/Toast.vue';
import AmbientLight from '../ui/AmbientLight.vue';
import SpotShape from '../ui/SpotShape.vue';

const TOLERANCE = { mouse: 10, pen: 12, touch: 18 };
const MISS_BURST = { count: 5, windowMs: 4000 };

/** Mask PNG → single-channel bitmap for engine/hitTest.js (once per item). */
function loadMask(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
        const data = new Uint8Array(c.width * c.height);
        for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
        resolve({ w: c.width, h: c.height, data });
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Fallback when a mask is missing: the bounding box as a coarse mask. */
function boxMask(bbox, scene, scale = 8) {
  const w = Math.ceil(scene.width / scale), h = Math.ceil(scene.height / scale);
  const data = new Uint8Array(w * h);
  const [x0, y0, x1, y1] = bbox.map((v) => Math.floor(v / scale));
  for (let y = y0; y <= Math.min(y1, h - 1); y++) data.fill(255, y * w + x0, y * w + Math.min(x1, w - 1) + 1);
  return { w, h, data };
}

/** The hidden-object scene: find items, use inventory items on interaction spots, ask the helper. */
export default {
  name: 'Room',
  components: { AmbientLight, GameButton, HintHelper, ItemList, Inventory, SpeechCard, SpotShape, StoryLines, Toast, Search, DoorOpen, Menu, Settings, Maximize, Minimize },
  // An isolated session can show a change of place as a transition; on its own the place simply changes.
  inject: { game: 'game', travel: { default: () => (change) => change() } },
  provide() { return { roomView: this }; },
  props: {
    room: { type: Object, required: true },
    index: { type: Number, required: true },
    autoComplete: { type: Boolean, default: true },
    showMenu: { type: Boolean, default: true },
    /** Story lines before or after the search: `{ key, data }`. The search rests while they run. */
    story: { type: Object, default: null },
  },
  emits: ['complete', 'story-done', 'menu', 'settings'],
  data() {
    return {
      ready: !this.game.roomSession, slow: false, failed: false, attempt: 0, alternate: null,
      /** Set by a room's painted light (`light`): what darkens the picture, so the ambient light matches. */
      shades: [], masks: {}, selectedItem: null, linearSelection: null, hint: null, lastHintAt: null, now: Date.now(),
      bark: '', toast: '', revealed: null, misses: [], bubble: null, pointerType: 'mouse', completing: false,
    };
  },
  computed: {
    searching() { return !this.game.roomSession || this.store.state.save.searching; },
    selectedInv: {
      get() { return this.game.roomSession ? this.store.state.selected : this.linearSelection; },
      set(id) {
        if (this.game.roomSession) this.store.select(id);
        else this.linearSelection = id;
      },
    },
    sessionText() { return this.game.roomSession?.ui[this.game.lang]; },
    store() { return this.game.store; },
    layout() { return this.game.layout; },
    side() { return this.layout.mode === 'side'; },
    sceneStyle() { return { width: `${this.layout.sceneW}px`, height: `${this.layout.sceneH}px` }; },
    barStyle() { return this.side ? { width: `${this.layout.barW}px` } : { height: `${this.layout.barH}px` }; },
    imageStyle() {
      const l = this.layout;
      return { width: `${l.imgW ?? l.sceneW}px`, height: `${l.imgH ?? l.sceneH}px`, top: `${-(l.offsetY ?? 0)}px`, left: `${-(l.offsetX ?? 0)}px` };
    },
    /** The item the helper points at (highlighted in the list), or null for an interaction spot. */
    hintedItem() { return this.hint?.key.startsWith('item:') ? this.hint.key.slice(5) : null; },
    hintTargetDialogue() {
      if (!this.hint) return null;
      const spot = this.game.roomSession?.dialogue.refs.hint;
      const target = this.hintedItem ?? this.availableSpots.find(i => `int:${i.id}` === this.hint.key)?.needs;
      if (!target) return null;
      const values = { name: this.game.helper?.name ?? '', item: this.game.itemName(target) };
      return {
        values,
        line: spot ? this.game.line(this.hintedItem ? spot.item : spot.spot, values) : null,
      };
    },
    /** "Pip is looking for: Monocle", shown with the hint until it is solved. */
    hintTargetText() {
      const hint = this.hintTargetDialogue;
      if (!hint) return '';
      return hint.line?.text ?? this.game.ui(this.hintedItem ? 'game.hintTarget' : 'game.hintSpot', hint.values);
    },
    found() { return this.store.found(this.room.id); },
    used() { return this.store.used(this.room.id); },
    patchItems() { return [...this.room.items, ...(this.room.handoverItem ? [this.room.handoverItem] : [])].filter(it => !it.sign); },
    /** Targets painted into the sign of change: they exist only while it shows. */
    signItems() { return this.room.items.filter(it => it.sign); },
    hiddenItems() { return (this.room.hidden ?? []).filter(it => !it.sign); },
    receivedHandoverItem() {
      const item = this.room.handoverItem;
      if (!item) return null;
      const { inventory, consumed } = this.store.state.save;
      return [...inventory, ...consumed].some(entry => entry.id === item.id && entry.room === this.room.id) ? item.id : null;
    },
    /** The room's spots with a painted device, supplied by an isolated session: `{ closed, open, installed }`. */
    devices() {
      const { covered = [], interactions = [] } = this.room;
      return [...covered, ...interactions].filter(({ id }) => this.game.roomSession?.devices?.[id])
        .map(({ id, needs }) => ({ id, needs, covered: covered.some(spot => spot.id === id), ...this.game.roomSession.devices[id] }));
    },
    installed() {
      return this.devices.filter(({ id, installed }) => installed && this.used.includes(id))
        .map(({ id, needs, installed }) => ({ id, needs, ...installed }));
    },
    /** Open interaction spot in this room that needs the selected inventory item. */
    targetSpot() {
      if (!this.selectedInv) return null;
      return (this.room.interactions ?? []).find((i) => i.needs === this.selectedInv && !this.used.includes(i.id)) ?? null;
    },
    revealItem() {
      if (!this.revealed || this.isFound(this.revealed)) return null;
      return this.room.items.find((it) => it.id === this.revealed) ?? null;
    },
    sockets() { return this.room.interactions?.filter(spot => spot.circuit) ?? []; },
    availableSpots() { return openInteractions(this.room, this.used); },
    light() { return this.game.roomSession?.lights?.[this.room.id] ?? null; },
    changeSign() { return this.game.roomSession?.signs?.[this.room.change] ?? null; },
    decor() { return this.game.roomSession?.decor?.[this.room.id] ?? null; },
    /** Used spots that need a drawn light; a room with painted light shows its own. */
    litSpots() { return this.light ? [] : (this.room.interactions ?? []).filter((i) => this.used.includes(i.id)); },
    roomName() { return this.game.roomName(this.room.id); },
    sceneSmall() { return this.game.asset(`rooms/${this.room.id}/scene-1376.webp`); },
    sceneLarge() { return this.game.asset(`rooms/${this.room.id}/scene.webp`); },
    size() { return { w: this.room.scene.width, h: this.room.scene.height }; },
    charge() { return helperCharge(this.now, this.lastHintAt, DEFAULT_COOLDOWN_MS); },
    listItems() {
      return (this.room.targets ?? this.room.items).map((it) => ({
        id: it.id, name: this.game.itemName(it.id), found: this.isFound(it.id), key: it.key,
        icon: this.itemAsset(it.id, 'icon.webp'),
      }));
    },
    inventory() {
      return this.store.state.save.inventory.map((e) => ({
        id: e.id, name: this.game.itemName(e.id), icon: this.game.roomSession?.icons?.[e.id] ?? this.game.asset(`rooms/${e.room}/items/${e.id}/icon.webp`),
      }));
    },
    hintStyle() {
      const c = this.hint.circle, ar = this.size.w / this.size.h;
      return { left: `${(c.x - c.r) * 100}%`, top: `${(c.y - c.r * ar) * 100}%`, width: `${c.r * 200}%`, height: `${c.r * ar * 200}%` };
    },
  },
  watch: {
    /** A later search can begin while the room is on screen. */
    'room.items'(items) {
      if (!this.ready) return;
      for (const { id } of items) if (!this.masks[id]) loadMask(this.itemAsset(id, 'mask.png')).then((mask) => { if (mask) this.masks[id] = mask; });
    },
    story(story) {
      if (!story) return;
      this.closeBubble();
      this.hint = null;
      this.showToast('', 0);
    },
  },
  async mounted() {
    this.bark = this.game.pick(this.game.text.helper?.idle);
    this.clock = setInterval(() => { this.now = Date.now(); }, 100);
    this.missTimes = [];
    this.missTimers = new Set();
    this.flyers = new Set();
    if (this.game.roomSession) return this.prepareScene();
    // Masks load in parallel; until one is there, its box stands in.
    await Promise.all(this.room.items.map(async (it) => {
      const m = await loadMask(this.itemAsset(it.id, 'mask.png'));
      this.masks[it.id] = m ?? boxMask(it.bbox, this.room.scene);
    }));
    this.checkComplete();
  },
  beforeUnmount() {
    this.cancelLoad?.();
    clearInterval(this.clock);
    clearTimeout(this.toastTimer);
    clearTimeout(this.revealTimer);
    clearTimeout(this.completeTimer);
    this.closeBubble();
    for (const timer of this.missTimers) clearTimeout(timer);
    for (const flyer of this.flyers) flyer.cancel();
  },
  methods: {
    async prepareScene() {
      this.cancelLoad?.();
      this.failed = this.slow = false;
      this.alternate = null;
      let stopped = false;
      const notice = setTimeout(() => { this.slow = true; }, 400);
      let timeout;
      this.cancelLoad = () => {
        stopped = true;
        clearTimeout(notice);
        clearTimeout(timeout);
      };
      // The ambient light is decorative. Decode the actual responsive image, patches
      // and installed parts before enabling the room or marking its dialogue as heard.
      for (let pass = 0; pass < 2; pass++) {
        if (pass || this.attempt) this.attempt++;
        await this.$nextTick();
        if (stopped) return;
        const background = this.$refs.background;
        const parts = this.devices.filter(device => device.installed).map(({ installed }) => Object.assign(new Image(), { src: installed.src }));
        const layers = [...this.$refs.scene.querySelectorAll('img'), ...parts];
        const masks = this.room.items.map(it => loadMask(this.itemAsset(it.id, 'mask.png')));
        try {
          const [loaded] = await Promise.race([
            Promise.all([Promise.all(masks), ...layers.map(image => image.decode())]),
            new Promise((_, reject) => { timeout = setTimeout(reject, 15000); }),
          ]);
          if (stopped) return;
          if (loaded.some(mask => !mask)) throw new Error('Missing hit mask');
          this.room.items.forEach((item, index) => { this.masks[item.id] = loaded[index]; });
          this.ready = true;
          break;
        } catch {
          if (stopped) return;
          if (pass) this.failed = true;
          else if (!background.naturalWidth) {
            this.alternate = background.currentSrc === new URL(this.sceneLarge, document.baseURI).href
              ? this.sceneSmall : this.sceneLarge;
          }
        } finally {
          clearTimeout(timeout);
        }
      }
      clearTimeout(notice);
    },
    itemAsset(id, file) { return this.game.asset(`rooms/${this.room.id}/items/${id}/${file}`); },
    isFound(id) { return this.found.includes(id); },
    boxStyle([x0, y0, x1, y1]) {
      const { w, h } = this.size;
      return { left: `${(x0 / w) * 100}%`, top: `${(y0 / h) * 100}%`, width: `${((x1 - x0 + 1) / w) * 100}%`, height: `${((y1 - y0 + 1) / h) * 100}%` };
    },
    sceneItems() {
      return this.room.items.map((it) => ({ id: it.id, mask: this.masks[it.id] ?? boxMask(it.bbox, this.room.scene) }));
    },
    inBox(bbox, fx, fy, tolScenePx) {
      const x = fx * this.size.w, y = fy * this.size.h, [x0, y0, x1, y1] = bbox;
      return x >= x0 - tolScenePx && x <= x1 + tolScenePx && y >= y0 - tolScenePx && y <= y1 + tolScenePx;
    },
    onSpot({ bbox, shape }, fx, fy, tolScenePx) {
      return shape ? inOutline(shape, fx * this.size.w, fy * this.size.h, tolScenePx) : this.inBox(bbox, fx, fy, tolScenePx);
    },

    beginSearch() {
      this.closeBubble();
      this.selectedInv = null;
      this.showToast('', 0);
      this.store.search();
    },
    onSceneClick(e) {
      if (this.completing) return;
      const remark = Boolean(this.bubble);
      if (remark) this.closeBubble();
      const rect = this.$refs.scene.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / rect.width, fy = (e.clientY - rect.top) / rect.height;
      if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return;
      const tol = TOLERANCE[this.pointerType] ?? TOLERANCE.mouse;
      const tolScenePx = tol * (this.size.w / rect.width);

      if (!this.searching) return;
      // 1. A collectable item.
      const open = new Set(collectableItems(this.room, this.found, this.used));
      const candidates = this.sceneItems().filter((it) => open.has(it.id));
      const hit = findHit(candidates, new Set(), fx, fy, { toleranceScreenPx: tol, sceneWidthPx: rect.width });
      if (hit) { this.collect(hit.id, rect); return; }

      if (this.room.covered?.some((spot) => this.onSpot(spot, fx, fy, tolScenePx))) {
        const spot = this.room.covered.find(({ lineCovered }) => lineCovered);
        if (spot) this.interact(spot);
        else this.showToast(this.room.covered.some(({ circuit }) => circuit) ? this.sessionText.clearBench : this.sessionText.blocked, 3200);
        return;
      }

      // 2. An interaction spot.
      const spot = (this.room.interactions ?? []).find((i) => this.onSpot(i, fx, fy, tolScenePx));
      if (spot) { this.interact(spot); return; }

      // 3. An item that is still locked behind an interaction.
      const locked = this.sceneItems().find((it) => !this.isFound(it.id) && !isCollectable(this.room, it.id, this.used) && maskHit(it.mask, fx, fy, 0));
      if (locked) { this.say(lockingInteraction(this.room, locked.id).lineWithout); return; }

      // Once everything is found a click is no longer a wrong guess.
      if (!this.listItems.some(({ found }) => !found)) return;
      this.miss(fx, fy);
      // A click that also closes a remark may only have been meant for that.
      if (!remark) this.game.roomSession?.onMiss?.();
    },

    collect(id, rect) {
      const item = this.room.items.find((it) => it.id === id);
      const previous = this.game.roomSession && this.store.state.save.inventory;
      if (this.store.markFound(this.room.id, item) === false) return;
      this.game.audio?.sfx('found');
      this.flyToList(item, rect);
      if (previous && this.store.state.save.inventory.length > previous.length) {
        this.$refs.tools.award(this.store.state.save.inventory.slice(previous.length));
      }
      this.$refs.tools?.remark(id);
      if (this.hint?.key === `item:${id}`) this.hint = null;
      if (this.selectedItem === id) this.selectedItem = null;
      this.showToast(this.game.ui('game.foundToast'));
      if (Math.random() < 0.5) this.bark = this.game.pick(this.game.text.helper?.found);
      this.checkComplete();
    },

    interact(spot) {
      // The search comes first here. Someone says so, or a scene does.
      if (this.room.covered?.some(({ id }) => id === spot.id)) {
        this.selectedInv = null;
        this.store.inspect?.(this.room.id, spot.id);
        if (!this.store.state.save.story?.playing) this.say(spot.lineCovered);
        return;
      }
      if (this.game.roomSession && this.selectedInv && this.selectedInv !== spot.needs) {
        const refs = this.game.roomSession.dialogue.refs;
        const line = refs.mismatch[this.selectedInv + ':' + spot.id]
          ?? spot.lineWrong;
        this.selectedInv = null;
        this.showToast('', 0);
        this.say(line);
        return;
      }
      const outcome = interactionOutcome(spot, this.used, this.selectedInv);
      if (outcome === 'use') {
        if (this.store.useInteraction(this.room.id, spot, this.selectedInv) === false) return;
        this.selectedInv = null;
        this.showToast('', 0);
        if (spot.unlocks) {
          this.revealed = spot.unlocks;
          clearTimeout(this.revealTimer);
          this.revealTimer = setTimeout(() => { this.revealed = null; }, 7000);
        }
        this.game.audio?.sfx('use');
        if (this.hint?.key === `int:${spot.id}`) this.hint = null;
        if (spot.lineDone) this.say(spot.lineDone);
        this.checkComplete();
      } else {
        if (outcome === 'without' || spot.circuit) this.store.inspect?.(this.room.id, spot.id);
        // The first look can start a story scene, which then speaks instead.
        if (this.game.roomSession && this.store.state.save.story?.playing) return;
        if (this.game.roomSession && spot.circuit) {
          if (outcome === 'done') this.$refs.tools.openCircuit();
          else {
            const carries = id => this.inventory.some(entry => entry.id === id);
            // A part of what is missing may be in the case already.
            const [, known] = Object.entries(spot.lineOwning ?? {}).find(([id]) => carries(id)) ?? [];
            this.say(carries(spot.needs) ? spot.lineReady : known ?? spot.lineWithout);
          }
          return;
        }
        if (this.game.roomSession && spot.unlocks) {
          if (outcome === 'done') return;
          this.say(spot.lineWithout);
          return;
        }
        if (this.game.roomSession?.goal.interaction === spot.id) {
          this.closeBubble();
          this.$refs.tools.openConsole(spot);
          return;
        }
        this.say(outcome === 'done' ? spot.lineDone : spot.lineWithout);
      }
    },

    selectInventory(id) {
      this.selectedInv = id;
      if (!id) return;
      if (this.game.roomSession) {
        this.showToast('', 0);
        return;
      }
      const name = this.game.itemName(id);
      // Show where it belongs: the matching spot in this room glows; otherwise say it is needed elsewhere.
      this.showToast(this.game.ui(this.targetSpot ? 'game.inventoryHere' : 'game.inventoryLater', { name }), 3200);
    },

    miss(fx, fy) {
      const id = Math.random();
      this.misses.push({ id, x: fx, y: fy });
      const timer = setTimeout(() => {
        this.missTimers.delete(timer);
        this.misses = this.misses.filter((m) => m.id !== id);
      }, 600);
      this.missTimers.add(timer);
      // Many quick misses: a gentle nudge by the helper, no penalty.
      const now = Date.now();
      this.missTimes = [...this.missTimes.filter((t) => now - t < MISS_BURST.windowMs), now];
      if (this.missTimes.length >= MISS_BURST.count) {
        this.missTimes = [];
        this.bark = this.game.pick(this.game.text.helper?.idle);
      }
    },

    askHint() {
      if (this.charge < 1 || this.completing) return;
      const ids = collectableItems(this.room, this.found, this.used);
      const targetId = hintTarget(ids, new Set(), this.selectedItem);
      let key, box;
      if (targetId) {
        key = `item:${targetId}`;
        box = this.room.items.find((it) => it.id === targetId).bbox;
      } else {
        const spot = openInteractions(this.room, this.used)[0];
        if (!spot) return;
        key = `int:${spot.id}`;
        box = spot.bbox;
      }
      const level = this.hint?.key === key ? Math.min(this.hint.level + 1, 2) : 0;
      this.hint = { key, level, circle: hintCircle(box, this.size, level) };
      this.lastHintAt = Date.now();
      this.now = this.lastHintAt;
      this.bark = this.game.pick(this.game.text.helper?.hint?.[level]);
      this.game.audio?.sfx('hint');
      const session = this.game.roomSession;
      session?.onCue?.({ action: 'hint', room: this.room.id, target: key, level });
      const hint = this.hintTargetDialogue;
      if (hint?.line) session.onDialogue?.(hint.line, hint.values, 'text');
    },

    async say(lineId, { inline = false, onEnd, values } = {}) {
      const line = this.game.line(lineId, values);
      if (!line) return;
      const hasVoice = line.voiced ?? Boolean(this.game.mission?.voices?.includes(this.game.lang));
      this.closeBubble();
      const token = (this.bubbleToken = (this.bubbleToken ?? 0) + 1);
      this.bubble = { inline, lineId, speaker: line.speaker, cues: wordCues(line.text, []), active: Infinity, quiet: false };
      this.game.roomSession?.onDialogue?.(line, values);
      this.game.audio?.hold('bubble');
      const lightUp = (index, quiet = false) => { if (token === this.bubbleToken && this.bubble) Object.assign(this.bubble, { active: index, quiet }); };
      const speech = await speakLine({
        base: this.game.base, lang: this.game.lang, lineId, text: line.text, audio: this.game.audio,
        hasVoice,
        isCurrent: () => token === this.bubbleToken && document.visibilityState !== 'hidden',
        onTick: lightUp,
      });
      if (token !== this.bubbleToken) { speech.stop(); return; }
      this.bubbleSpeech = speech;
      if (this.bubble) this.bubble.cues = speech.cues;
      if (this.game.roomSession && !speech.voiced && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.bubbleReveal = revealWords(speech.cues.map(({ text }) => text), lightUp);
      } else this.bubbleReveal = null;
      this.bubbleTimer = setTimeout(() => {
        if (token !== this.bubbleToken) return;
        this.closeBubble();
        onEnd?.();
      }, Math.max(speech.durationMs, this.bubbleReveal?.stayMs ?? 0) + 600);
    },
    closeBubble() {
      this.bubbleReveal?.stop();
      clearTimeout(this.bubbleTimer);
      this.bubbleSpeech?.stop();
      if (this.bubble) this.game.audio?.stopVoice();
      this.bubbleSpeech = null;
      this.bubbleToken = (this.bubbleToken ?? 0) + 1;
      this.bubble = null;
      this.game.audio?.hold('bubble', false);
    },

    showToast(msg, ms = 1300) {
      this.toast = msg;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { this.toast = ''; }, ms);
    },

    /** Sprite flies from the scene to its slot in the list. */
    flyToList(item, rect) {
      const target = this.game.roomSession
        ? this.$refs.tools?.listSlot(item.id)
        : this.$refs.list?.slotRect(item.id);
      const k = rect.width / this.size.w;
      // A find whose picture shows more than the room does (a figure half hidden in a drawer) starts from its own box.
      const [x0, y0, x1, y1] = item.flight ?? item.bbox;
      const img = document.createElement('img');
      img.src = this.itemAsset(item.id, 'sprite.webp');
      img.alt = '';
      flyToSlot(img, { left: rect.left + x0 * k, top: rect.top + y0 * k, width: (x1 - x0 + 1) * k, height: (y1 - y0 + 1) * k }, target, this.flyers);
    },

    checkComplete() {
      if (!this.autoComplete || this.story || this.completing || !roomComplete(this.room, this.found, this.used)) return;
      this.completing = true;
      this.hint = null;
      this.completeTimer = setTimeout(() => {
        this.game.audio?.sfx('solved');
        this.showToast(this.game.ui('game.roomDone'), 2000);
        this.completeTimer = setTimeout(() => this.$emit('complete'), 2200);
      }, 900);
    },
  },
};
</script>

<style>
.glimmer-cover:not(.glimmer-shutter) img { transform: translateY(101%); }
.glimmer-hatch { clip-path: inset(100% 0 0); }
.glimmer-hatch.on { clip-path: inset(0); }
@media (prefers-reduced-motion: no-preference) {
  .glimmer-cover img { transition: transform 1.1s cubic-bezier(.6, 0, .3, 1) .25s; }
  .glimmer-hatch { transition: clip-path 1.1s cubic-bezier(.6, 0, .3, 1) .25s; }
  .glimmer-uncovered, .lens-socket.spot-mark > .spot-shape { animation: glimmer-target 2.4s ease-in-out infinite; }
}
.glimmer-target { animation: glimmer-target 1.4s ease-in-out infinite; }
@keyframes glimmer-target { 50% { opacity: .45; } }
/* The list, inventory and helper wait while story lines run. */
.glimmer-bar .resting { opacity: .45; }
/* Warm light over a used interaction spot; screen blending brightens dark areas, fades in once. */
.glimmer-light { background: radial-gradient(ellipse at center, color-mix(in srgb, var(--c-glow) 55%, transparent), transparent 70%); mix-blend-mode: screen; animation: glimmer-light-in 1.6s ease-out both; }
@keyframes glimmer-light-in { from { opacity: 0; } to { opacity: 1; } }
.glimmer-reveal { animation: glimmer-reveal-kf 1.75s ease-in-out 4 both; }
@keyframes glimmer-reveal-kf {
  0%, 100% { transform: translateY(0); filter: drop-shadow(0 0 .2em color-mix(in srgb, var(--c-glow) 50%, transparent)); }
  50% { transform: translateY(-4%); filter: drop-shadow(0 0 1em var(--c-glow)) brightness(1.25); }
}
@media (prefers-reduced-motion: reduce) { .glimmer-reveal { animation: none; filter: drop-shadow(0 0 .8em var(--c-glow)); } }
.glimmer-patch { opacity: 0; transition: opacity .6s ease-out; }
.glimmer-patch.on { opacity: 1; }
.glimmer-hint {
  border: 2px solid var(--c-accent);
  box-shadow: 0 0 2em color-mix(in srgb, var(--c-accent) 75%, transparent), inset 0 0 2em color-mix(in srgb, var(--c-accent) 35%, transparent);
  animation: glimmer-hint-in .45s ease-out, glimmer-hint-pulse 1.4s ease-in-out .45s infinite;
}
.glimmer-hint.l0 { background: radial-gradient(closest-side, color-mix(in srgb, var(--c-accent) 10%, transparent), transparent); }
.glimmer-hint.l2 { border-width: 3px; }
@keyframes glimmer-hint-in { from { transform: scale(1.6); opacity: 0; } }
@keyframes glimmer-hint-pulse { 50% { transform: scale(1.06); opacity: .7; } }
.glimmer-miss { width: 2.2em; height: 2.2em; margin: -1.1em 0 0 -1.1em; border-radius: 50%; border: 2px solid rgb(255 255 255 / .8); animation: glimmer-miss .5s forwards; }
@keyframes glimmer-miss { to { transform: scale(1.8); opacity: 0; } }
.glimmer-flyer { position: fixed; z-index: 60; pointer-events: none; object-fit: contain; filter: drop-shadow(0 0 10px var(--c-glow, #F4BE58)); }
.glimmer-fade-enter-active, .glimmer-fade-leave-active { transition: opacity .25s; }
.glimmer-fade-enter-from, .glimmer-fade-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .glimmer-patch { transition: none; }
}
</style>
