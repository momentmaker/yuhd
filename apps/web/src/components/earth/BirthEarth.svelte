<script lang="ts">
import { onMount, untrack } from 'svelte';
import type { PlaceSlot } from '../../lib/earth/belonging';
import type { Earth, EarthPlace } from '../../lib/earth/earth-session';
import { globeCaption, globeWords, skyWords, standingCaption } from '../../lib/earth/page-words';
import { skyThere } from '../../lib/earth/sky-there';
import type { GeoPoint } from '../../lib/earth/sphere';
import type { EarthBody } from '../../lib/earth/strong-lines';
import { type EarthHit, EarthView } from '../../scripts/earth/earth-view';

/**
 * The Earth at a birth (where-you-belong spec §7 and §8): a globe to turn, its seven lines to choose from, and the sky
 * from the ground of any marked place. Everything it shows is also said in words, here and in `StrongLines`.
 */
type Props = {
  earth: Earth;
  selected?: EarthBody | null;
  /** The other 21 lines are drawn too. */
  every?: boolean;
  still: boolean;
};
let { earth, selected = $bindable(null), every = false, still }: Props = $props();

let stage = $state<HTMLDivElement>();
let globe = $state<HTMLCanvasElement>();
let sky = $state<HTMLCanvasElement>();
let hills = $state<HTMLCanvasElement>();
let names = $state<HTMLDivElement>();
let view = $state.raw<EarthView | null>(null);
/** The opening waits until the globe is on the screen, so nobody scrolls down to find it already played. */
let opened = $state(false);
let standing = $state<PlaceSlot | null>(null);
let lifted = $state(false);
let facing = $state.raw<GeoPoint>({ lat: 0, lon: 0 });
let shown: Earth | null = null;

const belonging = $derived(earth.belonging);
const ground = $derived(belonging.places.find((place) => place.slot === standing) ?? null);
const groundClock = $derived(earth.places.find((place) => place.key === standing) ?? null);
const daylight = $derived(ground !== null && skyThere(belonging.lines, belonging.sweepDeg, ground).sunUp);
const caption = $derived(
  groundClock
    ? standingCaption(belonging, earth.at, groundClock)
    : globeCaption(belonging, earth.at, earth.places[0] ?? { name: '', timeZone: 'UTC' }),
);
const words = $derived(ground ? skyWords(ground, belonging) : globeWords(belonging, selected));
/** Each place once: a visitor may live where they were born. With no hour there is no sky to stand under. */
const grounds = $derived(
  belonging.sure === 'day'
    ? []
    : earth.places.filter((place, i) => earth.places.findIndex((p) => samePoint(p, place)) === i),
);
const facingWords = $derived.by(() => {
  const degrees = (value: number, over: string, under: string): string =>
    `${Math.abs(Math.round(value))}° ${value < 0 ? under : over}`;
  return `Facing ${degrees(facing.lat, 'north', 'south')}, ${degrees(facing.lon, 'east', 'west')}`;
});

const samePoint = (a: GeoPoint, b: GeoPoint): boolean => a.lat === b.lat && a.lon === b.lon;

const BRING_CHECK_MS = 800;

/** Brings the whole picture into view. A page still moving cancels a smooth scroll, so it looks again. */
function bring(): void {
  const off = (): number | null => {
    if (!stage) return null;
    const box = stage.getBoundingClientRect();
    if (box.top >= 0 && box.bottom <= innerHeight) return null;
    return box.top - Math.max(12, Math.min(96, (innerHeight - box.height) / 3));
  };
  const by = off();
  if (by === null) return;
  scrollBy({ top: by, behavior: still ? 'instant' : 'smooth' });
  setTimeout(() => {
    const left = off();
    if (left !== null) scrollBy({ top: left, behavior: 'instant' });
  }, BRING_CHECK_MS);
}

/** Asked for something before it was ever on the screen, the globe is drawn as it is once its opening has played. */
function skipOpening(): void {
  if (!view || shown) return;
  shown = earth;
  opened = true;
  void view.show(earth, false);
}

