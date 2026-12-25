<script lang="ts">
import { onMount, tick, untrack } from 'svelte';
import { PLACE_ROLE } from '../../lib/earth/line-words';
import { nameApart, yearsOf } from '../../lib/earth/lived';
import type { Place } from '../../lib/places/places';
import {
  type FeltPlace,
  isSamePlace,
  LIVED_SLOTS,
  type Lived,
  type PlaceRef,
  type RequestPlaces,
} from '../../lib/reading/menu';
import CityBlank from './CityBlank.svelte';

/**
 * "I lived in ___ from ___ to ___." (places-lived spec §3): opened only when asked, up to six cities with their years,
 * then which of all their places felt most like home, asked before anything is said of them.
 */
type Props = {
  places: RequestPlaces;
  born: Pick<PlaceRef, 'name' | 'lat' | 'lon'>;
  /** The years there are to live in: the birth's and this one. */
  years: { first: number; last: number };
  search: (query: string) => Promise<Place[]>;
  /** The cities whose rows are whole, and the answer once there is one; undefined with none. */
  onchange: (lived: Lived | undefined) => void;
};
let { places, born, years, search, onchange }: Props = $props();
const uid = $props.id();

/** `left`: its years have been left, so what is wrong with them can be said; never while they are being typed. */
type Row = { id: number; city: PlaceRef | null; from: string; to: string; left: boolean };
type Whole = Row & { city: PlaceRef };
/** The answer: a place, by its row when it was lived in, so it stays with its city as rows come and go. */
type Answer = 'born' | 'home' | 'none' | number;

let made = 0;
const newRow = (over: Partial<Row> = {}): Row => {
  made += 1;
  return { id: made, city: null, from: '', to: '', left: false, ...over };
};
const given = untrack(() => places.lived);
let rows = $state<Row[]>(
  (given?.stays ?? []).map(({ from, to, ...city }) => newRow({ city, from: String(from), to: String(to) })),
);
let answer = $state<Answer | null>(answered(given));
let note = $state('');
let blanks = $state<CityBlank[]>([]);

function answered(lived: Lived | undefined): Answer | null {
  if (lived?.felt === undefined) return null;
  if (lived.felt === null) return 'none';
  if (lived.felt === 'born' || lived.felt === 'home') return lived.felt;
  return rows[LIVED_SLOTS.indexOf(lived.felt)]?.id ?? 'none';
}

const yearOf = (text: string): number | null => {
  const year = /^\d{4}$/.test(text.trim()) ? Number(text) : Number.NaN;
  return year >= years.first && year <= years.last ? year : null;
};
const isWhole = (row: Row): row is Whole => {
  const [from, to] = [yearOf(row.from), yearOf(row.to)];
  return row.city !== null && from !== null && to !== null && from <= to;
};
const whole = $derived(rows.filter(isWhole));
type Choice = Pick<PlaceRef, 'name' | 'lat' | 'lon'> & { value: Exclude<Answer, 'none'>; role: string };
const choices = $derived<Choice[]>([
  { ...born, value: 'born', role: PLACE_ROLE.born },
  ...(places.home ? [{ ...places.home, value: 'home' as const, role: PLACE_ROLE.home }] : []),
  ...whole.map(({ id, city, from, to }) => ({
    ...city,
    value: id,
    role: yearsOf({ from: Number(from), to: Number(to) }),
  })),
]);
/** Each place once: a visitor may live where they were born, or have gone back to a city. */
const offered = $derived(choices.filter((choice, i) => choices.findIndex((other) => isSamePlace(other, choice)) === i));
const chosen = $derived(choices.find(({ value }) => value === answer) ?? null);

/** Undefined until there is an answer, and while its city's years are being put right. */
function feltPlace(): FeltPlace | null | undefined {
  if (answer === 'none') return null;
  if (answer === null || answer === 'born' || answer === 'home') return answer ?? undefined;
  return LIVED_SLOTS[whole.findIndex((row) => row.id === answer)];
}

function tell(): void {
  // An answer whose city has gone is no answer: the question is asked again.
  if (rows.length === 0) answer = null;
  if (typeof answer === 'number' && !rows.some(({ id, city }) => id === answer && city)) answer = null;
  const stays = whole.map(({ city, from, to }) => ({ ...city, from: Number(from), to: Number(to) }));
  const felt = feltPlace();
  onchange(stays.length > 0 ? { stays, ...(felt === undefined ? {} : { felt }) } : undefined);
}

/** What is wrong with a row's years, once both are written; empty while there is nothing to put right. */
function yearsNote(row: Row): string {
  if (!row.left || row.from.trim() === '' || row.to.trim() === '') return '';
  const [from, to] = [yearOf(row.from), yearOf(row.to)];
  if (from === null || to === null) return `Use years from ${years.first} to ${years.last}.`;
  return from > to ? 'The second year comes before the first.' : '';
}

onMount(() => {
  if (given) tell();
});

