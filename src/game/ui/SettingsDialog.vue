<template>
  <dialog ref="dlg" class="glimmer-dialog m-auto font-body w-[30em] max-w-[92%] rounded-theme border border-line bg-surface p-0 text-ink shadow-2xl"
    :aria-label="game.ui('game.settings.title')" @close="$emit('close')" @cancel.prevent="$emit('close')" @click.self="$emit('close')">
    <form v-if="settings" method="dialog" class="grid gap-[1.1em] p-[1.6em]" @submit.prevent="$emit('close')">
      <h2 class="font-display text-[1.5em] font-bold">{{ game.ui('game.settings.title') }}</h2>
      <label v-for="ch in channels" :key="ch" class="grid grid-cols-[8em_1fr_3em] items-center gap-[.8em]">
        <span>{{ game.ui('game.settings.' + ch) }}</span>
        <input type="range" min="0" max="100" step="1" class="glimmer-range tap" :value="Math.round(settings[ch] * 100)" :disabled="settings.muted"
          @input="set({ [ch]: $event.target.value / 100 })" />
        <span class="text-right text-muted">{{ Math.round(settings[ch] * 100) }}</span>
      </label>
      <fieldset class="grid gap-[.5em]">
        <legend class="mb-[.4em]">{{ game.ui('game.settings.pause') }}</legend>
        <div class="flex flex-wrap gap-[.5em]">
          <label v-for="p in pauses" :key="p" class="tap btn btn-ghost !px-[1em] !py-[.4em] has-[:checked]:!border-accent has-[:checked]:!bg-raised has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
            <input type="radio" name="glimmer-music-pause" class="sr-only" :value="p" :checked="settings.musicPause === p" @change="set({ musicPause: p })" />
            {{ game.ui('game.settings.pause.' + p) }}
          </label>
        </div>
      </fieldset>
      <label class="flex min-h-[44px] items-center gap-[.7em]">
        <input type="checkbox" class="h-[1.4em] w-[1.4em]" style="accent-color: var(--c-accent)" :checked="settings.muted" @change="set({ muted: $event.target.checked })" />
        {{ game.ui('game.settings.mute') }}
      </label>
      <div class="flex flex-wrap items-center justify-between gap-[.8em] border-t border-line pt-[1em]">
        <div class="flex flex-wrap items-center gap-[.6em]">
          <button v-if="inRoom && !confirmReset" type="button" class="tap btn btn-ghost !py-[.35em] text-[.9em]" @click="$emit('restart-room')">{{ game.ui('game.settings.restartRoom') }}</button>
          <button v-if="!confirmReset" type="button" class="tap text-[.9em] text-muted underline" @click="confirmReset = true">{{ game.ui('game.settings.reset') }}</button>
          <template v-else>
            <span class="max-w-[16em] text-[.85em] text-muted">{{ game.ui('game.settings.resetConfirm') }}</span>
            <button type="button" class="tap btn btn-ghost !py-[.35em] text-[.9em]" @click="confirmReset = false; $emit('reset')">{{ game.ui('game.settings.reset') }}</button>
          </template>
        </div>
        <button type="submit" class="tap btn btn-primary">{{ game.ui('game.settings.close') }}</button>
      </div>
    </form>
  </dialog>
</template>

<script>
/** Volumes, music pause, mute (the language is chosen on the site). Changes apply and save immediately. */
export default {
  name: 'SettingsDialog',
  inject: ['game'],
  props: { open: { type: Boolean, default: false }, inRoom: { type: Boolean, default: false } },
  emits: ['close', 'reset', 'restart-room'],
  data() { return { channels: ['music', 'voice', 'sfx'], pauses: ['off', 'short', 'normal', 'long'], confirmReset: false }; },
  computed: { settings() { return this.game.store?.state.settings ?? null; } },
  watch: {
    open(v) {
      const d = this.$refs.dlg;
      if (!d) return;
      if (v && !d.open) { this.confirmReset = false; d.showModal(); }
      if (!v && d.open) d.close();
    },
  },
  methods: {
    set(patch) {
      this.game.store.setSettings(patch);
      this.game.audio?.refresh();
    },
  },
};
</script>

<style>
.glimmer-dialog::backdrop { background: rgb(0 0 0 / .55); }
.glimmer-dialog { font-size: inherit; }
.glimmer-range { accent-color: var(--c-accent); width: 100%; height: 2em; }
</style>
