<script lang="ts">
import { onMount } from 'svelte';
import { bodyOfId, type SkyBody } from '../../lib/chart/links';
import { type Hole, nodesMeeting, textHoles, wordBox } from '../../lib/chart/text-holes';
import { threadReach } from '../../lib/chart/threads';
import { BAND_HEIGHT, type Point } from '../../lib/reading/band';
import { markThread } from '../../lib/reading/threads';

/**
 * The threads from an open mark to its bodies on the band (the comps' decision 3), parted around the words they cross
 * (Sky Parts). A thread runs in the gap under its own line, so its own paragraph is never parted around. `redraw`
 * changes when the page does, so a thread from a mark that has gone goes with it.
 */
type Props = { homes: ReadonlyMap<SkyBody, Point> | null; redraw: unknown };
let { homes, redraw }: Props = $props();

/** The words a thread may cross on its way up: the running head and nav, the contents, the page's text, the band's names. */
const WORDS = '.reading-screen :is(p, li, h1, h2, h3, blockquote, a, button), .band text';
const OPEN = '.leaf .pt[aria-expanded="true"][data-status="found"]';

let threads = $state.raw<string[]>([]);
let start = $state.raw<Point | null>(null);
let holes = $state.raw<Hole[]>([]);
let view = $state.raw({ width: 0, height: 0 });
let frame = 0;
const uid = $props.id();

function bodiesOf(mark: Element): SkyBody[] {
  const ids = mark.getAttribute('data-ids')?.split(' ') ?? [];
  return [...new Set(ids.map(bodyOfId).filter((body) => body !== null))];
}

type Drawn = { threads: string[]; start: Point; holes: Hole[] };

/** The open mark's threads and the words they part around; none while no found mark below the band is open. */
function measure(): Drawn | null {
  const mark = document.querySelector(OPEN);
  const block = mark?.closest('p, li, blockquote');
  const leaf = mark?.closest('.leaf');
  if (!homes || !mark || !block || !leaf) return null;
  const box = mark.getBoundingClientRect();
  if (box.bottom < BAND_HEIGHT) return null;
  const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const room = {
    line: Number.parseFloat(getComputedStyle(block).lineHeight) || 32,
    pageRight: leaf.getBoundingClientRect().right,
  };
  // A body the band holds off the screen gets no thread: it would run off the edge to nothing.
  const ends = bodiesOf(mark)
    .flatMap((body) => homes?.get(body) ?? [])
    .filter((home) => home.x >= 0 && home.x <= view.width);
  if (ends.length === 0) return null;
  const reach = threadReach([from, ...ends, { x: room.pageRight + 14, y: from.y }], view);
  const crossed = nodesMeeting(document.querySelectorAll(WORDS), reach).filter(
    (node) => !node.contains(block) && !block.contains(node),
  );
  return { threads: ends.map((to) => markThread(from, to, room)), start: from, holes: textHoles(crossed) };
}

function draw(): void {
  frame = 0;
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  // Only a resize changes the view: a scroll with no mark open writes nothing, so it costs nothing.
  if (width !== view.width || height !== view.height) view = { width, height };
  const drawn = measure();
  if (!drawn && threads.length === 0) return;
  threads = drawn?.threads ?? [];
  start = drawn?.start ?? null;
  holes = drawn?.holes ?? [];
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  // A mark opens or closes on a click or a key: the page has changed by the next frame.
  addEventListener('click', schedule);
  addEventListener('keyup', schedule);
  return () => {
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    removeEventListener('click', schedule);
    removeEventListener('keyup', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void homes;
  void redraw;
  schedule();
});
</script>

<svg class="reading-threads" viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
  <defs>
    <filter id="{uid}-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
    <mask id="{uid}-parts" data-mask maskUnits="userSpaceOnUse" x="0" y="0" width={view.width} height={view.height}>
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
    </mask>
  </defs>
  <g mask="url(#{uid}-parts)">
    {#each threads as d, i (i)}<path class="thread" {d} data-reading-thread />{/each}
  </g>
  {#if start}<circle class="ring" cx={start.x} cy={start.y} r="9" />{/if}
</svg>

<style>
  .reading-threads {
    position: fixed;
    z-index: 5;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .thread {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.62;
    stroke-width: 1;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.25;
  }

  @media print {
    .reading-threads {
      display: none;
    }
  }
</style>
