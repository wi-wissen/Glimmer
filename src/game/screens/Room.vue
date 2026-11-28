<template>
  <section class="absolute inset-0 flex" :class="side ? 'flex-row' : 'flex-col'">
    <!-- The scene at its full size (engine/layout.js); the bar sits directly at its bottom or right edge. -->
    <!-- Scene column: the picture centred; any leftover space shows a blurred extension instead of black. -->
    <div class="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-black">
    <img :src="sceneSmall" alt="" aria-hidden="true" class="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" draggable="false" />
    <div class="relative shrink-0 overflow-hidden" :style="sceneStyle">
    <!-- The full picture; when the layout crops item-free edges (instead of black margins), it is shifted inside the view. -->
    <div ref="scene" class="glimmer-scene absolute left-0" :style="imageStyle"
      :class="{ 'cursor-crosshair': selectedInv }" role="application" :aria-label="game.ui('game.scene')"
      @pointerdown="pointerType = $event.pointerType" @click="onSceneClick">
      <img :src="sceneSmall" :srcset="`${sceneSmall} 1376w, ${sceneLarge} 2752w`" :sizes="`${layout.imgW ?? layout.sceneW}px`" :alt="roomName"
        class="absolute inset-0 h-full w-full select-none" draggable="false" />
      <img v-for="it in room.items" :key="'p-' + it.id" :src="itemAsset(it.id, 'patch.webp')" alt="" draggable="false"
        class="glimmer-patch pointer-events-none absolute" :class="{ on: isFound(it.id) }" :style="boxStyle(it.patch)" />
      <!-- A used interaction spot stays lit (e.g. the lantern bloom brightening a dark corner). -->
      <!-- Using an item frees another one: it lifts and shimmers, so the change is visible in the picture. -->
      <img v-if="revealItem" :key="'r-' + revealItem.id" :src="itemAsset(revealItem.id, 'sprite.webp')" alt="" draggable="false"
        class="glimmer-reveal pointer-events-none absolute" :style="boxStyle(revealItem.bbox)" />
      <div v-for="sp in litSpots" :key="'l-' + sp.id" class="glimmer-light pointer-events-none absolute" :style="boxStyle(sp.bbox)"></div>
      <!-- The spot where the selected inventory item belongs. -->
      <div v-if="targetSpot" :key="'t-' + targetSpot.id" class="glimmer-target pointer-events-none absolute" :style="boxStyle(targetSpot.bbox)"></div>
      <div v-if="hint" :key="hint.key + hint.level" class="glimmer-hint pointer-events-none absolute rounded-full" :class="'l' + hint.level" :style="hintStyle"></div>
      <div v-for="m in misses" :key="m.id" class="glimmer-miss pointer-events-none absolute" :style="{ left: m.x * 100 + '%', top: m.y * 100 + '%' }"></div>
    </div>
      <Toast :message="toast" />
      <Transition name="glimmer-fade">
        <!-- Click-through: the bubble never blocks items underneath; it closes by itself. -->
        <div v-if="bubble" class="pointer-events-none absolute inset-x-[10%] bottom-[1em] z-20 rounded-theme border border-line bg-bg/85 px-[1.4em] py-[1em] shadow-xl backdrop-blur-sm">
          <Subtitles :speaker="bubble.speaker" :cues="bubble.cues" :active="bubble.active" size="text-[1.15em]" />
        </div>
      </Transition>
    </div>

    </div>
    <!-- Bar: controls · helper · items · inventory (below the scene: one row; beside it: a column that may scroll). -->
    <!-- Side bar on the left (the menu sits where reading starts); only the item list scrolls, the rest stays put. -->
    <div class="glimmer-bar relative z-10 flex min-h-0 min-w-0 shrink-0 overflow-hidden bg-bg" :style="barStyle"
      :class="side ? 'order-first flex-col gap-[.9em] border-r border-line p-[.9em]' : 'items-stretch gap-[1em] border-t border-line px-[1em] py-[.6em]'">
      <div class="flex shrink-0 gap-[.6em]" :class="side ? 'order-first flex-col' : 'order-last flex-col justify-center'">
        <div class="flex gap-[.35em]" :class="side ? '' : 'justify-end'">
          <GameButton variant="bar" :label="game.ui('game.menu')" @click="$emit('menu')"><Menu class="h-[1.25em] w-[1.25em]" aria-hidden="true" /></GameButton>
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
      <HintHelper v-if="game.helper" class="shrink-0" :class="side ? '' : 'w-[18em]'" :vertical="side" :name="game.helper.name" :image="game.helper.image"
        :bark="bark" :target="hintTargetText" :charge="charge" @ask="askHint" />
      <ItemList ref="list" :class="side ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : 'min-w-0 flex-1 overflow-x-auto'" :column="side" :items="listItems" :selected="selectedItem" :hinted="hintedItem" @select="selectedItem = $event" />
      <Inventory v-if="inventory.length" class="shrink-0" :column="side" :entries="inventory" :selected="selectedInv" @select="selectInventory" />
    </div>
  </section>
