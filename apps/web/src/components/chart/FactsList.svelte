<script lang="ts">
import { type Fold, splitFacts } from '../../lib/chart/fact-folds';
import type { FactGroup } from '../../lib/chart/facts';
import FactRow from './FactRow.svelte';

/** `cited`: the rows a reading's note links to; a fold holding one opens. */
type Props = { group: FactGroup; folds: readonly Fold[]; lit: ReadonlySet<string>; cited?: ReadonlySet<string> };
let { group, folds, lit, cited = new Set() }: Props = $props();

const split = $derived(splitFacts(group.facts, folds));
</script>

<div class="facts" data-system={group.system}>
  <dl class="main">
    {#each split.main as fact (fact.key)}
      <FactRow {fact} lit={lit.has(fact.key) || cited.has(fact.key)} cited={cited.has(fact.key)} />
    {/each}
  </dl>
  {#each split.folded as fold (fold.title)}
    <details class="facts-fold" open={fold.facts.some((fact) => cited.has(fact.key))}>
      <summary>
        <span class="fold-title" data-thread-part>{fold.title}</span>
        <span class="toggle show" aria-hidden="true" data-thread-part>show</span>
        <span class="toggle hide" aria-hidden="true" data-thread-part>hide</span>
      </summary>
      <dl>
        {#each fold.facts as fact (fact.key)}
          <FactRow {fact} lit={lit.has(fact.key) || cited.has(fact.key)} cited={cited.has(fact.key)} />
        {/each}
      </dl>
    </details>
  {/each}
</div>

<style>
  .facts {
    display: flex;
    flex-direction: column;
  }

  dl {
    margin: 0;
  }

  .main {
    margin-bottom: 10px;
  }

  .facts-fold {
    margin-top: 18px;
  }

  summary {
    display: flex;
    justify-content: space-between;
    padding: 12px 0;
    border-top: 1px solid var(--ink-4);
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .toggle {
    font-family: var(--face);
    font-size: 16px;
    font-style: italic;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
  }

  .hide,
  .facts-fold[open] > summary > .show {
    display: none;
  }

  .facts-fold[open] > summary > .hide {
    display: inline;
  }
</style>
