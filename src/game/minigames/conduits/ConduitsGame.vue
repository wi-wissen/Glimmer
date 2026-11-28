<template>
  <div class="flex items-center gap-[.6em]" :class="{ 'glimmer-solved': solved }">
    <div class="grid h-full" :style="{ gridTemplateRows: `repeat(${grid.rows}, ${tile}em)` }" aria-hidden="true">
      <div v-for="r in grid.rows" :key="r" class="grid place-items-center">
        <span v-if="r - 1 === grid.source" class="glimmer-node on grid h-[2.2em] w-[2.2em] place-items-center rounded-full" :title="game.ui('game.conduits.source')">
          <svg class="spark h-[1.2em] w-[1.2em]"><use href="#spark" /></svg>
        </span>
      </div>
    </div>
    <div class="grid gap-[.25em] rounded-theme border border-line bg-surface/70 p-[.5em]" :style="{ gridTemplateColumns: `repeat(${grid.cols}, ${tile}em)` }">
      <template v-for="(row, r) in grid.tiles" :key="r">
        <button v-for="(m, c) in row" :key="`${r}-${c}`" type="button" class="tap grid aspect-square place-items-center rounded-theme bg-raised/60 hover:bg-raised"
          :aria-label="game.ui('game.conduits.tile', { r: r + 1, c: c + 1 })" :disabled="solved" @click="turn(r, c)">
          <svg viewBox="0 0 100 100" class="h-full w-full transition-transform duration-200" :style="{ transform: `rotate(${turns[r][c] * 90}deg)` }" aria-hidden="true">
            <g :class="powered.has(`${r},${c}`) ? 'glimmer-pipe on' : 'glimmer-pipe'">
              <path v-for="seg in segments(start[r][c])" :key="seg" :d="seg" />
              <circle v-if="start[r][c]" cx="50" cy="50" r="11" />
            </g>
          </svg>
        </button>
      </template>
    </div>
    <div class="grid h-full" :style="{ gridTemplateRows: `repeat(${grid.rows}, ${tile}em)` }" aria-hidden="true">
      <div v-for="r in grid.rows" :key="r" class="grid place-items-center">
        <span v-if="r - 1 === grid.target" class="glimmer-node grid h-[2.2em] w-[2.2em] place-items-center rounded-full" :class="{ on: solved }" :title="game.ui('game.conduits.target')">
          <svg class="spark h-[1.2em] w-[1.2em]"><use href="#spark" /></svg>
        </span>
      </div>
    </div>
  </div>
</template>

<script>
import { generate, rotateTile, isSolved, poweredCells, N, E, S, W } from '../../../engine/minigames/conduits.js';

const SEG = { [N]: 'M50 50 V0', [E]: 'M50 50 H100', [S]: 'M50 50 V100', [W]: 'M50 50 H0' };

/** Turn tiles to connect the source (left) to the target (right). Logic: engine/minigames/conduits.js. */
export default {
  name: 'ConduitsGame',
  inject: ['game'],
  props: { config: { type: Object, default: () => ({}) }, solved: { type: Boolean, default: false } },
  emits: ['solved'],
  data() {
    const grid = generate(this.config);
    return { grid, start: grid.tiles.map((row) => row.slice()), turns: grid.tiles.map((row) => row.map(() => 0)) };
  },
  computed: {
    powered() { return poweredCells(this.grid); },
    /** Tile size in em so the grid fits the stage. */
    tile() { return Math.min(6.5, 30 / this.grid.rows, 56 / this.grid.cols); },
  },
  methods: {
    segments(mask) { return [N, E, S, W].filter((b) => mask & b).map((b) => SEG[b]); },
    turn(r, c) {
      if (this.solved) return;
      this.grid = rotateTile(this.grid, r, c);
      this.turns[r][c]++;
      if (isSolved(this.grid)) this.$emit('solved');
    },
  },
};
</script>

<style>
.glimmer-pipe { stroke: var(--c-muted); stroke-width: 16; stroke-linecap: round; fill: var(--c-muted); opacity: .75; transition: stroke .3s, fill .3s; }
.glimmer-pipe.on { stroke: var(--c-accent); fill: var(--c-accent); opacity: 1; filter: drop-shadow(0 0 6px var(--c-accent)); }
.glimmer-node { color: var(--c-muted); border: 2px solid var(--c-line); background: var(--c-surface); }
.glimmer-node.on { color: var(--c-glow); border-color: var(--c-accent); box-shadow: 0 0 1em var(--c-accent); }
</style>
