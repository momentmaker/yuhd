<script lang="ts">
import { WHAT_THIS_IS } from '../../content/what-this-is';
import type { Fact } from '../../lib/chart/facts';
import { meaningFor } from '../../lib/chart/meanings';
import HanText from './HanText.svelte';

/** `cited`: the row a reading's note links to (spec §3.5), the one the page brings into view. */
type Props = { fact: Fact; lit: boolean; cited?: boolean };
let { fact, lit, cited = false }: Props = $props();

const uid = $props.id();
const labelId = `${uid}-label`;
const valueId = `${uid}-value`;
const depId = `${uid}-dep`;
let open = $state(false);
const meaning = $derived(fact.ids.map((id) => meaningFor(id)).find((text) => text !== null) ?? null);
const described = $derived(
  [labelId, fact.value !== null ? valueId : null, fact.variation ? depId : null].filter((id) => id !== null).join(' '),
);
const what = $derived(WHAT_THIS_IS[fact.kind]);
</script>

<div
  class="fact"
  class:on={lit}
  class:design={fact.key.startsWith('hd.design.')}
  data-fact={fact.key}
  data-cited={cited ? '' : undefined}
>
  <dt id={labelId} data-thread-part>{fact.label}</dt>
  <dd>
    {#if fact.value !== null}
      <div class="v" id={valueId} data-thread-part><HanText text={fact.value} /></div>
      {#if fact.detail}<div class="det" data-thread-part><HanText text={fact.detail} /></div>{/if}
      {#if fact.holds}<div class="holds" data-thread-part><HanText text={fact.holds} /></div>{/if}
    {/if}
    {#if fact.variation}<div class="dep" id={depId} data-thread-part><HanText text={fact.variation} /></div>{/if}
    {#if meaning}<p class="meaning" data-thread-part>{meaning}</p>{/if}
    <div class="row">
      {#if fact.ids[0]}<span class="c" aria-hidden="true" data-thread-part>⟦{fact.ids[0]}⟧</span>{/if}
      <button class="what" type="button" data-thread-part aria-describedby={described} aria-expanded={open} onclick={() => (open = !open)}>What is this?</button>
      {#if open}<span class="what-line" data-thread-part>{what}</span>{/if}
    </div>
  </dd>
</div>

<style>
  .fact {
    display: grid;
    grid-template-columns: 9.5em minmax(0, 1fr);
    gap: 2px 18px;
    padding: 12px 0;
    border-top: 1px solid rgb(241 234 217 / 0.12);
    transition: background 0.4s var(--ease-out);
  }

  .fact.on {
    background: linear-gradient(90deg, rgb(255 226 180 / 0.07), transparent 70%);
  }

  dt {
    padding-top: 2px;
    font-size: 16px;
    color: var(--ink-3);
  }

  dd {
    margin: 0;
  }

  .v {
    font-size: 19px;
    line-height: 1.35;
    color: var(--ink);
  }

  .fact.on dt,
  .fact.on .v {
    color: var(--arc);
  }

  .fact.design.on dt,
  .fact.design.on .v {
    color: var(--cool);
  }

  .det {
    margin-top: 2px;
    font-size: 15.5px;
    color: var(--ink-2);
  }

  .holds {
    margin-top: 4px;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }

  .dep {
    font-size: 17px;
    font-style: italic;
    color: var(--ink-2);
  }

  .meaning {
    margin-top: 6px;
    color: var(--ink-2);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 16px;
    margin-top: 6px;
  }

  .c {
    font-size: 14px;
    color: var(--arc-soft);
  }

  .what {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .what:hover {
    text-decoration-color: var(--arc);
  }

  .what-line {
    flex-basis: 100%;
    margin-top: 4px;
    font-size: 16px;
    color: var(--ink-2);
  }

  @media (max-width: 860px) {
    .fact {
      grid-template-columns: 1fr;
    }

    dt {
      font-size: 15px;
    }
  }
</style>
