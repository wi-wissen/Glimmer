<template>
  <div ref="scene" class="handover-flight" :data-phase="phase" :data-kind="kind" :data-item="entry.id" :style="{ cursor: phase === 'waiting' ? 'pointer' : null }"
    @pointerdown.stop="press" @pointercancel="pressed = false" @click.stop="activate">
    <div ref="shade" class="handover-shade"></div>
    <div class="handover-center">
      <img ref="item" class="handover-item" :src="entry.icon" alt="" draggable="false" />
    </div>
    <div class="handover-copy">
      <div :id="captionId" ref="caption" class="handover-caption" role="status">
        <strong>{{ entry.name }}</strong>
        <span>{{ caption }}</span>
      </div>
      <!-- Not shown: a click anywhere moves on. It keeps the step reachable for keyboard and screen reader. -->
      <button v-if="phase === 'waiting'" ref="continue" type="button" class="handover-continue"
        :aria-describedby="captionId" aria-keyshortcuts="Enter Space">{{ continueLabel }}</button>
    </div>
    <div ref="ring" class="handover-ring" aria-hidden="true"></div>
  </div>
</template>

<script>
import { useId } from 'vue';

const approachTime = 870;
/** The way into the case takes longer the further it is: beside the picture it is almost twice as far as below it. */
const arrivalTime = distance => Math.round(Math.min(1150, Math.max(730, 620 + distance * .45)));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const modalOpen = () => Boolean(document.querySelector('dialog[open]'));

