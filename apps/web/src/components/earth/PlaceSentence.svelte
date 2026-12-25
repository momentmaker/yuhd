<script lang="ts">
import { tick } from 'svelte';
import type { Place } from '../../lib/places/places';
import { MAX_WONDER, type PlaceRef, type RequestPlaces } from '../../lib/reading/menu';

/**
 * "I live in ___, and I wonder about ___." (where-you-belong spec §2): two blanks in the birth form's manner, each a
 * city picked from the list, both optional; the second takes up to three places, one after another.
 */
type Props = {
  places: RequestPlaces;
  onchange: (places: RequestPlaces) => void;
  /** Finds cities by name; it rejects when the list can't be loaded. */
  search: (query: string) => Promise<Place[]>;
};
let { places, onchange, search }: Props = $props();
const uid = $props.id();

const MOST_SHOWN = 6;
const NOT_LISTED = 'Not listed? Pick the nearest town.';

/** A blank by its number: 0 is home, 1 to 3 the places wondered about. */
let active = $state<number | null>(null);
let typed = $state('');
let found = $state.raw<Place[]>([]);
let highlighted = $state(-1);
let note = $state('');
/** Another blank was asked for, after the last place wondered about. */
let adding = $state(false);
let root = $state<HTMLDivElement>();

const wonder = $derived<(PlaceRef | null)[]>(
  places.wonder.length === 0 || (adding && places.wonder.length < MAX_WONDER)
    ? [...places.wonder, null]
    : [...places.wonder],
);
const valueAt = (blank: number): PlaceRef | null => (blank === 0 ? places.home : (places.wonder[blank - 1] ?? null));
const joiner = (i: number): string => (i === 0 ? '' : i === wonder.length - 1 ? ' and ' : ', ');

function set(blank: number, place: PlaceRef | null): void {
  if (blank === 0) {
    onchange({ ...places, home: place });
    return;
  }
  const next = [...places.wonder];
  if (place) next[blank - 1] = place;
  else next.splice(blank - 1, 1);
  adding = false;
  onchange({ ...places, wonder: next });
}

function close(): void {
  found = [];
  highlighted = -1;
}

function open(blank: number, input: HTMLInputElement): void {
  active = blank;
  typed = valueAt(blank)?.name ?? '';
  close();
  void tick().then(() => input.select());
}

async function type(): Promise<void> {
  const query = typed;
  highlighted = -1;
  if (query.trim() === '') {
    close();
    note = '';
    return;
  }
  try {
    const places = await search(query);
    if (typed !== query || active === null) return;
    found = places.slice(0, MOST_SHOWN);
    note = found.length === 0 ? `No match. ${NOT_LISTED}` : NOT_LISTED;
  } catch {
    if (typed !== query) return;
    close();
    note = "Places didn't load. Check your connection and type again.";
  }
}

function pick(place: Place, input?: HTMLInputElement | null): void {
  const blank = active;
  if (blank === null) return;
  const { name, label, lat, lon } = place;
  close();
  if (blank > 0 && places.wonder.some((w, i) => i !== blank - 1 && w.lat === lat && w.lon === lon)) {
    // Back to what the blank held: left empty, it would let that place go.
    typed = valueAt(blank)?.name ?? '';
    note = `${name} is already here.`;
    return;
  }
  typed = name;
  note = '';
  set(blank, { name, label, lat, lon });
  input?.blur();
}

/** Emptied, a blank lets its place go; left half typed, it keeps the one it had. */
function leave(blank: number): void {
  if (active !== blank) return;
  const kept = valueAt(blank);
  if (typed.trim() === '' && kept) set(blank, null);
  else if (typed.trim() !== '' && typed !== kept?.name) note = 'Pick a city from the list to add it.';
  else note = '';
  if (typed.trim() === '' && blank > 0) adding = false;
  active = null;
  typed = '';
  close();
}

function key(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
  if (event.key === 'Escape') {
    close();
    return;
  }
  if (found.length === 0) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    highlighted = Math.max(0, Math.min(found.length - 1, highlighted + step));
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const place = found[Math.max(0, highlighted)];
    if (place) pick(place, event.currentTarget);
  }
}

async function addAnother(): Promise<void> {
  adding = true;
  await tick();
  root?.querySelector<HTMLInputElement>('.city:last-of-type input')?.focus();
}
</script>

