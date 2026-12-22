<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { CENTER_ORDER, CHANNELS, centerPath, channelPath } from '../../lib/chart/bodygraph-geometry';

/** The gifts page's figure (the comps' decision 2): the bodygraph with its defined channels lit, each named beside it. */
type Props = { envelope: ChartEnvelope };
let { envelope }: Props = $props();

const COUNTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const channels = $derived(envelope.humanDesign.channels ?? []);
const lit = $derived(new Set(channels.map(([lo, hi]) => `${lo}-${hi}`)));
const defined = $derived(
  new Set(envelope.humanDesign.centers.filter((c) => c.state === 'defined').map((c) => c.center)),
);
const uncertain = $derived(new Set(envelope.humanDesign.centers.filter((c) => c.state === null).map((c) => c.center)));
/** For an unknown birth time the engine keeps only the channels defined whatever the time was, and says so. */
const counted = $derived(
  `${COUNTS[channels.length - 1] ?? channels.length} channel${channels.length === 1 ? '' : 's'}${
    envelope.input.time.known ? '' : ', whatever the birth time'
  }`,
);
</script>

<figure class="channels" aria-hidden="true">
  <svg viewBox="96 8 328 548">
    {#each CHANNELS as [lo, hi] (`${lo}-${hi}`)}
      <path class="channel" class:lit={lit.has(`${lo}-${hi}`)} d={channelPath(lo, hi)}></path>
    {/each}
    {#each CENTER_ORDER as center (center)}
      <path
        class="center"
        class:defined={defined.has(center)}
        class:uncertain={uncertain.has(center)}
        d={centerPath(center)}
      ></path>
    {/each}
  </svg>
  <ul>
    {#each channels as [lo, hi] (`${lo}-${hi}`)}<li>channel {lo}–{hi}</li>{/each}
  </ul>
  <figcaption>{counted}</figcaption>
</figure>

<style>
  .channels {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 36px;
    align-items: center;
    margin: 0 0 30px;
  }

  svg {
    display: block;
    width: 150px;
    height: auto;
    overflow: visible;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    font-size: 17px;
    font-style: italic;
    line-height: 1.7;
    color: var(--arc);
  }

  figcaption {
    grid-column: 1 / -1;
    margin-top: 12px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }

  .center {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .center.uncertain {
    stroke-dasharray: 3 4;
  }

  .center.defined {
    fill: var(--arc);
    fill-opacity: 0.12;
    stroke: var(--arc-soft);
  }

  .channel {
    fill: none;
    stroke: var(--ink-4);
    stroke-opacity: 0.5;
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .channel.lit {
    stroke: var(--arc);
    stroke-opacity: 0.9;
    stroke-width: 1.8px;
  }

  @media (max-width: 859.98px) {
    .channels {
      column-gap: 24px;
    }

    svg {
      width: 112px;
    }
  }
</style>
