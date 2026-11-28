<template>
  <button :type="type" class="tap btn justify-center" :class="classes" :aria-label="label || null" :title="label || null">
    <svg v-if="variant === 'primary' && spark" class="spark" aria-hidden="true"><use href="#spark" /></svg>
    <slot />
  </button>
</template>

<script>
/** Button in the game look: primary (with sparkle), ghost, or a round icon button (needs `label`). */
export default {
  name: 'GameButton',
  props: {
    variant: { type: String, default: 'ghost' },
    label: { type: String, default: '' },
    spark: { type: Boolean, default: true },
    type: { type: String, default: 'button' },
  },
  computed: {
    classes() {
      if (this.variant === 'primary') return 'btn-primary';
      if (this.variant === 'icon') return 'btn-ghost !p-0 h-[2.9em] w-[2.9em] !bg-bg/80 backdrop-blur-sm';
      return 'btn-ghost';
    },
  },
};
</script>
