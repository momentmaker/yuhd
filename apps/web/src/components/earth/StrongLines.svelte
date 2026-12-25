<script lang="ts">
import type { Belonging, BelongingPlace } from '../../lib/earth/belonging';
import { earthBodyLabel, LINE_FOR, lineName } from '../../lib/earth/line-words';
import { directionWords, lineCitiesWords, lineTag, placeWords } from '../../lib/earth/page-words';
import { CLOSE_KM, type EarthBody } from '../../lib/earth/strong-lines';

/**
 * The seven strong lines and the visitor's places in words (where-you-belong spec §4 to §6 and §8): all that the globe
 * shows, for a keyboard, a screen reader or anyone who would rather read, and where each rule comes from.
 */
type Props = {
  belonging: Belonging;
  selected: EarthBody | null;
  every?: boolean;
  onchoose: (body: EarthBody) => void;
};
let { belonging, selected, every = $bindable(false), onchoose }: Props = $props();
const uid = $props.id();

let how = $state(false);

const latitude = (lat: number): string => `${Math.abs(Math.round(lat))}°\u00a0${lat < 0 ? 'south' : 'north'}`;
const passed = (south: number, north: number): string =>
  Math.round(south) === Math.round(north)
    ? `Passed straight over ${latitude(south)}`
    : `Passed straight over ${latitude(south)} to ${latitude(north)}`;
const samePlace = (a: BelongingPlace, b: BelongingPlace): boolean => a.lat === b.lat && a.lon === b.lon;
/** Each place once: a visitor may live where they were born. */
const places = $derived(
  belonging.places.filter((place, i, all) => all.findIndex((other) => samePlace(other, place)) === i),
);
</script>

<ul class="lines" aria-label="Your seven strong lines">
  {#if belonging.sure === 'day'}
    {#each belonging.latitudes as { body, south, north } (body)}
      <li>
        <button type="button" class="line" aria-pressed={selected === body} onclick={() => onchoose(body)}
          ><strong><b>{earthBodyLabel(body)}</b></strong><span>For {LINE_FOR[body]}</span><span class="where">{passed(south, north)}</span></button
        >
      </li>
    {/each}
  {:else}
    {#each belonging.lines as line (line.body)}
      {@const tag = lineTag(line)}
      <li>
        <button type="button" class="line" aria-pressed={selected === line.body} onclick={() => onchoose(line.body)}
          ><strong><b>{lineName(line)}</b>{#if tag}<i>{tag}</i>{/if}</strong><span>For {LINE_FOR[line.body]}</span><span class="where"
            >{lineCitiesWords(line, belonging)}</span
          ></button
        >
      </li>
    {/each}
  {/if}
</ul>

<ul class="places" aria-label="Your places">
  {#each places as place (place.slot)}
    <li><b>{place.name}</b>, {placeWords(place, belonging)}</li>
  {/each}
  <li><b>BaZi</b> {directionWords(belonging)}</li>
  <li><b>Human Design</b> has nothing to say about place: the chart is the same wherever you’re born.</li>
</ul>

<div class="under">
  <p>
    {#if belonging.sure !== 'day'}Close means within {CLOSE_KM} km. About one large city in twelve is.{/if}
    The city lights are today’s.
  </p>
  {#if belonging.sure === 'exact'}
    <label><input type="checkbox" bind:checked={every} />Show every line</label>
  {/if}
</div>

<button type="button" class="how" aria-expanded={how} aria-controls="{uid}-how" onclick={() => (how = !how)}
  >Where this comes from</button
>
<div class="origin" id="{uid}-how" hidden={!how}>
  <p>
    As you were born, each planet was rising somewhere on Earth, setting somewhere else, and at its highest and lowest
    somewhere else again. Astrologers call a map of those places astrocartography, a method Jim Lewis made popular from
    1976.
  </p>
  <p>
    Jyotish has an older rule: each planet is strongest in one part of the sky (<i>dig bala</i>, in the Brihat Parashara
    Hora Shastra). It is about a birth chart. Reading places by it is a modern step, and putting it on a globe is ours.
  </p>
  <p>
    The lines use each planet’s true place in the sky, seen from the center of the Earth, without the bending of light
    by the air. That bending would move a rising or setting line by about 60 km, and the Moon’s nearness its own by up to
    about 115 km the other way.
  </p>
</div>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .lines {
    display: grid;
    gap: 0;
    margin-top: 10px;
  }

  .line {
    position: relative;
    /* A button centers its words in a row taller than they are; these start at the top. */
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    width: 100%;
    height: 100%;
    padding: 10px 0 12px 18px;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.08);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .line::before {
    position: absolute;
    top: 19px;
    left: 0;
    width: 7px;
    height: 7px;
    border: 1px solid var(--ink-4);
    border-radius: 50%;
    content: '';
    transition: 0.3s var(--ease-out);
  }

  .line strong {
    font-weight: 400;
  }

  .line b {
    font-size: 18px;
    font-weight: 400;
    color: var(--ink);
    transition: color 0.25s var(--ease-out);
  }

  .line i {
    display: inline-block;
    margin-left: 10px;
    font: 520 13px/1 var(--face-caps);
    letter-spacing: 0.08em;
    text-transform: lowercase;
    color: var(--arc-soft);
  }

  .line span {
    display: block;
    font-size: 15px;
    font-style: italic;
    line-height: 1.4;
    color: var(--ink-3);
  }

  .line .where {
    font-style: normal;
    color: var(--ink-2);
  }

  .line:hover b,
  .line[aria-pressed='true'] b {
    color: var(--arc);
  }

  .line[aria-pressed='true']::before {
    border-color: var(--arc);
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.7);
  }

  .places {
    display: grid;
    gap: 8px;
    max-width: 62ch;
    margin-top: 26px;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .places b {
    font-weight: 480;
    color: var(--ink);
  }

  .under {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 24px;
    align-items: center;
    justify-content: space-between;
    margin-top: 18px;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }

  .under p {
    margin: 0;
  }

  .under label {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    min-height: 44px;
    cursor: pointer;
  }

  .under input {
    width: 15px;
    height: 15px;
    accent-color: var(--arc);
  }

  .how {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 16px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .how:hover {
    text-decoration-color: var(--arc);
  }

  .origin {
    max-width: 62ch;
    font-size: 16px;
    line-height: 1.55;
    color: var(--ink-2);
  }

  .origin p {
    margin: 6px 0 12px;
  }

  @media (min-width: 860px) {
    .lines {
      grid-template-columns: 1fr 1fr;
      gap: 2px 28px;
    }
  }
</style>
