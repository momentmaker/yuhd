<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { type ConventionSystem, conventionChoices, conventionDefault } from '../../lib/chart/conventions';

type Props = {
  envelope: ChartEnvelope;
  busy: boolean;
  /** What became of the last change, when it was not simply made: said here, where the practitioner made it. */
  status: string;
  open?: boolean;
  onchoose: (system: ConventionSystem, field: string, value: string | number) => void;
};
let { envelope, busy, status, open = $bindable(false), onchoose }: Props = $props();

const SYSTEM_NAMES: Readonly<Record<ConventionSystem, string>> = {
  jyotish: 'Jyotish',
  humanDesign: 'Human Design',
  bazi: 'BaZi',
};
const uid = $props.id();
const choices = $derived(conventionChoices(envelope));
let grid: HTMLDivElement | undefined = $state();

function showCurrentChoices(): void {
  for (const input of grid?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []) {
    input.checked = input.dataset['chosen'] === 'true';
  }
}

function choose(system: ConventionSystem, field: string, value: string | number): void {
  if (busy) {
    showCurrentChoices();
    return;
  }
  onchoose(system, field, value);
}

$effect(() => {
  if (busy) return;
  void choices;
  showCurrentChoices();
});
</script>

<!-- A heading holding its button, not a summary holding a heading: a summary's contents are not exposed as a heading
     everywhere, and heading navigation should find the conventions. -->
<section class="conventions" id="conventions">
  <h2 class="heading">
    <button type="button" class="toggle" aria-expanded={open} aria-controls="{uid}-panel" onclick={() => (open = !open)}>
      <span class="title">Conventions</span>
      <span class="meta">for practitioners: change how the charts are computed</span>
    </button>
  </h2>
  <div class="conventions-panel" id="{uid}-panel" hidden={!open}>
    <div class="grid" bind:this={grid}>
      {#each choices as choice (`${choice.system}.${choice.field}`)}
        <fieldset aria-disabled={busy ? 'true' : undefined}>
          <legend>{choice.label.replace(/ \(.*\)$/, '')} <small>{SYSTEM_NAMES[choice.system]}</small></legend>
          <div class="options">
            {#each choice.options as option (option.value)}
              <label class="option">
                <input
                  class="visually-hidden"
                  type="radio"
                  name={`${uid}-${choice.system}-${choice.field}`}
                  checked={option.value === choice.current}
                  data-chosen={option.value === choice.current}
                  onchange={() => choose(choice.system, choice.field, option.value)}
                />
                <span class="word">{option.label}{#if option.value === conventionDefault(choice.system, choice.field)}{' '}<span class="default">default</span>{/if}</span>
              </label>
            {/each}
          </div>
        </fieldset>
      {/each}
    </div>
    <p class="status" role="status">{#if busy}Recomputing your chart…{:else}{status}{/if}</p>
    <p class="note">
      A change recomputes the chart and is saved with this profile. The line under your name then says "changed from
      default".
    </p>
  </div>
</section>

<style>
  .conventions {
    margin-top: clamp(80px, 11vw, 160px);
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }

  .heading {
    margin: 0;
    font: inherit;
  }

  .toggle {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }

  .title {
    font-size: clamp(30px, 3vw, 40px);
    font-weight: 320;
    line-height: 1.05;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.18em;
  }

  .toggle[aria-expanded='true'] .title {
    text-decoration-color: var(--arc);
  }

  .meta {
    font-family: var(--face-caps);
    font-size: 14px;
    font-weight: 520;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .grid {
    max-width: 980px;
    margin-top: 22px;
  }

  fieldset {
    display: flow-root;
    margin: 0;
    padding: 14px 0;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.12);
  }

  legend {
    float: left;
    width: 14em;
    padding: 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  small {
    display: block;
    font-family: var(--face-caps);
    font-size: 12.5px;
    font-weight: 520;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    margin-left: 15em;
  }

  .option {
    cursor: pointer;
  }

  .word {
    padding: 2px 0;
    border-bottom: 1px solid transparent;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
  }

  .option:hover .word {
    border-bottom-color: var(--ink-4);
    color: var(--ink);
  }

  .option:has(input:checked) .word {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .option:has(input:focus-visible) .word {
    outline: 1.5px solid var(--arc);
    outline-offset: 3px;
  }

  fieldset[aria-disabled='true'] .option {
    cursor: progress;
    opacity: 0.55;
  }

  .default {
    font-family: var(--face-caps);
    font-size: 11.5px;
    font-style: normal;
    letter-spacing: 0.12em;
    color: var(--ink-3);
  }

  .status:empty {
    display: none;
  }

  .status {
    margin-top: 14px;
    font-style: italic;
    color: var(--ink-2);
  }

  .note {
    max-width: 60ch;
    margin-top: 18px;
    font-size: 16px;
    color: var(--ink-3);
  }

  @media (max-width: 860px) {
    legend {
      float: none;
      width: auto;
      margin-bottom: 6px;
    }

    .options {
      margin-left: 0;
    }
  }
</style>
