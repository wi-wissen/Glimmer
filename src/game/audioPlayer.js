/**
 * Thin audio player on HTMLAudioElement. The rules (playlist, pauses, volume curve, ducking) come from
 * src/engine/audio.js. Nothing starts before unlock() (called on the first user interaction), and missing or
 * blocked files are silently ignored: audio never decides what happens in the game.
 */
import { nextTrack, pauseMs, mix, fadeValue } from '../engine/audio.js';

const FADE_MS = 400;

export function createAudioPlayer({ base, tracks = [], getSettings }) {
  let unlocked = false;
  let music = null;
  let lastTrack = null;
  let pauseTimer = null;
  let failedTracks = new Set();
  let voice = null;
  let musicLevel = 0;
  let fadeRaf = null;
  let ctx = null;
  // Reasons the music is paused for a story line ('cutscene', 'bubble', …); empty = music plays.
  const holds = new Set();
  let nextDue = false;

  const levels = () => mix(getSettings(), { voiceActive: Boolean(voice && !voice.paused), storyActive: holds.size > 0 });

  function fadeMusicTo(target, then) {
    cancelAnimationFrame(fadeRaf);
    if (!music) return;
    const el = music, from = musicLevel, t0 = performance.now();
    const step = (now) => {
      musicLevel = fadeValue(from, target, now - t0, FADE_MS);
      if (music === el) el.volume = Math.min(1, Math.max(0, musicLevel));
      if (musicLevel !== target) fadeRaf = requestAnimationFrame(step);
      else then?.(el);
    };
    fadeRaf = requestAnimationFrame(step);
  }

  /** Fade to the current level; while held, fade out and pause, after the hold play on. */
  function applyMusic() {
    if (!music) return;
    if (holds.size) { fadeMusicTo(0, (el) => { if (holds.size && music === el) el.pause(); }); return; }
    if (music.paused) music.play().catch(() => {});
    fadeMusicTo(levels().music);
  }

  function scheduleNext(delay) {
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(playNextTrack, delay);
  }

  function playNextTrack() {
    // A track that is due during a story line waits for its end.
    if (holds.size) { nextDue = true; return; }
    const pool = tracks.filter((t) => !failedTracks.has(t));
    if (!pool.length) return;
    const id = nextTrack(pool, lastTrack);
    lastTrack = id;
    const el = new Audio(`${base}audio/music/${id}.mp3`);
    el.preload = 'auto';
    el.volume = 0;
    musicLevel = 0;
    music = el;
    el.addEventListener('ended', () => { if (music === el) { music = null; scheduleNext(pauseMs(getSettings().musicPause)); } });
    el.addEventListener('error', () => {
      if (music !== el) return;
      failedTracks.add(id);
      music = null;
      scheduleNext(1000);
    });
    el.play().then(() => { if (music === el) applyMusic(); }).catch(() => { /* blocked or missing: stay silent */ });
  }

  return {
    get unlocked() { return unlocked; },
    /** Call on the first click/tap/key press. */
    unlock() {
      if (unlocked) return;
      unlocked = true;
      // Short pause before the first track, so it does not start with the click.
      scheduleNext(1500);
    },
    /** Apply changed settings (volume sliders, mute). */
    refresh() {
      applyMusic();
      if (voice) voice.volume = Math.min(1, levels().voice);
    },
    /**
     * Play a voice line; resolves to the audio element when it started, else null. Music is ducked meanwhile.
     */
    async playVoice(url) {
      this.stopVoice();
      if (!unlocked || !url) return null;
      const el = new Audio(url);
      voice = el;
      el.volume = Math.min(1, levels().voice);
      const restore = () => { if (voice === el) { voice = null; } applyMusic(); };
      el.addEventListener('ended', restore);
      el.addEventListener('error', restore);
      el.addEventListener('pause', restore);
      try {
        await el.play();
        applyMusic();
        return voice === el ? el : null;
      } catch {
        restore();
        return null;
      }
    },
    /**
     * Pause the music (with a fade) while a story line is shown, for one reason; `on = false` releases that
     * reason. The music resumes once no reason is left.
     */
    hold(reason, on = true) {
      const had = holds.size;
      if (on) holds.add(reason); else holds.delete(reason);
      if (Boolean(had) === Boolean(holds.size)) return;
      if (!holds.size && nextDue) { nextDue = false; scheduleNext(1200); }
      applyMusic();
    },
    stopVoice() {
      if (voice) { const v = voice; voice = null; v.pause(); }
    },
    /** A soft synthesized chime (no file needed): kind 'found' | 'hint' | 'use' | 'solved' | 'miss'. */
    sfx(kind = 'found') {
      if (!unlocked) return;
      const g = levels().sfx;
      if (g <= 0) return;
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        const notes = { found: [880, 1320], hint: [660], use: [523, 784], solved: [523, 659, 784, 1046], miss: [220] }[kind] ?? [880];
        const t0 = ctx.currentTime;
        notes.forEach((f, i) => {
          const osc = ctx.createOscillator(), amp = ctx.createGain();
          osc.type = kind === 'miss' ? 'triangle' : 'sine';
          osc.frequency.value = f;
          const start = t0 + i * 0.09;
          amp.gain.setValueAtTime(0, start);
          amp.gain.linearRampToValueAtTime(0.18 * g, start + 0.015);
          amp.gain.exponentialRampToValueAtTime(0.0001, start + (kind === 'miss' ? 0.12 : 0.5));
          osc.connect(amp).connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.6);
        });
      } catch { /* no Web Audio: no sound */ }
    },
    destroy() {
      clearTimeout(pauseTimer);
      cancelAnimationFrame(fadeRaf);
      music?.pause();
      music = null;
      this.stopVoice();
      ctx?.close?.();
    },
  };
}
