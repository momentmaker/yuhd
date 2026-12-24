<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { skyRing } from '../../lib/reading/time-figures';

/**
 * About this reading's figure (the Saints & Sages comps' decision 10): the sky he was born under, one ring with every
 * body by longitude, those the reading leans on lit and named. Drawn as "Then and now" draws its birth sky.
 */
type Props = { positions: EclipticPositions | null; lit: readonly SkyBody[]; caption: string };
let { positions, lit, caption }: Props = $props();

let width = $state(660);
const r = $derived(Math.min(62, width / 5.2));
const ring = $derived({ x: width / 2, y: 76, r });
/** Names stay above the caption: 157 is the lowest baseline clear of its capitals, which start at about 160. */
const bodies = $derived(skyRing(positions, lit, ring, { left: 0, right: width, bottom: 157 }));
</script>

{#if positions}
  <figure class="born" aria-hidden="true" bind:clientWidth={width}>
    <svg {width} height="172" viewBox={`0 0 ${width} 172`}>
      <circle class="ring" cx={ring.x} cy={ring.y} {r}></circle>
      {#each bodies as body (body.body)}
        <circle class="body" class:lit={body.lit} cx={body.x} cy={body.y} r={body.lit ? 3.6 : 2}></circle>
        {#if body.name}
          <text class="name" x={body.name.x} y={body.name.y} text-anchor={body.name.anchor}>{body.name.text}</text>
        {/if}
      {/each}
      <text class="caption" x={ring.x} y="168">{caption}</text>
    </svg>
  </figure>
{/if}

<style>
  .born {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .ring {
    fill: none;
    stroke: var(--ink-4);
  }

  .body {
    fill: var(--ink);
    fill-opacity: 0.5;
  }

  .body.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--arc);
  }

  .caption {
    font: 520 11px var(--face-caps);
    letter-spacing: 0.12em;
    fill: var(--ink-3);
    text-anchor: middle;
  }
</style>