let home = untrack(() => places.home);
// An answer is about a city, not about where it stands in the sentence: with another home, the question is asked again.
$effect(() => {
  const now = places.home;
  if (isSamePlace(now, home)) return;
  home = now;
  untrack(() => {
    if (answer !== 'home') return;
    answer = null;
    tell();
  });
});

async function addRow(): Promise<void> {
  rows.push(newRow());
  await tick();
  blanks[rows.length - 1]?.focus();
}

function takeOut(id: number): void {
  rows = rows.filter((row) => row.id !== id);
  note = '';
  tell();
}

function choose(value: Answer): void {
  answer = value;
  tell();
}
</script>

<div class="lived">
  {#each rows as row, i (row.id)}
    <div class="stay">
      I lived in <CityBlank
        bind:this={() => blanks[i], (blank) => (blanks[i] = blank as CityBlank)}
        value={row.city}
        label="A city you’ve lived in"
        {search}
        onpick={(city) => {
          if (answer === row.id && !isSamePlace(row.city, city)) answer = null;
          row.city = city;
          tell();
          return null;
        }}
        onempty={() => {
          if (!row.city) return;
          row.city = null;
          tell();
        }}
        onnote={(text) => (note = text)}
        noteId="{uid}-note"
      />
      from {@render year(row, 'from', 'From which year')} to {@render year(row, 'to', 'To which year')}.
      <button type="button" class="take-out" aria-label="Take out {row.city?.name ?? 'this city'}" onclick={() => takeOut(row.id)}
        >Take out</button
      >
    </div>
  {/each}
  {#if rows.length === 0}
    <button type="button" class="add-city" onclick={() => void addRow()}>Add places you’ve lived</button>
  {:else if rows.length < LIVED_SLOTS.length && rows.every(isWhole)}
    <button type="button" class="add-city" onclick={() => void addRow()}>Add another city</button>
  {/if}
  {#if rows.length > 0}
    <p id="{uid}-note" role="status">
      {note ||
        rows.map(yearsNote).find(Boolean) ||
        'Where you’ve lived says a lot about who you are. It stays on this device, and goes only where your prompt goes.'}
    </p>
  {/if}
  {#if whole.length > 0}
    <fieldset>
      <legend>Which felt most like home?</legend>
      <div class="choices">
        {#each offered as place (place.value)}
          {@render choice(place.value, nameApart(place, place.role, offered), chosen !== null && isSamePlace(chosen, place))}
        {/each}
        {@render choice('none', 'I can’t say', answer === 'none')}
      </div>
    </fieldset>
  {/if}
</div>

{#snippet year(row: Row, which: 'from' | 'to', label: string)}
  <input
    class="year"
    type="text"
    inputmode="numeric"
    maxlength="4"
    autocomplete="off"
    placeholder="year"
    aria-label={label}
    aria-describedby="{uid}-note"
    bind:value={row[which]}
    oninput={() => {
      row.left = false;
      tell();
    }}
    onblur={() => (row.left = true)}
  />
{/snippet}

{#snippet choice(value: Answer, name: string, checked: boolean)}
  <label
    ><input
      class="visually-hidden"
      type="radio"
      name="{uid}-felt"
      {checked}
      onchange={() => choose(value)}
    />{name}</label
  >
{/snippet}

<style>
  .lived {
    margin: -8px 0 30px;
  }

  .stay {
    position: relative;
    font-size: clamp(19px, 2.4vw, 22px);
    font-weight: 330;
    line-height: 1.9;
    color: var(--ink-2);
  }

  .year {
    width: 2.4em;
    padding: 0 2px 1px;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    border-radius: 0;
    outline: none;
    background: transparent;
    font: inherit;
    font-weight: 420;
    line-height: 1.25;
    color: var(--ink);
    caret-color: var(--arc);
    transition: border-color 0.4s var(--ease-out);
  }

  .year::placeholder {
    font-style: italic;
    font-weight: 330;
    color: var(--ink-3);
  }

  .year:focus {
    border-bottom-color: var(--arc);
    background: rgb(255 226 180 / 0.06);
  }

  .take-out,
  .add-city {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.24em;
    cursor: pointer;
  }

  .add-city {
    font-size: 17px;
    color: var(--ink-2);
  }

  .take-out:hover,
  .add-city:hover {
    text-decoration-color: var(--arc);
  }

  p {
    max-width: 58ch;
    margin: 6px 0 0;
    font-size: 16px;
    font-style: italic;
    line-height: 1.45;
    color: var(--ink-3);
  }

  fieldset {
    min-width: 0;
    margin: 24px 0 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0;
    font-size: clamp(19px, 2.4vw, 22px);
    font-weight: 330;
    color: var(--ink-2);
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 26px;
    margin-top: 6px;
  }

  label {
    padding: 8px 0 4px;
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
    cursor: pointer;
  }

  label:has(input:checked) {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  label:has(input:focus-visible) {
    outline: 1px solid var(--arc);
    outline-offset: 4px;
  }
</style>