/** Lights a body's line and turns the Earth to it; from the ground, it comes back up first. Null lets the line go. */
export async function light(body: EarthBody | null, options: { bring?: boolean; turn?: boolean } = {}): Promise<void> {
  skipOpening();
  selected = body;
  if (options.bring) bring();
  if (standing !== null && body !== null) await leave();
  await view?.choose(body, options.turn ?? true);
}

/** Chooses a line, or lets it go when it is the one chosen. */
export function choose(body: EarthBody): void {
  void light(selected === body ? null : body, { bring: true });
}

export async function stand(slot: PlaceSlot): Promise<void> {
  const place = earth.places.find((p) => p.key === slot);
  if (!place || belonging.sure === 'day') return;
  skipOpening();
  standing = slot;
  bring();
  await view?.stand(place);
}

async function leave(): Promise<void> {
  standing = null;
  await view?.rise();
}

function lift(): void {
  lifted = !lifted;
  view?.lift(lifted);
}

function hit(on: EarthHit | null): void {
  if (on?.kind === 'place') void stand(on.key);
  else if (on === null) void light(null);
  else void light(on.body === selected ? null : on.body, { turn: on.kind === 'body' });
}

const TURNS: Readonly<Record<string, readonly [lat: number, lon: number]>> = {
  ArrowLeft: [0, -12],
  ArrowRight: [0, 12],
  ArrowUp: [10, 0],
  ArrowDown: [-10, 0],
};
function key(event: KeyboardEvent): void {
  const turn = TURNS[event.key];
  if (!turn || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  view?.turnBy(...turn);
}

onMount(() => {
  if (!stage || !globe || !sky || !hills || !names) return;
  const root = stage;
  const made = new EarthView(root, { globe, sky, hills }, names, {
    still,
    onhit: hit,
    onrest: (at) => {
      facing = at;
    },
  });
  view = made;
  const fitStage = (): void => {
    root.style.height = `${made.resize(Math.round(root.clientWidth))}px`;
  };
  fitStage();
  const sized = new ResizeObserver(fitStage);
  sized.observe(root);
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      opened = true;
    },
    { threshold: 0.3 },
  );
  if (still) opened = true;
  else seen.observe(root);
  return () => {
    sized.disconnect();
    seen.disconnect();
    made.destroy();
  };
});

$effect(() => {
  const next = earth;
  if (!view || !opened) return;
  const showing = view;
  untrack(() => {
    const before = shown;
    shown = next;
    void showing.show(next, true);
    if (!before) return;
    const isNewTo = (known: readonly GeoPoint[]) => (place: GeoPoint) => !known.some((p) => samePoint(p, place));
    const added = next.places.find(isNewTo(before.places));
    const toSee = added ?? next.life.find(isNewTo([...before.places, ...before.life]));
    if (standing !== null) followGround(before, next, added);
    else if (toSee) void showing.lookAtPlace(toSee);
  });
});

/**
 * Keeps the ground under the visitor as the sentence changes: the place they stand in may have moved up a blank when an
 * earlier one was taken out; changed for another, the sky turns to that one; taken out, they come back up.
 */
function followGround(before: Earth, next: Earth, added: EarthPlace | undefined): void {
  const was = before.places.find((place) => place.key === standing);
  const moved = was && next.places.find((place) => samePoint(place, was));
  if (moved) standing = moved.key;
  else if (added && added.key === standing) void view?.stand(added);
  else void leave();
}

$effect(() => view?.showEvery(every));
</script>

