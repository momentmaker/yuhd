<script lang="ts">
import type { IndexSky } from '../../lib/saints-and-sages/sky';

/** One master's birth sky on the index, drawn from its geometry (lib/saints-and-sages/sky.ts); the entry lights it. */
type Props = { sky: IndexSky; label: string };
let { sky, label }: Props = $props();
</script>

<svg class="birth-sky" viewBox={`0 0 ${sky.width} ${sky.height}`} role="img" aria-label={label}>
  {#each sky.ticks as tick (tick.x)}<line class="tick" x1={tick.x} x2={tick.x} y1={tick.y1} y2={tick.y2}></line>{/each}
  <polyline class="path" points={sky.path}></polyline>
  {#each sky.arcs as d, i (i)}<path class="arc" {d}></path>{/each}
  {#if sky.moon}
    <polyline class="moon" points={sky.moon.points}></polyline>
    {#if sky.moon.word}
      <text class="moon-word" x={sky.moon.word.x} y={sky.moon.word.y} text-anchor={sky.moon.word.anchor}>{sky.moon.word.text}</text>
    {/if}
  {/if}
  {#each sky.bodies as body (body.body)}
    <circle class="body" class:cited={body.cited} cx={body.x} cy={body.y} r={body.r}></circle>
  {/each}
  {#each sky.names as name (name.text)}
    <text class="name" x={name.x} y={name.y} text-anchor="middle">{name.text}</text>
  {/each}
  <circle class="sun-ring" cx={sky.sun.x} cy={sky.sun.y} r="9"></circle>
  <circle class="sun" cx={sky.sun.x} cy={sky.sun.y} r="4"></circle>
  <text class="sun-word" x={sky.sun.label.x} y={sky.sun.label.y} text-anchor={sky.sun.label.anchor}>{sky.sun.label.text}</text>
</svg>

<style>
  .birth-sky {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .tick {
    stroke: rgb(241 234 217 / 0.16);
  }

  .path {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  .body {
    fill: var(--ink);
    fill-opacity: 0.6;
    transition:
      fill 0.6s var(--ease-out),
      fill-opacity 0.6s var(--ease-out);
  }

  .moon {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.6;
    stroke-width: 4.8;
    stroke-linecap: round;
  }

  .moon-word {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-3);
  }

  .sun {
    fill: var(--arc);
  }

  .sun-ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.5;
  }

  .sun-word {
    font-size: 15px;
    font-style: italic;
    fill: var(--arc);
  }

  /* The reading's constellation: hidden until its entry lights, then drawn along its arcs and named. */
  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.55;
    opacity: 0;
    transition: opacity 0.5s var(--ease-out);
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--arc);
    fill-opacity: 0;
    transition: fill-opacity 0.5s var(--ease-out) 0.2s;
  }

  :global(.entry.lit) .arc {
    opacity: 1;
  }

  :global(.entry.lit) .name {
    fill-opacity: 0.85;
  }

  :global(.entry.lit) .body.cited {
    fill: var(--arc);
    fill-opacity: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    .arc,
    .name,
    .body {
      transition: none;
    }
  }
</style>
