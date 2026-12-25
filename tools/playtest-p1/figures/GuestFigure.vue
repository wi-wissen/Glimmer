<template>
  <Transition name="guest" appear><SceneFigure v-if="shown" :id="id" guest :mood="mood" :mirrored="right" class="guest" :class="[`${id}-guest`, { right }]" /></Transition>
</template>

<script>
import SceneFigure from './SceneFigure.vue';

/**
 * Whoever has no figure in the scene joins beside the card, clear of it even while swaying: at the left, or `right` when
 * the left is taken. Pip hovers beside the card, so place him in a box as large as the card. The horn is rooted at the edge of the
 * picture, so place it in a box as large as the picture. Both need a size container of the picture's size and `--card`,
 * the width of the centred card.
 */
export default {
  name: 'GuestFigure',
  components: { SceneFigure },
  props: { id: { type: String, required: true }, shown: Boolean, right: Boolean, mood: { type: String, default: 'neutral' } },
};
</script>

<style scoped>
.guest {
  --gap: .8em;
  --room: calc(50cqw - var(--card) / 2 - var(--gap) - .2em);
  position: absolute; z-index: 1; filter: drop-shadow(0 .5em .8em #000b);
}
.pip-guest { right: calc(100% + var(--gap)); bottom: .2em; height: calc(.72 * min(22cqh, var(--room) / 1.315)); aspect-ratio: 960 / 730; }
.pip-guest.right { right: auto; left: calc(100% + var(--gap)); }
/* The bell nods towards the card. */
.horn-guest { --gap: 1.3em; right: calc(50% + var(--card) / 2 + var(--gap)); bottom: 0; height: min(37cqh, var(--room) / .637); aspect-ratio: 905 / 1420; }
@media (prefers-reduced-motion: no-preference) {
  .guest-enter-active { transition: opacity .45s, translate .45s cubic-bezier(.2, .8, .3, 1); }
  .guest-leave-active { transition: opacity .35s, translate .35s ease-in; }
  .guest-enter-from, .guest-leave-to { opacity: 0; translate: -45% 0; }
  .right:is(.guest-enter-from, .guest-leave-to) { translate: 45% 0; }
}
</style>
