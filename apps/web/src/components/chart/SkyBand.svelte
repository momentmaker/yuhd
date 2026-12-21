<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import { SKY_BODIES, type SkyBody } from '../../lib/chart/links';
import { type Point, theBody } from '../../lib/chart/sky-view';
import { selectBody } from './actions';

type Props = {
  positions: EclipticPositions | null;
  selected: SkyBody;
  shown: boolean;
  width: number;
  phone: boolean;
  still: boolean;
  onselect: (body: SkyBody) => void;
  dot?: Point | null;
};
let { positions, selected, shown, width, phone, still, onselect, dot = $bindable(null) }: Props = $props();

const from = $derived(phone ? 120 : 260);
const to = $derived(width - (phone ? 20 : 64));
const dots = $derived(
  SKY_BODIES.flatMap((body) => {
    const p = positions?.[body];
    return p ? [{ body, x: from + (p.lon / 360) * (to - from) }] : [];
  }),
);
const lit = $derived(dots.find((d) => d.body === selected) ?? null);

$effect(() => {
  dot = lit ? { x: lit.x, y: 37 } : null;
});

$effect(() => () => {
  dot = null;
});
</script>

<div class="band" class:show={shown} class:still aria-hidden="true">
  <svg class="band-svg" viewBox={`0 0 ${width} 56`}>
    <line x1={from} y1="28" x2={to} y2="28" stroke="#ffe2b4" stroke-opacity="0.4" />
    {#each dots as d (d.body)}
      <circle
        class="dot"
        cx={d.x}
        cy="28"
        r={d.body === selected ? 4 : 2.4}
        fill={d.body === selected ? '#ffe2b4' : 'rgb(241 234 217 / 0.7)'}
        data-band-body={d.body}
        use:selectBody={{ body: d.body, onselect }}
      />
    {/each}
    {#if lit}<circle cx={lit.x} cy="28" r="9" fill="none" stroke="#ffe2b4" stroke-width="1.2" />{/if}
  </svg>
  {#if positions}<span class="band-name">{theBody(selected)}</span>{/if}
</div>

<style>
  .band {
    position: fixed;
    z-index: 10;
    top: 0;
    right: 0;
    left: 0;
    height: 56px;
    /* The night ground hides what scrolls under the line, its dots and the name, then fades out at the lower edge. */
    background: linear-gradient(var(--night-0) 44px, rgb(3 5 11 / 0));
    transform: translateY(-100%);
    transition: transform 0.5s var(--ease-out);
    pointer-events: none;
  }

  .band.show {
    transform: none;
  }

  .band-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .dot {
    cursor: pointer;
  }

  .show .dot {
    pointer-events: all;
  }

  .band-name {
    position: absolute;
    top: 16px;
    left: var(--gutter);
    font-size: 17px;
    font-style: italic;
    color: var(--arc);
    text-shadow: var(--halo);
  }

  .band.still {
    transition: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .band {
      transition: none;
    }
  }
</style>
