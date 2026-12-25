<script lang="ts">
import { tick } from 'svelte';
import type { Place } from '../../lib/places/places';
import type { PlaceRef } from '../../lib/reading/menu';

/**
 * A blank in a sentence that takes a city picked from a list, in the birth form's manner. It shows the city by its name
 * alone, and its list hangs under the nearest positioned ancestor, across its whole width.
 */
type Props = {
  value: PlaceRef | null;
  /** What it asks, for a screen reader. */
  label: string;
  /** Finds cities by name; it rejects when the list can't be loaded. */
  search: (query: string) => Promise<Place[]>;
  /** Takes a picked city, or answers with why it can't. */
  onpick: (place: PlaceRef) => string | null;
  /** It was left empty. */
  onempty: () => void;
  /** What to do about what was typed; empty when there is nothing to say. */
  onnote: (note: string) => void;
  /** The element that shows the note. */
  noteId: string;
};
let { value, label, search, onpick, onempty, onnote, noteId }: Props = $props();
const uid = $props.id();

const MOST_SHOWN = 6;
const NOT_LISTED = 'Not listed? Pick the nearest town.';

let active = $state(false);
let typed = $state('');
let found = $state.raw<Place[]>([]);
let highlighted = $state(-1);
let input = $state<HTMLInputElement>();

function close(): void {
  found = [];
  highlighted = -1;
}

function open(): void {
  active = true;
  typed = value?.name ?? '';
  close();
  void tick().then(() => input?.select());
}

async function type(): Promise<void> {
  const query = typed;
  highlighted = -1;
  if (query.trim() === '') {
    close();
    onnote('');
    return;
  }
  try {
    const places = await search(query);
    if (typed !== query || !active) return;
    found = places.slice(0, MOST_SHOWN);
    onnote(found.length === 0 ? `No match. ${NOT_LISTED}` : NOT_LISTED);
  } catch {
    if (typed !== query) return;
    close();
    onnote("Places didn't load. Check your connection and type again.");
  }
}

function pick({ name, label, lat, lon }: Place): void {
  close();
  const refusal = onpick({ name, label, lat, lon });
  if (refusal !== null) {
    // Back to what the blank held: left empty, it would let that place go.
    typed = value?.name ?? '';
    onnote(refusal);
    return;
  }
  onnote('');
  // Left before the field is: what it holds was picked, so `leave` has nothing to say of it.
  active = false;
  typed = '';
  input?.blur();
}

/** Emptied, a blank lets its place go; left half typed, it keeps the one it had. */
function leave(): void {
  if (!active) return;
  const left = typed.trim();
  active = false;
  typed = '';
  close();
  if (left === '') onempty();
  else onnote(left === value?.name ? '' : 'Pick a city from the list to add it.');
}

function key(event: KeyboardEvent): void {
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
    if (place) pick(place);
  }
}

export function focus(): void {
  input?.focus();
}
</script>

<span class="city" class:chosen={value !== null} class:typing={active}
  ><span class="shown" aria-hidden="true">{value?.name ?? 'city'}</span><input
    type="text"
    role="combobox"
    autocomplete="off"
    autocapitalize="words"
    spellcheck="false"
    aria-label={label}
    aria-autocomplete="list"
    aria-expanded={found.length > 0}
    aria-controls="{uid}-cities"
    aria-activedescendant={highlighted >= 0 ? `${uid}-city-${highlighted}` : undefined}
    aria-describedby={noteId}
    title={value?.label}
    bind:this={input}
    bind:value={() => (active ? typed : (value?.name ?? '')), (text) => (typed = text)}
    onfocus={open}
    oninput={() => void type()}
    onkeydown={key}
    onblur={leave}
  /></span
>
<ul id="{uid}-cities" role="listbox" aria-label="Cities" hidden={found.length === 0}>
  {#each found as place, i (`${place.label} ${place.lat} ${place.lon}`)}
    <!-- The mouse going down, not a click: by then the field would have lost its focus, and the list with it. -->
    <li
      id="{uid}-city-{i}"
      role="option"
      aria-selected={i === highlighted}
      onmousedown={(event) => {
        event.preventDefault();
        pick(place);
      }}
    >
      {place.label}
    </li>
  {/each}
</ul>

<style>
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

  ul {
    position: absolute;
    z-index: 3;
    top: 100%;
    right: 0;
    left: 0;
    margin: 0;
    padding: 0 0 6px 12px;
    border-left: 1px solid var(--ink-4);
    background: var(--ground);
    font-size: 18px;
    font-weight: 380;
    font-style: italic;
    line-height: 1.5;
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
</style>
