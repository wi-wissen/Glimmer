<template>
  <div class="text-white/70"><slot /></div>
</template>

<script>
/** Root of the game island. Placeholder until the game screens are built. */
export default {
  name: 'Game',
  props: { missionId: { type: String, required: true }, lang: { type: String, required: true } },
};
</script>
