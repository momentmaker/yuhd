<script lang="ts">
import type { Earth } from '../../lib/earth/earth-session';
import type { EarthBody } from '../../lib/earth/strong-lines';
import type { Place } from '../../lib/places/places';
import type { RequestPlaces } from '../../lib/reading/menu';
import BirthEarth from './BirthEarth.svelte';
import PlaceSentence from './PlaceSentence.svelte';
import StrongLines from './StrongLines.svelte';

/** "Where you belong" on the menu (where-you-belong spec §2): the sentence, then the globe and its lines at once. */
type Props = {
  places: RequestPlaces;
  onplaces: (places: RequestPlaces) => void;
  search: (query: string) => Promise<Place[]>;
  /** Null until it is worked out. */
  earth: Earth | null;
  still: boolean;
};
let { places, onplaces, search, earth, still }: Props = $props();

let globe = $state<BirthEarth>();
let selected = $state<EarthBody | null>(null);
let every = $state(false);
</script>

<PlaceSentence {places} onchange={onplaces} {search} />
{#if earth}
  <BirthEarth bind:this={globe} bind:selected {earth} {every} {still} />
  <StrongLines belonging={earth.belonging} {selected} bind:every onchoose={(body) => globe?.choose(body)} />
{:else}
  <p class="earth-wait" role="status">Drawing the lines of your birth sky…</p>
{/if}

<style>
  .earth-wait {
    min-height: 200px;
    margin: 0;
    font-size: 17px;
    font-style: italic;
    color: var(--ink-3);
  }
</style>
