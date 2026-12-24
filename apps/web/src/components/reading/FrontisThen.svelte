<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { skyRing } from '../../lib/reading/time-figures';

/**
 * "Then and now"'s figure (the comps' decision 2): the sky at the birth beside the sky the day the reading was written,
 * the bodies whose moments it cites lit and named in both, each ring's names kept to its own half. The second sky comes
 * from the engine when the page opens.
 */
type Props = { birth: EclipticPositions | null; day: EclipticPositions | null; lit: readonly SkyBody[] };
let { birth, day, lit }: Props = $props();

let width = $state(660);
const narrow = $derived(width < 500);
const r = $derived(Math.min(62, width / 5.2));
const rings = $derived([
  {
    key: 'birth',
    x: width * 0.27,
    left: 0,
    right: width / 2,
    sky: birth,
    caption: narrow ? 'at your birth' : 'the sky at your birth',
  },
  {
    key: 'day',
    x: width * 0.73,
    left: width / 2,
    right: width,
    sky: day,
    caption: narrow ? 'the day it was written' : 'the sky the day it was written',
  },
]);
/** A sky still being worked out, or one that couldn't be, draws no ring: an empty ring would say nothing true. */
const shown = $derived(rings.filter((ring) => ring.sky !== null));
</script>

{#if shown.length > 0}
  <figure class="then" aria-hidden="true" bind:clientWidth={width}>
    <svg {width} height="172" viewBox={`0 0 ${width} 172`}>
      {#each shown as ring (ring.key)}
        <g data-ring={ring.key}>
          <circle class="ring" cx={ring.x} cy="76" {r}></circle>
          {#each skyRing(ring.sky, lit, { x: ring.x, y: 76, r }, { ...ring, bottom: 157 }) as body (body.body)}
            <circle class="body" class:lit={body.lit} cx={body.x} cy={body.y} r={body.lit ? 3.6 : 2}></circle>
            {#if body.name}
              <text class="name" x={body.name.x} y={body.name.y} text-anchor={body.name.anchor}>{body.name.text}</text>
            {/if}
          {/each}
          <text class="caption" x={ring.x} y="168">{ring.caption}</text>
        </g>
      {/each}
    </svg>
  </figure>
{/if}

<style>
  .then {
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
