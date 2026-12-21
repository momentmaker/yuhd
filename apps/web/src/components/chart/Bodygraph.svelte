<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import {
  CENTER_ORDER,
  CHANNELS,
  COLUMN_ORDER,
  centerPath,
  channelHalves,
  channelPath,
  gateAnchor,
  litPlaces,
  numeralAt,
} from '../../lib/chart/bodygraph-geometry';
import type { SkyBody } from '../../lib/chart/links';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import { selectBody } from './actions';

type Props = {
  envelope: ChartEnvelope;
  selected: SkyBody;
  phone: boolean;
  still: boolean;
  onselect: (body: SkyBody) => void;
};
let { envelope, selected, phone, still, onselect }: Props = $props();
// Ids of its own, so two bodygraphs on one page never draw from each other's defs.
const uid = $props.id();

type Side = 'personality' | 'design';
type Activation = ChartEnvelope['humanDesign']['activations'][number];
const ARC = '#ffe2b4';
const COOL = '#cdd8ff';
const SHORT: Partial<Record<SkyBody, string>> = { 'north-node': 'N. Node', 'south-node': 'S. Node' };

const hd = $derived(envelope.humanDesign);
const gatesOf = (side: Side): Set<number> =>
  new Set(hd.activations.flatMap((a) => (a.side === side && a.gate !== null ? [a.gate] : [])));
const personality = $derived(gatesOf('personality'));
const design = $derived(gatesOf('design'));
const defined = $derived(new Set((hd.channels ?? []).map(([a, b]) => `${a}-${b}`)));
const states = $derived(new Map(hd.centers.map((c) => [c.center, c.state])));
const named = $derived(new Set((hd.channels ?? []).flat()));
const halves = $derived(
  CHANNELS.flatMap(([a, b]) => {
    const full = defined.has(`${a}-${b}`);
    const [fromA, fromB] = channelHalves(a, b);
    const ends = [
      [a, fromA],
      [b, fromB],
    ] as const;
    return ends.flatMap(([gate, d]) =>
      personality.has(gate) || design.has(gate)
        ? [{ key: `${a}-${b}-${gate}`, d, color: personality.has(gate) ? ARC : COOL, full }]
        : [],
    );
  }),
);
const numbered = $derived([...new Set([...personality, ...design])].filter((gate) => named.has(gate)));
const gateLabels = $derived(numbered.map((gate) => ({ gate, ...numeralAt(gate) })));
const lit = $derived.by(() => {
  const marks = hd.activations.flatMap((a) =>
    a.body === selected && a.gate !== null
      ? [{ side: a.side, gate: a.gate, text: `${a.gate}${a.line === null ? '' : `.${a.line}`}` }]
      : [],
  );
  const places = litPlaces(marks, numbered);
  return marks.map((mark, i) => ({
    ...mark,
    key: `${mark.side}-${mark.gate}`,
    at: gateAnchor(mark.gate),
    color: mark.side === 'personality' ? ARC : COOL,
    place: places[i] ?? null,
  }));
});
const rows = $derived(
  COLUMN_ORDER.map((body, i) => ({
    body,
    y: 92 + i * 30,
    name: SHORT[body] ?? HD_BODY_NAMES[body],
    design: hd.activations.find((a) => a.side === 'design' && a.body === body),
    personality: hd.activations.find((a) => a.side === 'personality' && a.body === body),
  })),
);
const gateLine = (a: Activation | undefined): string =>
  a && a.gate !== null ? `${a.gate}${a.line === null ? '' : `.${a.line}`}` : '–';
</script>

