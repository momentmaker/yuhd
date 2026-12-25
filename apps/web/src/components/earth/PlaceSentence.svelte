<script lang="ts">
import { tick } from 'svelte';
import type { Place } from '../../lib/places/places';
import { MAX_WONDER, type PlaceRef, type RequestPlaces } from '../../lib/reading/menu';
import CityBlank from './CityBlank.svelte';

/**
 * "I live in ___, and I wonder about ___." (where-you-belong spec §2): two blanks, both optional; the second takes up
 * to three places, one after another.
 */
type Props = {
  places: RequestPlaces;
  onchange: (places: RequestPlaces) => void;
  /** Finds cities by name; it rejects when the list can't be loaded. */
  search: (query: string) => Promise<Place[]>;
};
let { places, onchange, search }: Props = $props();
const uid = $props.id();

let note = $state('');
/** Another blank was asked for, after the last place wondered about. */
let adding = $state(false);
let last = $state<CityBlank>();

const wonder = $derived<(PlaceRef | null)[]>(
  places.wonder.length === 0 || (adding && places.wonder.length < MAX_WONDER)
    ? [...places.wonder, null]
    : [...places.wonder],
);
const joiner = (i: number): string => (i === 0 ? '' : i === wonder.length - 1 ? ' and ' : ', ');

function wonderAbout(at: number, place: PlaceRef): string | null {
  if (places.wonder.some((w, i) => i !== at && w.lat === place.lat && w.lon === place.lon)) {
    return `${place.name} is already here.`;
  }
  adding = false;
  onchange({ ...places, wonder: places.wonder.toSpliced(at, 1, place) });
  return null;
}

function forget(at: number): void {
  adding = false;
  if (places.wonder[at]) onchange({ ...places, wonder: places.wonder.toSpliced(at, 1) });
}

function liveIn(place: PlaceRef): null {
  onchange({ ...places, home: place });
  return null;
}

async function addAnother(): Promise<void> {
  adding = true;
  await tick();
  last?.focus();
}
</script>

<div class="place-sentence">
  <div class="line">
    I live in <CityBlank
      value={places.home}
      label="Where you live"
      {search}
      onpick={liveIn}
      onempty={() => {
        if (places.home) onchange({ ...places, home: null });
      }}
      onnote={(text) => (note = text)}
      noteId="{uid}-note"
    />, and I wonder about {#each wonder as place, i (i)}{joiner(i)}<CityBlank
        bind:this={last}
        value={place}
        label={i === 0 ? 'A place you wonder about' : 'Another place you wonder about'}
        {search}
        onpick={(picked) => wonderAbout(i, picked)}
        onempty={() => forget(i)}
        onnote={(text) => (note = text)}
        noteId="{uid}-note"
      />{/each}.{#if places.wonder.length > 0 && places.wonder.length < MAX_WONDER && !adding}{' '}<button
        type="button"
        class="another"
        onclick={() => void addAnother()}>Add another</button
      >{/if}
  </div>
  <p id="{uid}-note" role="status">
    {note || 'Both are optional. They stay on this device, and go only where your prompt goes.'}
  </p>
</div>

<style>
  .place-sentence {
    margin: 0 0 26px;
  }

  .line {
    position: relative;
    font-size: clamp(22px, 3vw, 27px);
    font-weight: 330;
    line-height: 1.75;
    color: var(--ink-2);
  }

  .another {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 17px;
    font-style: italic;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.24em;
    cursor: pointer;
  }

  .another:hover {
    text-decoration-color: var(--arc);
  }

  p {
    margin: 10px 0 0;
    font-size: 16px;
    font-style: italic;
    line-height: 1.45;
    color: var(--ink-3);
  }
</style>
