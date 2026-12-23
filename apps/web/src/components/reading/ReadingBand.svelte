<script lang="ts">
import { BAND_HEIGHT, type Band } from '../../lib/reading/band';

/**
 * The sky across the top of the page (the comps' decision 6): the Sun's path with every body of the birth sky on it,
 * the page's own bodies lit and named. It glides from page to page; a still page jumps.
 */
type Props = { band: Band | null; still: boolean };
let { band, still }: Props = $props();
</script>

<div class="band" class:still aria-hidden="true">
  {#if band}
    <svg
      width={band.width}
      height={BAND_HEIGHT}
      viewBox={`0 0 ${band.width} ${BAND_HEIGHT}`}
      style:transform={`translateX(${band.shift}px)`}
    >
      <path class="path" d={band.path}></path>
      {#each band.dots as dot (`${dot.body}:${dot.x}`)}
        {#if dot.lit}<circle class="ring" cx={dot.x} cy={dot.y} r="9"></circle>{/if}
        <circle class="dot" class:lit={dot.lit} cx={dot.x} cy={dot.y} r={dot.lit ? 3.8 : 2.2} data-body={dot.body}></circle>
      {/each}
      {#each band.labels as label (label.body)}
        <text x={label.x} y={label.y} text-anchor="middle">{label.name}</text>
      {/each}
    </svg>
  {/if}
</div>

<style>
  /* The band covers the top of the window: whatever is scrolled into view (a link's target, a focused control, a
     turned page) stops below it. */
  :global(html) {
    scroll-padding-top: 88px;
  }

  .band {
    position: fixed;
    z-index: 4;
    inset: 0 0 auto;
    height: 64px;
    overflow: hidden;
    /* The night ground hides what scrolls under the band, then fades out at its lower edge. */
    background: linear-gradient(var(--night-0) 82%, rgb(3 5 11 / 0));
    pointer-events: none;
  }

  svg {
    position: absolute;
    top: 0;
    left: 0;
    overflow: visible;
    transition: transform 1.1s var(--ease-out);
  }

  .still svg {
    transition: none;
  }

  .path {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.32;
  }

  .dot {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  .dot.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.5;
  }

  text {
    fill: var(--arc);
    font-size: 15px;
    font-style: italic;
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }

  @media print {
    .band {
      display: none;
    }
  }
</style>
