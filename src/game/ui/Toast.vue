<template>
  <Transition name="glimmer-toast">
    <div v-if="message" class="pointer-events-none absolute left-1/2 top-[1.2em] z-30 -translate-x-1/2 rounded-button border border-line bg-bg/90 px-[1.2em] py-[.4em] font-display text-[1.1em] text-accent shadow-lg"
      role="status" aria-live="polite">{{ message }}</div>
  </Transition>
</template>

<script>
/** Short message at the top of the scene ("Found!"). */
export default { name: 'Toast', props: { message: { type: String, default: '' } } };
</script>

<style>
.glimmer-toast-enter-active, .glimmer-toast-leave-active { transition: opacity .25s, transform .25s; }
.glimmer-toast-enter-from, .glimmer-toast-leave-to { opacity: 0; transform: translate(-50%, -.5em); }
</style>
