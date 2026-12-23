<script lang="ts">
import { tick } from 'svelte';

/**
 * A reading's last page (spec §3.5, the comps' "Then and now"): how its chapter stands today, how it was made and
 * checked, and what to do with it: print the keepsake, copy the text, show the prompt, or delete it after one question.
 */
type Props = {
  chapter: string | null;
  colophon: string;
  prompt: string | null;
  onprint: () => void;
  /** Copies the reading's text; false when the browser refused. */
  copyText: () => Promise<boolean>;
  ondelete: () => Promise<void>;
};
let { chapter, colophon, prompt, onprint, copyText, ondelete }: Props = $props();
const uid = $props.id();

let status = $state('');
let showing = $state(false);
let deleting = $state(false);
let keep = $state<HTMLButtonElement | null>(null);

async function copy(): Promise<void> {
  status = (await copyText())
    ? 'Copied.'
    : "This browser didn't let the page copy. Select the reading's text and copy it instead.";
}

async function ask(): Promise<void> {
  deleting = true;
  await tick();
  keep?.focus();
}
</script>

<div class="back-matter">
  {#if chapter}<p class="chapter">{chapter}</p>{/if}
  <p class="colophon">{colophon}</p>
  <div class="matter-actions">
    <button type="button" class="quiet" onclick={onprint}>Print the keepsake</button>
    <button type="button" class="quiet" onclick={() => void copy()}>Copy the text</button>
    {#if prompt}
      <button type="button" class="quiet" aria-expanded={showing} onclick={() => (showing = !showing)}>
        {showing ? 'Hide the prompt' : 'Show the prompt'}
      </button>
    {/if}
    <button type="button" class="quiet" onclick={() => void ask()}>Delete this reading</button>
  </div>
  <p class="status" role="status">{status}</p>
  {#if deleting}
    <div class="confirming" role="group" aria-labelledby="{uid}-question">
      <p id="{uid}-question">Delete this reading? It can't be brought back unless you exported it.</p>
      <button type="button" class="quiet" onclick={() => void ondelete()}>Yes, delete this reading</button>
      <button type="button" class="quiet" bind:this={keep} onclick={() => (deleting = false)}>Keep it</button>
    </div>
  {/if}
  {#if showing && prompt}
    <textarea class="prompt" readonly aria-label="The prompt this reading answers" value={prompt}></textarea>
  {/if}
</div>

<style>
  /* Never `.back`: the site's global `.back` underlines the home page's back button. */
  .back-matter {
    max-width: 62ch;
  }

  .chapter {
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  .colophon {
    margin: 0 0 26px;
    font-size: 16px;
    font-style: italic;
    line-height: 1.55;
    color: var(--ink-3);
  }

  .matter-actions,
  .confirming {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 26px;
    align-items: baseline;
  }

  .matter-actions {
    margin-top: 18px;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 17px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .status {
    min-height: 24px;
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--arc-soft);
  }

  .confirming {
    margin-top: 10px;
  }

  .confirming p {
    flex-basis: 100%;
    margin: 0;
    font-size: 17px;
    color: var(--ink);
  }

  .prompt {
    display: block;
    width: 100%;
    height: 60vh;
    margin: 24px 0 0;
    padding: 14px 0;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.1);
    background: transparent;
    font: 380 14px/1.55 var(--face);
    color: var(--ink-2);
    resize: vertical;
  }
</style>
