<script lang="ts">
import type { Earth } from '../../lib/earth/earth-session';
import type { EarthBody } from '../../lib/earth/strong-lines';
import type { Place } from '../../lib/places/places';
import { isSamePlace, type Lived, type RequestPlaces } from '../../lib/reading/menu';
import BirthEarth from './BirthEarth.svelte';
import LivedList from './LivedList.svelte';
import LivedPlaces from './LivedPlaces.svelte';
import PlaceSentence from './PlaceSentence.svelte';
import StrongLines from './StrongLines.svelte';

/** "Where you belong" on the menu (where-you-belong spec §2): the sentence, then the globe and its lines at once. */
type Props = {
  places: RequestPlaces;
  onplaces: (places: RequestPlaces) => void;
  search: (query: string) => Promise<Place[]>;
  /** Null until it is worked out. */
  earth: Earth | null;
  /** The years there have been to live in: the birth's and this one. */
  years: { first: number; last: number };
  still: boolean;
};
let { places, onplaces, search, earth, years, still }: Props = $props();

let globe = $state<BirthEarth>();
let selected = $state<EarthBody | null>(null);
let every = $state(false);
/** What the lines say of the places lived in waits until the visitor has said which felt most like home. */
let answered = $state(false);

/** A home that has changed is no longer the one that felt most like home. */
function settle(next: RequestPlaces): void {
  const { home, lived } = next;
  const moved = lived?.felt === 'home' && !isSamePlace(home, places.home);
  onplaces(moved ? { ...next, lived: { ...lived, felt: null } } : next);
}

function live(lived: Lived | undefined): void {
  if (JSON.stringify(lived) === JSON.stringify(places.lived)) return;
  const { home, wonder } = places;
  onplaces({ home, wonder, ...(lived ? { lived } : {}) });
}
</script>

<PlaceSentence {places} onchange={settle} {search} />
{#if earth && earth.belonging.sure !== 'day'}
  <LivedPlaces
    {places}
    born={earth.places[0]?.name ?? 'Where you were born'}
    {years}
    {search}
    onchange={live}
    onanswer={(done) => (answered = done)}
  />
  {#if answered && earth.belonging.lived}
    <div class="looking-back">
      <LivedList belonging={earth.belonging} onchoose={(body) => void globe?.light(body, { bring: true })} />
    </div>
  {/if}
{/if}
{#if earth}
  <BirthEarth bind:this={globe} bind:selected {earth} {every} {still} />
  <StrongLines belonging={earth.belonging} {selected} bind:every onchoose={(body) => globe?.choose(body)} />
{:else}
  <p class="earth-wait" role="status">Drawing the lines of your birth sky…</p>
{/if}

<style>
  .looking-back {
    margin: -8px 0 30px;
  }

  .earth-wait {
    min-height: 200px;
    margin: 0;
    font-size: 17px;
    font-style: italic;
    color: var(--ink-3);
  }
</style>