<figure class="fig">
  <svg
    class="bodygraph"
    viewBox={phone ? '96 8 328 548' : '0 0 520 560'}
    role="img"
    aria-label="Bodygraph. The facts list beside it says the same."
  >
    <defs>
      <radialGradient id="{uid}-glow">
        <stop offset="0" stop-color={ARC} stop-opacity="0.26" />
        <stop offset="1" stop-color={ARC} stop-opacity="0.04" />
      </radialGradient>
      <filter id="{uid}-soft" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </defs>
    <g class="channels">
      {#each CHANNELS as [a, b] (`${a}-${b}`)}<path d={channelPath(a, b)} />{/each}
    </g>
    <g class="halves">
      {#each halves as half (half.key)}
        {#if half.full}<path class="glow" d={half.d} stroke={half.color} filter="url(#{uid}-soft)" />{/if}
        <path class="half" class:full={half.full} d={half.d} stroke={half.color} />
      {/each}
    </g>
    {#each CENTER_ORDER as center (center)}
      <path
        class="center"
        class:defined={states.get(center) === 'defined'}
        class:depends={states.get(center) === null}
        style:fill={states.get(center) === 'defined' ? `url(#${uid}-glow)` : null}
        d={centerPath(center)}
        data-center={center}
      />
    {/each}
    <g class="gate-labels">
      {#each gateLabels as label (label.gate)}<text data-thread-part x={label.x} y={label.y}>{label.gate}</text>{/each}
    </g>
    {#each lit as mark (mark.key)}
      <circle class="halo" class:breathe={!still} cx={mark.at.x} cy={mark.at.y} r="11" fill={mark.color} />
      <circle cx={mark.at.x} cy={mark.at.y} r="4.2" fill={mark.color} data-lit={mark.side} />
      {#if phone && mark.place}
        <text class="lit-label" data-thread-part x={mark.place.x} y={mark.place.y} text-anchor={mark.place.anchor} fill={mark.color}>{mark.text}</text>
      {/if}
    {/each}
    {#if !phone}
      <text class="side-title design" data-thread-part x="6" y="66">design</text>
      <text class="side-title personality" data-thread-part x="514" y="66" text-anchor="end">personality</text>
      {#each rows as row (row.body)}
        <g class="row" class:on={row.body === selected} data-body={row.body} use:selectBody={{ body: row.body, onselect }}>
          <text class="value design" data-thread-part x="6" y={row.y}>{gateLine(row.design)}</text>
          <text class="name" data-thread-part x="6" y={row.y + 12}>{row.name}</text>
          <text class="value personality" data-thread-part x="514" y={row.y} text-anchor="end">{gateLine(row.personality)}</text>
          <text class="name" data-thread-part x="514" y={row.y + 12} text-anchor="end">{row.name}</text>
        </g>
      {/each}
    {/if}
  </svg>
  <figcaption class="lights">
    <span class="design" data-thread-part>design, about three months before</span>
    <span class="personality" data-thread-part>personality, at birth</span>
  </figcaption>
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .bodygraph {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .channels path {
    fill: none;
    stroke: rgb(241 234 217 / 0.16);
    stroke-width: 1;
  }

  .half {
    fill: none;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-opacity: 0.55;
  }

  .half.full {
    stroke-opacity: 0.95;
  }

  .glow {
    fill: none;
    stroke-width: 4;
    stroke-opacity: 0.35;
  }

  .center {
    fill: var(--ground);
    stroke: rgb(241 234 217 / 0.38);
    stroke-width: 1;
  }

  .center.defined {
    stroke: var(--arc);
    stroke-opacity: 0.85;
  }

  .center.depends {
    stroke-dasharray: 2 2.5;
  }

  .gate-labels text,
  .lit-label {
    paint-order: stroke;
    stroke: var(--night-0);
    stroke-width: 4px;
    stroke-linejoin: round;
  }

  .gate-labels text {
    font-family: var(--face);
    font-size: 10.5px;
    fill: var(--ink-3);
    text-anchor: middle;
  }

  .halo {
    fill-opacity: 0.12;
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .lit-label {
    font-family: var(--face);
    font-size: 17px;
  }

  .side-title {
    font-family: var(--face-caps);
    font-size: 11px;
    letter-spacing: 1.6px;
  }

  .side-title.design {
    fill: var(--cool-soft);
  }

  .side-title.personality {
    fill: var(--arc-soft);
  }

  .row {
    cursor: pointer;
  }

  .value {
    font-family: var(--face);
    font-size: 14.5px;
  }

  .value.design {
    fill: rgb(205 216 255 / 0.62);
  }

  .value.personality {
    fill: rgb(255 226 180 / 0.66);
  }

  .row.on .value {
    font-size: 16px;
  }

  .row.on .value.design {
    fill: var(--cool);
  }

  .row.on .value.personality {
    fill: var(--arc);
  }

  .name {
    font-family: var(--face);
    font-size: 10.5px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.4);
  }

  .row.on .name {
    fill: var(--ink-2);
  }

  .lights {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 10px;
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    letter-spacing: 0.12em;
    text-transform: lowercase;
  }

  .lights .design {
    color: var(--cool-soft);
  }

  .lights .personality {
    color: var(--arc-soft);
  }

  @media (prefers-reduced-motion: reduce) {
    .breathe {
      animation: none;
    }
  }

  @media (max-width: 860px) {
    .lights {
      flex-direction: column;
      gap: 2px;
    }
  }
</style>
