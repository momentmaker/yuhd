<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import type { Snippet } from 'svelte';
import type { BirthSky } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import {
  ARC_CLEARANCE,
  amongWords,
  arcRuns,
  arcSpans,
  arcTicks,
  bodyInView,
  clearOfArc,
  discClipped,
  fitTag,
  inView,
  MARKER_NAME_CHAR,
  MOON_RADIUS,
  markerFor,
  moonPhasePath,
  PHONE_MOON_RADIUS,
  type Point,
  project,
  ridgeFor,
  type SkyLayout,
  skyName,
  skySubline,
  starColor,
  starRadius,
  TAG_NAME_HEIGHT,
  TAG_SUB_CHAR,
  TAG_SUB_HEIGHT,
  type TagLine,
} from '../../lib/chart/sky-view';
import {
  type Area,
  type Hole,
  holeArea,
  nodesMeeting,
  sameAreas,
  textHoles,
  wordBox,
} from '../../lib/chart/text-holes';
import { towardSun } from '../../scripts/sky/astro';
import { dragSky, selectBody } from './actions';

type Props = {
  sky: BirthSky;
  /**
   * Must be built from the hero's own CSS width: the hero is full-bleed, or the page measures the bound `element`.
   * The tags and the holes the lines part around are placed in CSS pixels, while the drawing is in viewBox units,
   * so the two only line up when `layout.width` is the hero's width in CSS pixels.
   */
  layout: SkyLayout;
  envelope: ChartEnvelope | null;
  selected: SkyBody;
  failed: boolean;
  still: boolean;
  label: string;
  /** The ayanamsa the nakshatra scale is marked from: the chart's own, as skyAyanamsa gives it. */
  ayanamsa: number;
  onselect: (body: SkyBody) => void;
  onpan: (dx: number) => void;
  marker?: Point | null;
  element?: HTMLElement | null;
  /**
   * Words over the sky. Elements marked `data-sky-text` part the arc around each line of their text, measured again
   * whenever their words change; an element with no text gives no hole.
   */
  children?: Snippet;
};
let {
  sky,
  layout,
  envelope,
  selected,
  failed,
  still,
  label,
  ayanamsa,
  onselect,
  onpan,
  marker = $bindable(null),
  element = $bindable(null),
  children,
}: Props = $props();
// Ids of its own, so two skies on one page never draw from each other's defs.
const uid = $props.id();

type Tag = {
  key: string;
  x: number;
  y: number;
  right: boolean;
  name: string;
  sub: string;
  body: SkyBody | null;
  kind: 'body' | 'star' | 'marker';
};

const NIGHT: readonly SkyBody[] = [
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'moon',
];
const DAY: readonly SkyBody[] = ['sun', 'moon'];
const COLORS: Partial<Record<SkyBody, string>> = {
  mercury: '#e8e2d6',
  venus: '#fffaf0',
  mars: '#ffb08a',
  jupiter: '#fff4dc',
  saturn: '#f3e2b0',
  uranus: '#cfe9f0',
  neptune: '#b8c8ff',
  pluto: '#d9cbbd',
};
const SIZES: Partial<Record<SkyBody, number>> = {
  mercury: 2.2,
  venus: 3.6,
  mars: 3,
  jupiter: 3.6,
  saturn: 2.8,
  uranus: 1.7,
  neptune: 1.5,
  pluto: 1.2,
};
const STOPS = [0, 0.45, 0.8, 1];
const NIGHT_SKY = ['#03050b', '#070b17', 'rgb(18 22 40)', 'rgb(44 40 56)'];
const DAY_SKY = ['rgb(22 58 110)', 'rgb(34 80 138)', 'rgb(60 108 164)', 'rgb(108 140 180)'];
const NIGHT_RIDGES: readonly (readonly [string, string])[] = [
  ['rgb(50 58 86)', 'rgb(34 39 60)'],
  ['rgb(30 34 51)', 'rgb(21 23 35)'],
  ['rgb(16 17 26)', 'rgb(11 12 18)'],
  ['rgb(7 7 10)', 'rgb(5 5 7)'],
];
const DAY_RIDGES: readonly (readonly [string, string])[] = [
  ['rgb(70 92 128)', 'rgb(52 70 102)'],
  ['rgb(44 56 82)', 'rgb(32 40 60)'],
  ['rgb(22 26 38)', 'rgb(14 16 24)'],
  ['rgb(7 7 10)', 'rgb(5 5 7)'],
];
/** About how wide one character of a tag's name runs, and how tall its line is, by the kind of tag (Task 13's sizes). */
const NAME_CHAR: Record<Tag['kind'], number> = { body: 9.5, star: 7.2, marker: MARKER_NAME_CHAR };
const NAME_LINE: Record<Tag['kind'], number> = { body: TAG_NAME_HEIGHT, star: 18, marker: 21 };
const TOWN = Array.from({ length: 9 }, (_, i) => i);
const RIDGE_DEPTHS = [0, 1, 2, 3];
/** The words the arc parts around: its own tags and words, and any on the page that lie over it, as the nav's do. */
const WORDS = '[data-sky-text], [data-sky-tag]';
/** The words a tag moved off the arc keeps clear of: the hero's, and the nav's over the sky. */
const SPOKEN = '[data-sky-text]';

