<template>
  <img ref="picture" :src="src" :class="state" alt="" draggable="false" @load="show" @error="$emit('ready')" />
</template>

<script>
/**
 * A large picture which fades in once it is complete, over the backdrop its parent shows (adventure.css).
 * One that was loaded ahead is there at once.
 */
export default {
  name: 'SoftPicture',
  props: { src: { type: String, required: true } },
  /** Also when the picture fails: nothing should wait for it forever. */
  emits: ['ready'],
  data: () => ({ state: '' }),
  mounted() {
    if (this.$refs.picture.complete) this.$emit('ready');
    else this.state = 'waiting';
  },
  methods: {
    async show() {
      if (this.state !== 'waiting') return;
      // Decoded first, so that the fade does not stutter.
      try { await this.$refs.picture.decode(); } catch { /* shown as far as the browser can */ }
      this.state = 'arriving';
      this.$emit('ready');
    },
  },
};
</script>

<style scoped>
.waiting { opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .arriving { animation: arrive .7s ease-out; }
}
@keyframes arrive { from { opacity: 0; } }
</style>