{#snippet city(blank: number, label: string)}
  {@const value = valueAt(blank)}
  <span class="city" class:chosen={value !== null} class:typing={active === blank}
    ><span class="shown" aria-hidden="true">{value?.name ?? 'city'}</span><input
      type="text"
      role="combobox"
      autocomplete="off"
      autocapitalize="words"
      spellcheck="false"
      aria-label={label}
      aria-autocomplete="list"
      aria-expanded={active === blank && found.length > 0}
      aria-controls="{uid}-cities"
      aria-activedescendant={active === blank && highlighted >= 0 ? `${uid}-city-${highlighted}` : undefined}
      aria-describedby="{uid}-note"
      title={value?.label}
      bind:value={() => (active === blank ? typed : (value?.name ?? '')), (text) => (typed = text)}
      onfocus={(event) => open(blank, event.currentTarget)}
      oninput={() => void type()}
      onkeydown={key}
      onblur={() => leave(blank)}
    /></span
  >
{/snippet}

<div class="place-sentence" bind:this={root}>
  <p>
    I live in {@render city(0, 'Where you live')}, and I wonder about {#each wonder as _, i (i)}{joiner(i)}{@render city(
        i + 1,
        i === 0 ? 'A place you wonder about' : 'Another place you wonder about',
      )}{/each}.{#if places.wonder.length > 0 && places.wonder.length < MAX_WONDER && !adding}{' '}<button
        type="button"
        class="another"
        onclick={() => void addAnother()}>Add another</button
      >{/if}
  </p>
  <ul id="{uid}-cities" role="listbox" aria-label="Cities" hidden={found.length === 0}>
    {#each found as place, i (`${place.label} ${place.lat} ${place.lon}`)}
      <!-- The mouse going down, not a click: by then the field would have lost its focus, and the list with it. -->
      <li
        id="{uid}-city-{i}"
        role="option"
        aria-selected={i === highlighted}
        onmousedown={(event) => {
          event.preventDefault();
          pick(place, root?.querySelector<HTMLInputElement>('input:focus'));
        }}
      >
        {place.label}
      </li>
    {/each}
  </ul>
  <p class="about" id="{uid}-note" role="status">
    {note || 'Both are optional. They stay on this device, and go only where your prompt goes.'}
  </p>
</div>

<style>
  .place-sentence {
    position: relative;
    margin: 0 0 26px;
  }

  p {
    margin: 0;
    font-size: clamp(22px, 3vw, 27px);
    font-weight: 330;
    line-height: 1.75;
    color: var(--ink-2);
  }

  .city {
    position: relative;
    display: inline-block;
    max-width: 100%;
    min-width: 3em;
    padding: 0 3px 2px;
    border-bottom: 1px solid var(--ink-3);
    line-height: 1.25;
    transition: border-color 0.4s var(--ease-out);
  }

  .city.chosen {
    min-width: 0;
  }

  .shown {
    font-style: italic;
    color: var(--ink-3);
  }

  .chosen .shown {
    font-weight: 420;
    color: var(--ink);
  }

  .city:hover {
    border-bottom-color: var(--ink-2);
  }

  .city.typing {
    min-width: 8em;
    border-bottom-color: var(--arc);
    background: rgb(255 226 180 / 0.06);
  }

  .typing .shown {
    visibility: hidden;
  }

  input {
    position: absolute;
    inset: -6px 0;
    width: 100%;
    padding: 0 3px;
    border: 0;
    outline: none;
    background: transparent;
    font: inherit;
    font-style: italic;
    color: var(--ink);
    caret-color: var(--arc);
    opacity: 0;
    cursor: pointer;
  }

  .typing input {
    opacity: 1;
    cursor: text;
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

  ul {
    position: absolute;
    z-index: 3;
    right: 0;
    left: 0;
    margin: 0;
    padding: 0 0 6px 12px;
    border-left: 1px solid var(--ink-4);
    background: var(--ground);
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
    list-style: none;
  }

  ul[hidden] {
    display: none;
  }

  li {
    padding: 9px 0;
    cursor: pointer;
  }

  li:hover,
  li[aria-selected='true'] {
    color: var(--arc);
  }

  .about {
    margin-top: 10px;
    font-size: 16px;
    font-weight: 380;
    font-style: italic;
    line-height: 1.45;
    color: var(--ink-3);
  }
</style>
