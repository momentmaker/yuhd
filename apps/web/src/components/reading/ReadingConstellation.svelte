<script lang="ts">
import { type Constellation, HERE_RING } from '../../lib/reading/constellation';

/** A reading's constellation (the comps' decision 5), on the screen in light, or on the keepsake's cover in ink. */
type Props = { constellation: Constellation; ink?: boolean };
let { constellation, ink = false }: Props = $props();
</script>

<svg class="constellation" class:ink viewBox="0 0 220 180" role="img" aria-label={constellation.label}>
  <ellipse class="orbit" cx="110" cy="90" rx="92" ry="72"></ellipse>
  {#each constellation.lines as line, i (i)}<line class="line" {...line}></line>{/each}
  {#each constellation.stars as star (star.body)}
    <circle class="star" class:seen={star.seen} cx={star.x} cy={star.y} r={star.r} data-star={star.body}></circle>
    {#if star.here}<circle class="here" cx={star.x} cy={star.y} r={star.r + HERE_RING}></circle>{/if}
    {#if star.name}
      <text x={star.name.x} y={star.name.y} text-anchor={star.name.anchor}>{star.name.text}</text>
    {/if}
  {/each}
</svg>

<style>
  .constellation {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .orbit {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.08;
  }

  .line {
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  .star {
    fill: var(--ink);
    fill-opacity: 0.18;
  }

  .star.seen {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .here {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.35;
  }

  /* The Darkness Halo: a stroke of the ground under each name, so a line passing under it stops short of the letters. */
  text {
    font-size: 12px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.6);
    stroke: var(--ground);
    stroke-width: 4px;
    stroke-linejoin: round;
    paint-order: stroke;
  }

  .ink .orbit {
    stroke: #d8d4cb;
    stroke-opacity: 1;
  }

  .ink .line {
    stroke: #8a6a3a;
    stroke-opacity: 0.9;
    stroke-width: 0.8;
  }

  .ink .star.seen {
    fill: #1b1b1f;
  }

  .ink text {
    fill: #4a4740;
    stroke: #fff;
  }
</style>
