<script lang="ts">
import type { Belonging } from '../../lib/earth/belonging';
import { earthBodyLabel } from '../../lib/earth/line-words';
import { matchOf } from '../../lib/earth/lived';
import { chanceWords, stayWords } from '../../lib/earth/page-words';
import type { EarthBody } from '../../lib/earth/strong-lines';

/**
 * The cities a visitor has lived in, held against the lines and the chapters of their life (places-lived spec §3): a
 * line and a chapter of one planet first, since few lives have that by chance, then the rest as they were lived.
 */
type Props = { belonging: Belonging; onchoose: (body: EarthBody) => void };
let { belonging, onchoose }: Props = $props();

const stays = $derived(belonging.lived?.stays ?? []);
const ordered = $derived(
  [...stays].sort(
    (a, b) => Number(matchOf(b) !== null) - Number(matchOf(a) !== null) || a.from - b.from || a.to - b.to,
  ),
);
const felt = $derived(
  [...belonging.places, ...stays].find((place) => place.slot === belonging.lived?.felt)?.name ?? null,
);
</script>

<ul aria-label="Places you’ve lived">
  {#each ordered as stay (stay.slot)}
    {@const line = matchOf(stay) ?? stay.close[0]}
    <li class:met={matchOf(stay) !== null}>
      <b>{stay.name}</b>, {stayWords(stay)}
      {#if line}
        <button type="button" onclick={() => onchoose(line.body)}>Show {earthBodyLabel(line.body)}’s line</button>
      {/if}
    </li>
  {/each}
</ul>
{#if felt}<p class="said-home">You said {felt} felt most like home.</p>{/if}
{#if belonging.sure === 'exact' && stays.length > 0}<p>{chanceWords(stays.length)}</p>{/if}

<style>
  ul {
    display: grid;
    gap: 8px;
    max-width: 62ch;
    margin: 10px 0 0;
    padding: 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-2);
    list-style: none;
  }

  b {
    font-weight: 480;
    color: var(--ink);
  }

  .met b {
    color: var(--arc);
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  button:hover {
    text-decoration-color: var(--arc);
  }

  p {
    max-width: 62ch;
    margin: 12px 0 0;
    font-size: 15px;
    font-style: italic;
    line-height: 1.5;
    color: var(--ink-3);
  }

  .said-home {
    font-size: 17px;
    color: var(--ink-2);
  }
</style>