</template>

<script>
import { findHit, maskHit } from '../../engine/hitTest.js';
import { hintCircle, hintTarget, helperCharge, DEFAULT_COOLDOWN_MS } from '../../engine/hints.js';
import { collectableItems, isCollectable, lockingInteraction, openInteractions, interactionOutcome, roomComplete } from '../../engine/progress.js';
import { wordCues } from '../../engine/subtitles.js';
import { speakLine } from '../speech.js';
import { Menu, Settings, Maximize, Minimize } from 'lucide-vue-next';
import GameButton from '../ui/GameButton.vue';
import HintHelper from '../ui/HintHelper.vue';
import ItemList from '../ui/ItemList.vue';
import Inventory from '../ui/Inventory.vue';
import Subtitles from '../ui/Subtitles.vue';
import Toast from '../ui/Toast.vue';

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
  components: { GameButton, HintHelper, ItemList, Inventory, Subtitles, Toast, Menu, Settings, Maximize, Minimize },
  inject: ['game'],
  props: { room: { type: Object, required: true }, index: { type: Number, required: true } },
  emits: ['complete', 'menu', 'settings'],
  data() {
    return {
      masks: {}, selectedItem: null, selectedInv: null, hint: null, lastHintAt: null, now: Date.now(),
      bark: '', toast: '', revealed: null, misses: [], bubble: null, pointerType: 'mouse', completing: false,
    };
  },
  computed: {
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
    /** "Pip is looking for: Monocle", shown with the hint until it is solved. */
    hintTargetText() {
      if (!this.hint) return '';
      const name = this.game.helper?.name ?? '';
      if (this.hintedItem) return this.game.ui('game.hintTarget', { name, item: this.game.itemName(this.hintedItem) });
      const spot = (this.room.interactions ?? []).find((i) => `int:${i.id}` === this.hint.key);
      return spot ? this.game.ui('game.hintSpot', { name, item: this.game.itemName(spot.needs) }) : '';
    },
    found() { return this.store.found(this.room.id); },
    used() { return this.store.used(this.room.id); },
    /** Open interaction spot in this room that needs the selected inventory item. */
    targetSpot() {
      if (!this.selectedInv) return null;
      return (this.room.interactions ?? []).find((i) => i.needs === this.selectedInv && !this.used.includes(i.id)) ?? null;
    },
    revealItem() {
      if (!this.revealed || this.isFound(this.revealed)) return null;
      return this.room.items.find((it) => it.id === this.revealed) ?? null;
    },
    litSpots() { return (this.room.interactions ?? []).filter((i) => this.used.includes(i.id)); },
    roomName() { return this.game.roomName(this.room.id); },
    sceneSmall() { return this.game.asset(`rooms/${this.room.id}/scene-1376.webp`); },
    sceneLarge() { return this.game.asset(`rooms/${this.room.id}/scene.webp`); },
    size() { return { w: this.room.scene.width, h: this.room.scene.height }; },
    charge() { return helperCharge(this.now, this.lastHintAt, DEFAULT_COOLDOWN_MS); },
    listItems() {
      return this.room.items.map((it) => ({
        id: it.id, name: this.game.itemName(it.id), found: this.isFound(it.id), key: it.key,
        icon: this.itemAsset(it.id, 'icon.webp'),
      }));
    },
    inventory() {
      return this.store.state.save.inventory.map((e) => ({
        id: e.id, name: this.game.itemName(e.id), icon: this.game.asset(`rooms/${e.room}/items/${e.id}/icon.webp`),
      }));
    },
    hintStyle() {
      const c = this.hint.circle, ar = this.size.w / this.size.h;
      return { left: `${(c.x - c.r) * 100}%`, top: `${(c.y - c.r * ar) * 100}%`, width: `${c.r * 200}%`, height: `${c.r * ar * 200}%` };
    },
  },
  async mounted() {
    this.bark = this.game.pick(this.game.text.helper?.idle);
    this.clock = setInterval(() => { this.now = Date.now(); }, 100);
    this.missTimes = [];
    // Masks load in parallel; until one is there, its box stands in.
    await Promise.all(this.room.items.map(async (it) => {
      const m = await loadMask(this.itemAsset(it.id, 'mask.png'));
      this.masks[it.id] = m ?? boxMask(it.bbox, this.room.scene);
    }));
    this.checkComplete();
  },
  beforeUnmount() {
    clearInterval(this.clock);
    clearTimeout(this.toastTimer);
    clearTimeout(this.revealTimer);
    clearTimeout(this.completeTimer);
    clearTimeout(this.bubbleTimer);
    this.bubbleSpeech?.stop();
    this.game.audio?.hold('bubble', false);
  },
  methods: {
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

    onSceneClick(e) {
      if (this.completing) return;
      if (this.bubble) this.closeBubble();
      const rect = this.$refs.scene.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / rect.width, fy = (e.clientY - rect.top) / rect.height;
      if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return;
      const tol = TOLERANCE[this.pointerType] ?? TOLERANCE.mouse;
      const tolScenePx = tol * (this.size.w / rect.width);

      // 1. A collectable item.
      const open = new Set(collectableItems(this.room, this.found, this.used));
      const candidates = this.sceneItems().filter((it) => open.has(it.id));
      const hit = findHit(candidates, new Set(), fx, fy, { toleranceScreenPx: tol, sceneWidthPx: rect.width });
      if (hit) { this.collect(hit.id, rect); return; }

      // 2. An interaction spot.
      const spot = (this.room.interactions ?? []).find((i) => this.inBox(i.bbox, fx, fy, tolScenePx));
      if (spot) { this.interact(spot); return; }

      // 3. An item that is still locked behind an interaction.
      const locked = this.sceneItems().find((it) => !this.isFound(it.id) && !isCollectable(this.room, it.id, this.used) && maskHit(it.mask, fx, fy, 0));
      if (locked) { this.say(lockingInteraction(this.room, locked.id).lineWithout); return; }

      this.miss(fx, fy);
    },

    collect(id, rect) {
      const item = this.room.items.find((it) => it.id === id);
      this.store.markFound(this.room.id, item);
      this.game.audio?.sfx('found');
      this.flyToList(item, rect);
      if (this.hint?.key === `item:${id}`) this.hint = null;
      if (this.selectedItem === id) this.selectedItem = null;
      this.showToast(this.game.ui('game.foundToast'));
      if (Math.random() < 0.5) this.bark = this.game.pick(this.game.text.helper?.found);
      this.checkComplete();
    },

    interact(spot) {
      const outcome = interactionOutcome(spot, this.used, this.selectedInv);
      if (outcome === 'use') {
        this.store.useInteraction(this.room.id, spot);
        this.selectedInv = null;
        this.showToast('', 0);
        if (spot.unlocks) {
          this.revealed = spot.unlocks;
          clearTimeout(this.revealTimer);
          this.revealTimer = setTimeout(() => { this.revealed = null; }, 7000);
        }
        this.game.audio?.sfx('use');
        if (this.hint?.key === `int:${spot.id}`) this.hint = null;
        this.say(spot.lineDone);
        this.checkComplete();
      } else {
        this.say(outcome === 'done' ? spot.lineDone : spot.lineWithout);
      }
    },

    selectInventory(id) {
      this.selectedInv = id;
      if (!id) return;
      const name = this.game.itemName(id);
      // Show where it belongs: the matching spot in this room glows; otherwise say it is needed elsewhere.
      this.showToast(this.game.ui(this.targetSpot ? 'game.inventoryHere' : 'game.inventoryLater', { name }), 3200);
    },

    miss(fx, fy) {
      const id = Math.random();
      this.misses.push({ id, x: fx, y: fy });
      setTimeout(() => { this.misses = this.misses.filter((m) => m.id !== id); }, 600);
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
    },

    async say(lineId) {
      const line = this.game.line(lineId);
      if (!line) return;
      this.closeBubble();
      const token = (this.bubbleToken = (this.bubbleToken ?? 0) + 1);
      this.bubble = { speaker: this.game.speakerName(line.speaker), cues: wordCues(line.text, []), active: Infinity };
      this.game.audio?.hold('bubble');
      const speech = await speakLine({
        base: this.game.base, lang: this.game.lang, lineId, text: line.text, audio: this.game.audio,
        hasVoice: Boolean(this.game.mission?.voices?.includes(this.game.lang)),
        onTick: (i) => { if (token === this.bubbleToken && this.bubble) this.bubble.active = i; },
      });
      if (token !== this.bubbleToken) { speech.stop(); return; }
      this.bubbleSpeech = speech;
      if (this.bubble) this.bubble.cues = speech.cues;
      this.bubbleTimer = setTimeout(() => { if (token === this.bubbleToken) this.closeBubble(); }, speech.durationMs + 600);
    },
    closeBubble() {
      clearTimeout(this.bubbleTimer);
      this.bubbleSpeech?.stop();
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

    /** Sprite flies from the scene to its slot in the list (skipped with reduced motion). */
    flyToList(item, rect) {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const target = this.$refs.list?.slotRect(item.id);
      if (!target) return;
      const k = rect.width / this.size.w;
      const [x0, y0, x1, y1] = item.bbox;
      const w = (x1 - x0 + 1) * k, h = (y1 - y0 + 1) * k;
      const img = document.createElement('img');
      img.src = this.itemAsset(item.id, 'sprite.webp');
      img.alt = '';
      img.className = 'glimmer-flyer';
      Object.assign(img.style, { left: `${rect.left + x0 * k}px`, top: `${rect.top + y0 * k}px`, width: `${w}px`, height: `${h}px` });
      document.body.appendChild(img);
      const dx = target.left + target.height * 0.55 - (rect.left + x0 * k + w / 2);
      const dy = target.top + target.height / 2 - (rect.top + y0 * k + h / 2);
      const s = Math.min(1, (target.height * 0.8) / Math.max(w, h));
      const anim = img.animate([
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.2 - 40}px) scale(${Math.max(s, 1.15)})`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.9 },
      ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' });
      anim.onfinish = () => img.remove();
      anim.oncancel = () => img.remove();
    },

    checkComplete() {
      if (this.completing || !roomComplete(this.room, this.found, this.used)) return;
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
.glimmer-target { border: 3px solid var(--c-accent); border-radius: 1em; box-shadow: 0 0 1.5em var(--c-accent), inset 0 0 1.5em color-mix(in srgb, var(--c-accent) 40%, transparent); animation: glimmer-target 1.4s ease-in-out infinite; }
@keyframes glimmer-target { 50% { opacity: .45; } }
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