<div class="birth-earth" class:standing={standing !== null}>
  <figure>
    <div
      class="earth-stage"
      role="slider"
      tabindex="0"
      aria-label="Turn the Earth"
      aria-valuemin={-180}
      aria-valuemax={180}
      aria-valuenow={Math.round(facing.lon)}
      aria-valuetext={facingWords}
      aria-disabled={standing !== null}
      data-own-drag
      bind:this={stage}
      onkeydown={key}
    >
      <canvas class="sky-there" bind:this={sky}></canvas>
      <canvas class="globe" bind:this={globe}></canvas>
      <canvas class="hills-there" bind:this={hills}></canvas>
      <div class="names" bind:this={names}></div>
    </div>
    <figcaption>{caption}</figcaption>
  </figure>
  <p class="saying" role="status">{words}</p>
  {#if grounds.length > 0}
    <div class="stands">
      {#if !ground}<span aria-hidden="true">Stand in</span>{/if}
      {#each grounds as place (place.key)}
        {#if ground}
          <button type="button" class="stand-place" aria-pressed={standing === place.key} onclick={() => void stand(place.key)}
            >{place.name}</button
          >
        {:else}
          <button type="button" class="quiet" aria-label="Stand in {place.name}" onclick={() => void stand(place.key)}
            >{place.name}</button
          >
        {/if}
      {/each}
      {#if ground}
        {#if daylight}
          <button type="button" class="quiet" onclick={lift}>{lifted ? 'Let the daylight back' : 'Lift the daylight'}</button>
        {/if}
        <button type="button" class="quiet" onclick={() => void leave()}>Back to the Earth</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  figure {
    margin: 0;
  }

  .earth-stage {
    position: relative;
    overflow: hidden;
    margin: 0 -20px;
    /* Reserved until the script fits it, at the shape it will have, so nothing under it moves. */
    aspect-ratio: 1 / 1.02;
    max-height: 520px;
    outline: none;
    cursor: grab;
    /* Up and down belongs to the page's scroll; sideways turns the Earth. */
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    mask: linear-gradient(transparent, #000 60px);
  }

  .earth-stage:active {
    cursor: grabbing;
  }

  .standing .earth-stage {
    cursor: default;
  }

  .earth-stage:focus-visible + figcaption {
    outline: 1px solid var(--arc);
    outline-offset: 6px;
  }

  canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }

  .sky-there,
  .hills-there {
    opacity: 0;
  }

  .names {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .names :global(span) {
    position: absolute;
    top: 0;
    left: 0;
    font-size: 14px;
    font-style: italic;
    line-height: 20px;
    color: var(--ink-2);
    text-shadow:
      0 0 3px var(--night-0),
      0 0 8px var(--night-0),
      0 0 16px var(--night-0);
    white-space: nowrap;
    transition: opacity 0.3s var(--ease-out);
  }

  .names :global(.mine) {
    font-size: 16px;
    color: var(--ink);
  }

  .names :global(.lived) {
    font-size: 14px;
    color: var(--ink-2);
  }

  .names :global(.line) {
    font-size: 14px;
    color: var(--arc-soft);
  }

  .names :global(.thin) {
    font-size: 13px;
    color: var(--ink-3);
  }

  .names :global(.near),
  .names :global(.on) {
    color: var(--arc);
  }

  .names :global(.line.on) {
    font-size: 16px;
  }

  .names :global(.there) {
    font-size: 17px;
    color: var(--ink);
    text-shadow: var(--day-halo);
  }

  figcaption {
    width: fit-content;
    margin: 10px auto 0;
    font: 520 13px/1.5 var(--face-caps);
    letter-spacing: 0.11em;
    text-align: center;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .saying {
    max-width: 46ch;
    min-height: 4.4em;
    margin: 8px auto 0;
    font-size: 17px;
    font-style: italic;
    line-height: 1.45;
    text-align: center;
    text-wrap: balance;
    color: var(--ink-2);
  }

  .stands {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 20px;
    align-items: baseline;
    justify-content: center;
    margin-top: 10px;
    font-size: 17px;
    font-style: italic;
    color: var(--ink-3);
  }

  .stands button {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-style: normal;
    color: var(--ink-2);
    cursor: pointer;
    transition:
      color 0.25s var(--ease-out),
      text-decoration-color 0.25s var(--ease-out);
  }

  .stands .quiet {
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.24em;
  }

  .stands button:hover {
    color: var(--ink);
    text-decoration-color: var(--arc);
  }

  .stands .stand-place {
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
  }

  .stands .stand-place[aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  @media (min-width: 860px) {
    /* On a wide page the sky has no edge: it fades into the ground on every side, so it never reads as a box. */
    .earth-stage {
      margin: 0 -24px;
      aspect-ratio: 1 / 0.73;
      mask:
        linear-gradient(90deg, transparent, #000 110px calc(100% - 110px), transparent),
        linear-gradient(transparent, #000 90px);
      mask-composite: intersect;
    }

    .names :global(span) {
      font-size: 15px;
    }

    .saying {
      min-height: 3em;
      font-size: 18px;
    }
  }
</style>