let holes = $state.raw<Hole[]>([]);
/** The hole around each line of the words over the sky: the arc parts there, and no star is cut by it. */
let wordHoles = $state.raw<Area[]>([]);
let dragged = $state(false);
let hintFaded = $state(false);
let words = $state<HTMLDivElement | null>(null);

const moonRadius = $derived(layout.phone ? PHONE_MOON_RADIUS : MOON_RADIUS);
const ridges = $derived(sky.daylight ? DAY_RIDGES : NIGHT_RIDGES);
const stops = $derived((sky.daylight ? DAY_SKY : NIGHT_SKY).map((color, i) => ({ color, offset: STOPS[i] ?? 1 })));
/** Each line of the words over the sky, reaching ARC_CLEARANCE below its hole, as the arc keeps under them. */
const spoken = $derived(wordHoles.map((hole) => ({ ...hole, bottom: hole.bottom + ARC_CLEARANCE })));
// A star the hole around a word would clip is left out, not drawn as the sliver the mask leaves of it.
const stars = $derived(
  sky.daylight
    ? []
    : sky.stars
        .filter((star) => star.alt >= 0.5)
        .map((star) => ({ star, at: project(layout, star) }))
        .filter(({ star, at }) => inView(layout, at) && !discClipped(at, starRadius(star.mag), wordHoles)),
);
const bodies = $derived(
  failed
    ? []
    : (sky.daylight ? DAY : NIGHT).flatMap((body) => {
        const placement = sky.placements[body];
        if (!placement || !bodyInView(layout, body, placement)) return [];
        return [{ body, placement, at: project(layout, placement) }];
      }),
);
const moonShade = $derived.by((): string | null => {
  const { moon, sun } = sky.placements;
  if (!moon || !sun || sky.moonLit === null) return null;
  return moonPhasePath(project(layout, moon), moonRadius, sky.moonLit, towardSun(moon, sun));
});
const runs = $derived(arcRuns(layout, sky.ecliptic));
/** Where the arc is parted around words: its ticks and spans leave those stretches too. */
const parted = $derived(holes.map(holeArea));
const arc = $derived(
  runs.map((run) => run.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')).join(''),
);
// Worked out again only when the sky, its crop, the chart's ayanamsa or the words it parts around change.
const ticks = $derived(sky.daylight ? [] : arcTicks(layout, sky.pathAt, ayanamsa, parted));
const spans = $derived.by(() => {
  const placement = sky.placements[selected];
  if (failed || !placement) return [];
  const clear = bodies.map(({ body, at }) => ({ ...at, r: body === 'moon' ? 26 : 10 }));
  return arcSpans(layout, sky.pathAt, selected, placement.lon, ayanamsa, clear, parted).filter((span) => span.d);
});
const meridian = $derived(project(layout, { az: layout.facing, alt: 0 }).x);
const mark = $derived(
  failed ? null : markerFor(layout, selected, sky.placements[selected], envelope ? skySubline(envelope, selected) : ''),
);
const tags = $derived.by((): Tag[] => {
  const out: Tag[] = [];
  if (!sky.daylight) {
    const named = stars.filter(
      ({ star, at }) =>
        star.mag < 0.6 &&
        star.alt > 6 &&
        !amongWords(layout, at.y, at.x + 8, at.x + 8 + star.name.length * NAME_CHAR.star + 10) &&
        at.x > 40 &&
        at.x < layout.width - 140 &&
        !(at.x < Math.min(640, layout.width * 0.6) && at.y < 260) &&
        fitTag(layout, at.y + 6, false) !== 'none',
    );
    for (const { star, at } of named.slice(0, layout.phone ? 2 : 5)) {
      out.push({
        key: `star-${star.name}`,
        x: at.x + 8,
        y: at.y + 6,
        right: false,
        name: star.name,
        sub: '',
        body: null,
        kind: 'star',
      });
    }
  }
  for (const { body, placement, at } of bodies) {
    const top = at.y - 14;
    // A body over the band the others keep to, as Pluto can be, is drawn on the upper scale like a star, unnamed
    // where its name would reach the hero's words.
    if (placement.alt > layout.bandTop && top < layout.over + ARC_CLEARANCE) continue;
    const subline = envelope ? skySubline(envelope, body) : '';
    const fit = fitTag(layout, top, subline !== '');
    if (fit === 'none') continue;
    const name = skyName(HD_BODY_NAMES[body], placement);
    const sub = fit === 'all' ? subline : '';
    const gap = body === 'moon' ? (layout.phone ? 20 : 24) : 14;
    const width = Math.max(name.length * 9.5, sub.length * TAG_SUB_CHAR) + 10;
    const right = at.x + gap + width > layout.width - 8;
    out.push({
      key: body,
      x: right ? layout.width - at.x + gap : at.x + gap,
      y: top,
      right,
      name,
      sub,
      body,
      kind: 'body',
    });
  }
  if (mark?.tag) {
    out.push({
      key: 'marker',
      x: mark.tag.offset,
      y: mark.tag.top,
      right: mark.tag.right,
      name: mark.tag.text,
      sub: mark.tag.sub,
      body: null,
      kind: 'marker',
    });
  }
  // The arc crosses a body's tag rather than running along it; each tag moved keeps off the others where they are.
  for (const [i, tag] of out.entries()) {
    if (tag.kind !== 'body') continue;
    const others = [...out.filter((_, j) => j !== i).map(areaOf), ...spoken];
    out[i] = { ...tag, y: clearOfArc(layout, runs, { top: tag.y, lines: linesOf(tag) }, others) };
  }
  return out;
});

/** A tag's lines as estimated before it is drawn, from its text: wide enough for the words, with a margin. */
function linesOf(tag: Tag): TagLine[] {
  const widths = [tag.name.length * NAME_CHAR[tag.kind] + 10, ...(tag.sub ? [tag.sub.length * TAG_SUB_CHAR + 10] : [])];
  return widths.map((width, i) => ({
    left: tag.right ? layout.width - tag.x - width : tag.x,
    width,
    height: i === 0 ? NAME_LINE[tag.kind] : TAG_SUB_HEIGHT,
  }));
}

function areaOf(tag: Tag): Area {
  const lines = linesOf(tag);
  return {
    left: Math.min(...lines.map((line) => line.left)),
    top: tag.y,
    right: Math.max(...lines.map((line) => line.left + line.width)),
    bottom: tag.y + lines.reduce((sum, line) => sum + line.height, 0),
  };
}

function pan(dx: number): void {
  dragged = true;
  onpan(dx);
}

$effect(() => {
  marker = mark ? mark.thread : null;
});

let measureFrame = 0;

function measureHoles(): void {
  cancelAnimationFrame(measureFrame);
  measureFrame = 0;
  if (!element) return;
  const box = element.getBoundingClientRect();
  holes = textHoles(nodesMeeting(document.querySelectorAll(WORDS), box), box);
  const measured = textHoles(nodesMeeting(document.querySelectorAll(SPOKEN), box), box).map(holeArea);
  // The tags and stars are placed against these, and measured again once placed: only new words place them again.
  if (!sameAreas(measured, wordHoles)) wordHoles = measured;
}

function measureNextFrame(): void {
  if (!measureFrame) measureFrame = requestAnimationFrame(measureHoles);
}

$effect(() => {
  void tags;
  void layout;
  if (!element) return;
  measureHoles();
  void document.fonts.ready.then(measureNextFrame);
});

// The drag hint parts the arc while it shows, and gives up its hole once it has faded after the first drag.
$effect(() => {
  void hintFaded;
  measureNextFrame();
});

// The nav's words lie over the sky from outside it; a new profile name resizes them, and the arc parts again.
$effect(() => {
  const root = element;
  if (!root) return;
  const observer = new ResizeObserver(measureNextFrame);
  for (const node of document.querySelectorAll(WORDS)) if (!root.contains(node)) observer.observe(node);
  return () => observer.disconnect();
});

// The words can change with nothing else (a notice, a recompute line), and their holes must follow them.
$effect(() => {
  if (!words) return;
  const observer = new MutationObserver(measureNextFrame);
  observer.observe(words, { subtree: true, childList: true, characterData: true });
  return () => {
    observer.disconnect();
    cancelAnimationFrame(measureFrame);
    measureFrame = 0;
  };
});
</script>

<div class="sky-hero" class:day={sky.daylight} bind:this={element} style:--sky-h={`${layout.height}px`}>
  <svg
    class="sky-svg"
    viewBox={`0 0 ${layout.width} ${layout.height}`}
    role="img"
    aria-label={label}
    use:dragSky={{ enabled: layout.phone, onpan: pan }}
  >
    <defs>
      <linearGradient id="{uid}-gradient" x1="0" y1="0" x2="0" y2="1">
        {#each stops as stop (stop.offset)}<stop offset={stop.offset} stop-color={stop.color} />{/each}
      </linearGradient>
      <radialGradient id="{uid}-glow">
        <stop offset="0" stop-color="#ffe2b4" stop-opacity="0.5" />
        <stop offset="1" stop-color="#ffe2b4" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="{uid}-sun">
        <stop offset="0" stop-color="#fff6e0" stop-opacity="0.9" />
        <stop offset="0.25" stop-color="#fff1cf" stop-opacity="0.35" />
        <stop offset="1" stop-color="#fff1cf" stop-opacity="0" />
      </radialGradient>
      {#each ridges as [top, bottom], i (i)}
        <linearGradient id={`${uid}-ridge-${i}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={top} />
          <stop offset="1" stop-color={bottom} />
        </linearGradient>
      {/each}
      <filter id="{uid}-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
      <mask id="{uid}-parts" data-mask="sky-parts" maskUnits="userSpaceOnUse" x="0" y="0" width={layout.width} height={layout.height}>
        <rect width={layout.width} height={layout.height} fill="#fff" />
        <g filter="url(#{uid}-feather)" fill="#000">
          {#each holes as hole, i (i)}<rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="6" />{/each}
        </g>
        <!-- Feathered alone, a small word's hole is never fully dark at its middle, and the arc shows through faintly. -->
        <g fill="#000">
          {#each holes as hole, i (i)}
            {@const word = wordBox(hole)}
            <rect x={word.x} y={word.y} width={word.width} height={word.height} />
          {/each}
        </g>
      </mask>
    </defs>
    <rect width={layout.width} height={layout.horizonY + 10} fill="url(#{uid}-gradient)" />
    <g mask="url(#{uid}-parts)">
      {#each stars as { star, at } (star.name)}
        <circle
          class:tw={!still && star.mag < 2.2}
          cx={at.x.toFixed(1)}
          cy={at.y.toFixed(1)}
          r={starRadius(star.mag).toFixed(2)}
          fill={starColor(star.ci)}
          opacity={Math.min(1, 1.15 - star.mag * 0.16).toFixed(2)}
          style:--t={`${4 + ((star.az * 7) % 5)}s`}
          style:--d={`${-(star.alt % 4)}s`}
        />
      {/each}
      {#if arc}<path class="arc" d={arc} stroke-opacity={sky.daylight ? 0.7 : 0.55} />{/if}
      {#each ticks as tick (`${tick.scale}-${tick.lon}`)}
        <line
          class="tick"
          data-scale={tick.scale}
          x1={tick.x1.toFixed(1)}
          y1={tick.y1.toFixed(1)}
          x2={tick.x2.toFixed(1)}
          y2={tick.y2.toFixed(1)}
          stroke-opacity={tick.scale === 'gate' ? 0.48 : 0.6}
          stroke-width={tick.scale === 'gate' ? 0.8 : 1}
        />
      {/each}
      {#each spans as span (span.scale)}
        <path class="span" data-span={span.scale} data-body={selected} d={span.d} stroke-width={span.scale === 'gate' ? 2 : 1.4} />
      {/each}
      {#if meridian > 0 && meridian < layout.width}
        <line class="meridian" x1={meridian} y1="70" x2={meridian} y2={layout.horizonY} />
      {/if}
    </g>
    {#each bodies as { body, at } (body)}
      {#if body === 'moon'}
        <g class="moon body" use:selectBody={{ body, onselect }}>
          <circle class="glow" data-glow="moon" cx={at.x} cy={at.y} r={moonRadius * 2.6} fill="url(#{uid}-glow)" opacity="0.35" />
          <circle cx={at.x} cy={at.y} r={moonRadius} fill="#f4eedd" />
          <circle cx={at.x - moonRadius * 0.3} cy={at.y - moonRadius * 0.15} r={moonRadius * 0.32} fill="#c9c1ae" opacity="0.55" />
          <circle cx={at.x + moonRadius * 0.28} cy={at.y + moonRadius * 0.3} r={moonRadius * 0.22} fill="#c9c1ae" opacity="0.45" />
          {#if moonShade}<path d={moonShade} fill="rgb(10 14 28 / 0.86)" />{/if}
        </g>
      {:else if body === 'sun'}
        <g class="body" use:selectBody={{ body, onselect }}>
          <circle class="glow" data-glow="sun" cx={at.x} cy={at.y} r="60" fill="url(#{uid}-sun)" />
          <circle cx={at.x} cy={at.y} r="7" fill="#fff8e8" />
        </g>
      {:else}
        <circle
          class="body"
          cx={at.x}
          cy={at.y}
          r={SIZES[body] ?? 2}
          fill={COLORS[body] ?? '#fff4dc'}
          data-body={body}
          use:selectBody={{ body, onselect }}
        />
      {/if}
    {/each}
    {#each RIDGE_DEPTHS as i (i)}
      <path d={ridgeFor(layout, i)} fill={`url(#${uid}-ridge-${i})`} />
    {/each}
    <g fill="rgb(255 207 143 / 0.9)">
      {#each TOWN as i (i)}
        <rect x={layout.width * 0.71 + i * 7 + (i % 3) * 3} y={layout.horizonY + 6 + (i % 2) * 3} width="1.8" height="1.8" />
      {/each}
    </g>
    <rect y={layout.height - 2} width={layout.width} height="2" fill="#050507" />
    {#if mark}
      <g class="mark">
        <circle class:breathe={!still} cx={mark.at.x} cy={mark.at.y} r="34" fill="url(#{uid}-glow)" />
        <circle class="ring" cx={mark.at.x} cy={mark.at.y} r={mark.ring} data-marker={selected} />
        {#if mark.below}<circle cx={mark.at.x} cy={mark.at.y} r="2.4" fill="#ffe2b4" />{/if}
      </g>
    {/if}
  </svg>
  <div bind:this={words}>{@render children?.()}</div>
  <div class="tags" aria-hidden="true">
    {#each tags as tag (tag.key)}
      {#if tag.body}
        <div
          class="sky-tag"
          class:right={tag.right}
          class:on={tag.body === selected}
          data-sky-tag
          style:left={tag.right ? null : `${tag.x}px`}
          style:right={tag.right ? `${tag.x}px` : null}
          style:top={`${tag.y}px`}
          use:selectBody={{ body: tag.body, onselect }}
        >
          <span class="name">{tag.name}</span>{#if tag.sub}<span class="sub">{tag.sub}</span>{/if}
        </div>
      {:else}
        <div
          class="sky-tag"
          class:right={tag.right}
          class:star={tag.kind === 'star'}
          class:marker={tag.kind === 'marker'}
          data-sky-tag
          style:left={tag.right ? null : `${tag.x}px`}
          style:right={tag.right ? `${tag.x}px` : null}
          style:top={`${tag.y}px`}
        >
          <span class="name">{tag.name}</span>{#if tag.sub}<span class="sub">{tag.sub}</span>{/if}
        </div>
      {/if}
    {/each}
  </div>
  <p
    class="sky-drag-hint"
    class:shown={layout.phone}
    class:done={dragged}
    data-sky-text={hintFaded ? undefined : ''}
    aria-hidden="true"
    ontransitionend={() => (hintFaded = dragged)}
  >
    Drag the sky to look around
  </p>
</div>

<style>
  .sky-hero {
    position: relative;
    height: var(--sky-h, 660px);
    overflow: hidden;
  }

  .sky-svg {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
  }

  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.2;
  }

  .meridian {
    stroke: var(--arc);
    stroke-opacity: 0.2;
  }

  .tick,
  .span {
    fill: none;
    stroke: var(--arc);
  }

  .span {
    stroke-opacity: 0.95;
  }

  .body {
    cursor: pointer;
  }

  .glow,
  .mark {
    pointer-events: none;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.4;
  }

  .tw {
    animation: chart-twinkle var(--t, 5s) ease-in-out infinite;
    animation-delay: var(--d, 0s);
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .tw,
  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .tags {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
  }

  .sky-tag {
    position: absolute;
    white-space: nowrap;
    text-shadow:
      0 0 10px var(--night-0),
      0 0 22px var(--night-0);
    pointer-events: auto;
    cursor: pointer;
  }

  .sky-hero.day .sky-tag {
    text-shadow: var(--day-halo);
  }

  .sky-tag.right {
    text-align: right;
  }

  .sky-tag.star,
  .sky-tag.marker {
    pointer-events: none;
  }

  .name {
    display: block;
    font-size: 20px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.2;
    color: var(--ink);
  }

  .sub {
    display: block;
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    line-height: 18px;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .sky-hero.day .sub {
    color: var(--ink-2);
  }

  .sky-tag.star .name {
    font-size: 15px;
    color: var(--ink-3);
  }

  .sky-tag.on .name,
  .sky-tag.marker .name {
    color: var(--arc);
  }

  .sky-tag.on .sub,
  .sky-tag.marker .sub {
    color: var(--arc-soft);
  }

  .sky-tag.marker .name {
    font-size: 17px;
  }

  .sky-drag-hint {
    display: none;
    position: absolute;
    z-index: 2;
    right: 0;
    bottom: 18px;
    left: 0;
    margin: 0;
    font-size: 15px;
    font-style: italic;
    text-align: center;
    color: var(--ink-3);
    pointer-events: none;
    transition: opacity 0.6s var(--ease-out);
  }

  .sky-drag-hint.done {
    opacity: 0;
  }

  @media (pointer: coarse) {
    .sky-drag-hint.shown {
      display: block;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .tw,
    .breathe {
      animation: none;
    }
  }
</style>
