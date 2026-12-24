<script lang="ts">
import { livesRuler } from '../../lib/saints-and-sages/sky';

/** Their lives on a ruler of years (the comps' decision 5): hairline spans that overlap, the lit entry's brighter. */
type Props = {
  lives: { slug: string; name: string; born: number; died: number }[];
  lit: string | null;
  phone: boolean;
};
let { lives, lit, phone }: Props = $props();

let width = $state(0);
const ruler = $derived(width > 0 ? livesRuler(lives, width, phone) : null);
</script>

<figure class="lives" bind:clientWidth={width}>
  {#if ruler}
    <svg viewBox={`0 0 ${width} ${ruler.height}`} role="img" aria-label={lives.map((l) => `${l.name}, ${l.born} to ${l.died}`).join('; ')}>
      <line class="base" x1={ruler.from} x2={ruler.to} y1={ruler.base} y2={ruler.base}></line>
      {#each ruler.ticks as tick (tick.label)}
        <line class="tick" x1={tick.x} x2={tick.x} y1={ruler.base - 3} y2={ruler.base + 3}></line>
        <text class="year" x={tick.x} y={ruler.base + 18}>{tick.label}</text>
      {/each}
      {#each ruler.spans as span (span.slug)}
        <g class="life" class:lit={lit === span.slug} data-life={span.slug}>
          <line x1={span.x1} x2={span.x2} y1={span.y} y2={span.y}></line>
          <circle class="born" cx={span.x1} cy={span.y} r="2.2"></circle>
          <circle class="died" cx={span.x2} cy={span.y} r="2.2"></circle>
          <text x={span.label.x} y={span.label.y} text-anchor={span.label.anchor}>{span.label.text}</text>
        </g>
      {/each}
    </svg>
  {/if}
</figure>

<style>
  .lives {
    min-height: 92px;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .base {
    stroke: rgb(241 234 217 / 0.22);
  }

  .tick {
    stroke: var(--ink-4);
  }

  .year {
    font-size: 12px;
    font-feature-settings: 'lnum', 'tnum';
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.5);
  }

  .life line {
    stroke: var(--ink);
    stroke-opacity: 0.47;
    transition: stroke-opacity 0.4s var(--ease-out);
  }

  .life .born {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  .life .died {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.55;
  }

  .life text {
    font-size: 13px;
    fill: rgb(241 234 217 / 0.62);
  }

  .life.lit line {
    stroke-opacity: 0.85;
    stroke-width: 1.6;
  }

  .life.lit text {
    fill: var(--ink);
  }

  @media (max-width: 859.98px) {
    .lives {
      min-height: 104px;
    }
  }
</style>
