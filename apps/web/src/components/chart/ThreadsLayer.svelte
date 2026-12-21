<script lang="ts">
import { onMount } from 'svelte';
import type { Point } from '../../lib/chart/sky-view';
import { type Hole, nodesMeeting, textHoles, wordBox } from '../../lib/chart/text-holes';
import { type Rail, type Thread, threadPath, threadRail, threadReach } from '../../lib/chart/threads';

type Props = {
  hero: HTMLElement | null;
  marker: Point | null;
  bandDot: Point | null;
  bandShown: boolean;
  phone: boolean;
  still: boolean;
  paused: boolean;
  redraw: unknown;
};
let { hero, marker, bandDot, bandShown, phone, still, paused, redraw }: Props = $props();

let svg = $state<SVGSVGElement | null>(null);
let threads = $state.raw<Thread[]>([]);
let holes = $state.raw<Hole[]>([]);
let rails = $state.raw<Rail[]>([]);
let view = $state.raw({ width: 0, height: 0 });
let frame = 0;
const uid = $props.id();
/** The words on the sky, and the chart's words below it, which the threads part around (Sky Parts). */
const WORDS = '[data-sky-tag], [data-sky-text], [data-thread-part]';
/** A chart figure still gathering from stardust: light that lands on it would point at nothing yet. */
const GATHERING = '[data-gather]:not([data-gathered])';

function target(): Point | null {
  const box = hero?.getBoundingClientRect();
  if (box && box.bottom > 60 && marker) return { x: box.left + marker.x, y: box.top + marker.y };
  return bandShown && bandDot ? bandDot : null;
}

function draw(): void {
  frame = 0;
  view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const to = target();
  if (!to) {
    threads = [];
    holes = [];
    rails = [];
    return;
  }
  const readings = [...document.querySelectorAll('[data-thread="reading"]')];
  const firstTop = readings[0]?.getBoundingClientRect().top ?? null;
  const sources = [
    ...readings.map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left, y: r.top, strong: true, waiting: node.closest(GATHERING) !== null };
    }),
    ...[...document.querySelectorAll('[data-lit]')].flatMap((node) => {
      const r = node.getBoundingClientRect();
      if (r.bottom < 60 || r.top > view.height) return [];
      return [
        {
          x: r.left + r.width / 2,
          y: node.hasAttribute('data-lit-edge') ? r.top : r.top + r.height / 2,
          strong: false,
          waiting: node.closest(GATHERING) !== null,
        },
      ];
    }),
  ];
  const shown = sources.filter((s) => s.y >= to.y + 8 && s.y <= view.height + 40);
  threads = shown.map((s) => ({
    from: { x: s.x, y: s.y },
    strong: s.strong,
    waiting: s.waiting,
    d: threadPath({ x: s.x, y: s.y }, to, { phone, strong: s.strong, firstTop }),
  }));
  rails = shown.flatMap((s) => threadRail({ x: s.x, y: s.y }, to, { phone, strong: s.strong, firstTop }) ?? []);
  if (threads.length === 0) {
    holes = [];
    return;
  }
  const reach = threadReach([to, ...threads.map((thread) => thread.from)], view);
  holes = textHoles(nodesMeeting(document.querySelectorAll(WORDS), reach));
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  document.addEventListener('gathered', schedule);
  return () => {
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    document.removeEventListener('gathered', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void redraw;
  void marker;
  void bandDot;
  void bandShown;
  void hero;
  schedule();
});

$effect(() => {
  if (!svg) return;
  if (paused) svg.pauseAnimations();
  else svg.unpauseAnimations();
});
</script>

<svg bind:this={svg} class="chart-threads" viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
  <defs>
    <filter id="{uid}-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
    <mask id="{uid}-parts" data-mask="thread-parts" maskUnits="userSpaceOnUse" x="0" y="0" width={view.width} height={view.height}>
      <rect width={view.width} height={view.height} fill="#fff" />
      <g filter="url(#{uid}-feather)" fill="#000">
        {#each holes as hole, i (i)}<rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="6" />{/each}
      </g>
      <!-- Feathered alone, a small word's hole is never fully dark at its middle, and the thread shows through faintly. -->
      <g fill="#000">
        {#each holes as hole, i (i)}
          {@const word = wordBox(hole)}
          <rect x={word.x} y={word.y} width={word.width} height={word.height} />
        {/each}
      </g>
      <!-- A phone's rail runs beside the readings' words, never through them: their feathered parts would only dim it. -->
      <g fill="#fff">
        {#each rails as rail, i (i)}<rect x={rail.x - 2} y={rail.top} width="4" height={rail.bottom - rail.top} />{/each}
      </g>
    </mask>
  </defs>
  <g mask="url(#{uid}-parts)">
    {#each threads as thread, i (i)}
      <path
        class="thread"
        class:waiting={thread.waiting}
        d={thread.d}
        fill="none"
        stroke="#ffe2b4"
        stroke-opacity={thread.strong ? 0.8 : 0.42}
        stroke-width="1"
        data-thread-path
      />
      {#if !still && thread.strong && !thread.waiting}
        <circle class="pulse" r="2" fill="#ffe2b4" data-pulse>
          <animateMotion dur="3.6s" repeatCount="indefinite" path={thread.d} />
        </circle>
      {/if}
    {/each}
  </g>
  <!-- The dots mark where the threads start, on the figures; a word beside one parts its line, never the dot. -->
  {#each threads as thread, i (i)}
    <circle
      class="thread"
      class:waiting={thread.waiting}
      cx={thread.from.x}
      cy={thread.from.y}
      r="3.2"
      fill="#ffe2b4"
    />
    <circle
      class="thread"
      class:waiting={thread.waiting}
      cx={thread.from.x}
      cy={thread.from.y}
      r="9"
      fill="none"
      stroke="#ffe2b4"
      stroke-opacity="0.25"
    />
  {/each}
</svg>

<style>
  .chart-threads {
    position: fixed;
    z-index: 4;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .thread {
    transition: opacity 0.28s var(--ease-out);
  }

  /* Only the fade in is eased: a thread whose chart is gathering hides at once. */
  .waiting {
    opacity: 0;
    transition: none;
  }

  /* A pulse sets out only once its thread has faded in. */
  .pulse {
    animation: after-the-fade 0.28s step-end;
  }

  @keyframes after-the-fade {
    from {
      opacity: 0;
    }
  }
</style>