export default {
  name: 'HandoverFlight',
  props: {
    entry: { type: Object, required: true },
    caption: { type: String, required: true },
    kind: { type: String, required: true },
    continueLabel: { type: String, required: true },
    source: Object,
    delay: { type: Number, default: 0 },
    shown: Boolean,
    measureOpening: { type: Function, required: true },
  },
  emits: ['center', 'approach', 'land', 'finish'],
  data() { return { captionId: useId(), phase: 'approaching', pressed: false }; },
  mounted() {
    this.animations = [];
    this.place();
    this.resizer = new ResizeObserver(this.place);
    this.resizer.observe(this.$refs.scene);
    window.addEventListener('keydown', this.onKeydown);
    window.addEventListener('resize', this.place);
    window.addEventListener('pointerdown', this.pressOutside);
    window.addEventListener('click', this.activateOutside);
    this.approach();
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown);
    window.removeEventListener('resize', this.place);
    window.removeEventListener('pointerdown', this.pressOutside);
    window.removeEventListener('click', this.activateOutside);
    this.resizer.disconnect();
    for (const animation of this.animations) animation.cancel();
    if (this.phase === 'landing') this.$emit('finish', this.entry.id);
  },
  methods: {
    place() {
      const scene = this.$refs.scene;
      if (!scene) return;
      const bounds = scene.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      scene.style.setProperty('--center-x', `${x}px`);
      scene.style.setProperty('--center-y', `${y}px`);
      const opening = this.phase === 'landing' ? this.measureOpening() : null;
      if (opening) {
        scene.style.setProperty('--opening-x', `${opening.left + opening.width / 2 - x}px`);
        scene.style.setProperty('--opening-y', `${opening.top + opening.height / 2 - y}px`);
      }
    },
    animate(element, frames, duration, delay = 0) {
      const animation = element.animate(frames, { duration, delay, fill: 'both' });
      this.animations.push(animation);
      return animation.finished;
    },
    async approach() {
      const { scene, shade, item, caption } = this.$refs;
      if (reducedMotion() || this.shown) {
        this.wait();
        return;
      }
      const bounds = scene.getBoundingClientRect();
      const source = this.source?.width ? this.source : {
        left: bounds.left + bounds.width * .24,
        top: bounds.top + bounds.height * .68,
        width: 0,
        height: 0,
      };
      const x = source.left + source.width / 2 - (bounds.left + bounds.width / 2);
      const y = source.top + source.height / 2 - (bounds.top + bounds.height / 2);
      try {
        await Promise.all([
          this.animate(shade, [{ opacity: 0 }, { opacity: .62 }], 560, this.delay),
          this.animate(item, [
            { transform: `translate(${x}px, ${y}px) scale(.19)`, opacity: this.delay ? 0 : 1, easing: 'cubic-bezier(.12,0,.22,1)' },
            { opacity: 1, offset: .1 },
            { transform: 'none', opacity: 1 },
          ], approachTime, this.delay),
          this.animate(caption, [
            { opacity: 0 }, { opacity: 0, offset: .79, easing: 'ease-out' }, { opacity: 1 },
          ], approachTime, this.delay),
        ]);
        this.wait();
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    },
    wait() {
      this.phase = 'waiting';
      this.$emit('center');
      this.$nextTick(() => {
        if (document.activeElement === document.body && !modalOpen()) this.$refs.continue?.focus({ preventScroll: true });
      });
    },
    press() { this.pressed = this.phase === 'waiting'; },
    activate(event) {
      const button = event.target === this.$refs.continue;
      if ((event.detail === 1 && this.pressed) || (event.detail === 0 && button)) this.depart();
      this.pressed = false;
    },
    /** The bar and the space beside the picture count too, above all the case itself. Settings and fullscreen keep their click. */
    pressOutside(event) { if (!event.target.closest('button, a, dialog')) this.press(); },
    activateOutside(event) { if (!event.target.closest('button, a, dialog')) this.activate(event); },
    onKeydown(event) {
      if (!['Enter', ' '].includes(event.key) || this.phase !== 'waiting' || modalOpen()
        || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target !== document.body && event.target !== this.$refs.continue) return;
      event.preventDefault();
      if (!event.repeat) this.depart();
    },
    async depart() {
      if (this.phase !== 'waiting' || modalOpen()) return;
      const { shade, item, caption, ring } = this.$refs;
      this.phase = 'landing';
      const opening = this.measureOpening();
      if (reducedMotion() || !opening) {
        this.$emit('land');
        this.phase = 'finished';
        this.$emit('finish', this.entry.id);
        return;
      }
      this.place();
      const target = 'translate(var(--opening-x), var(--opening-y))';
      const start = this.$refs.item.getBoundingClientRect();
      const arrival = arrivalTime(Math.hypot(opening.left + opening.width / 2 - start.left - start.width / 2, opening.top + opening.height / 2 - start.top - start.height / 2));
      this.$emit('approach', arrival);
      try {
        await Promise.all([
          this.animate(shade, [{ opacity: .62 }, { opacity: 0 }], 610),
          this.animate(caption, [{ opacity: 1 }, { opacity: 0 }], 170),
          this.flyToOpening(item, target, arrival),
          this.animate(ring, [
            { opacity: 0, scale: .6 },
            { opacity: .8, scale: .85, offset: .18 },
            { opacity: 0, scale: 1.65 },
          ], 350, arrival),
        ]);
        this.phase = 'finished';
        this.$emit('finish', this.entry.id);
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    },
    /** It slows down in front of the open case, still large enough to be recognised, and sinks in. */
    async flyToOpening(item, target, arrival) {
      const touchDown = `${target} scale(.3)`;
      await this.animate(item, [
        { transform: 'none', easing: 'cubic-bezier(.5,0,.5,1)' },
        { transform: touchDown },
      ], arrival);
      this.$emit('land');
      await this.animate(item, [
        { transform: touchDown, opacity: 1 },
        { opacity: 1, offset: .5 },
        { transform: `${target} scale(.1)`, opacity: 0 },
      ], 200);
    },
  },
};
</script>

<style scoped>
.handover-flight { --item-size: min(20vh, 8.5rem); position: absolute; inset: 0; z-index: 50; }
.handover-shade { position: absolute; inset: 0; background: #091b19; opacity: .62; }
.handover-center, .handover-copy, .handover-ring { position: fixed; pointer-events: none; }
.handover-center {
  left: var(--center-x); top: var(--center-y); translate: -50% -50%;
  width: var(--item-size); height: var(--item-size);
}
.handover-item {
  display: block; width: 100%; height: 100%; object-fit: contain;
  filter: drop-shadow(0 0 .4rem #fff3af) drop-shadow(0 .15rem 1rem #ffae46);
}
.handover-copy {
  left: var(--center-x); top: calc(var(--center-y) + var(--item-size) / 2 + .25rem);
  translate: -50% 0; display: grid; justify-items: center; gap: .55rem;
  width: max-content; max-width: min(72vw, 22rem);
}
.handover-caption {
  border: 1px solid #aa865c; border-radius: .45rem; background: #12201bf2; text-align: center;
}
.handover-caption {
  padding: .3rem .7rem .36rem;
  color: #fff3da; font-size: clamp(.85rem, 2vw, 1.05rem); line-height: 1.2;
}
.handover-caption strong, .handover-caption span { display: block; }
.handover-caption span { margin-top: .13rem; color: #f0c684; }
.handover-continue { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.handover-ring {
  left: calc(var(--center-x) + var(--opening-x)); top: calc(var(--center-y) + var(--opening-y));
  translate: -50% -50%; width: 2.5rem; height: 1.5rem; opacity: 0;
  border: 2px solid #ffdc92; border-radius: 50%; box-shadow: 0 0 .75rem #ffd67e, inset 0 0 .5rem #ffd67e;
}
</style>
