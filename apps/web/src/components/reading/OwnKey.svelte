<script lang="ts">
import { tick, untrack } from 'svelte';
import type { Model } from '../../lib/reading/own-key/adapter';
import type { OwnKeyChoice } from '../../lib/reading/own-key/choice';
import { cleanKey, type KeyRing } from '../../lib/reading/own-key/keys';
import type { ListedModels } from '../../lib/reading/own-key/models';
import { PRESETS, type Preset, presetById } from '../../lib/reading/own-key/presets';
import { type Problem, problemWords } from '../../lib/reading/own-key/problems';

/**
 * "Or write it with your own key" (spec §7, own-key comps decisions 1-7, 10): the providers as words, the chosen one's
 * data note, its key, Remember on this device, its models and Write my reading; once a key is held it can lead the
 * menu's foot as "Write it with your key". Nothing is sent until the visitor pastes a key or chooses a local server.
 */
export type WriteAsked = { preset: Preset; model: Model; key: string };
type Props = {
  ring: KeyRing;
  /** The provider and model last chosen on this device. */
  choice: OwnKeyChoice | null;
  /** Lists a key's models; called off through `signal` when the visitor changes the key or the provider. */
  list: (preset: Preset, key: string, signal: AbortSignal) => Promise<ListedModels>;
  /** The charts are worked out, so the prompt can be made. */
  ready: boolean;
  /** A key is held for the chosen provider, so this leads the menu's foot (comps decision 5). */
  leading: boolean;
  /** What went wrong the last time a reading was asked for, and with which provider: shown only for that provider. */
  problem: { preset: string; problem: Problem } | null;
  /** A pasted reading waits to be kept, so its Keep it holds the view's one Ember (DESIGN.md). */
  quiet?: boolean;
  /** Whether a key's models are listed, so the page turns Copy prompt quiet and gives this the Ember. */
  onready: (ready: boolean) => void;
  /**
   * A reading with this key wrote no words: once the section can be used again (its models listed, or the key's field
   * shown for mending), it takes focus there, and says so with `oncameback` (a deferred minor).
   */
  comeBack?: boolean;
  oncameback?: () => void;
  onwrite: (asked: WriteAsked) => void;
  /** Connect OpenRouter, keeping its key on this device when Remember is ticked; without it, OpenRouter takes a pasted key. */
  onconnect?: (remember: boolean) => void;
  onchoose: (choice: OwnKeyChoice) => void;
};
let {
  ring,
  choice,
  list,
  ready,
  leading,
  problem,
  quiet = false,
  onready,
  comeBack = false,
  oncameback,
  onwrite,
  onconnect,
  onchoose,
}: Props = $props();
const uid = $props.id();

const HOSTED = PRESETS.filter((preset) => !preset.local);
const LOCAL = PRESETS.filter((preset) => preset.local);
const CONNECT_NOTE =
  'Sign in there and come back with a key: nothing to copy. It starts with a $5 spending cap, which you can change on OpenRouter’s page.';
const localNote = (server: Preset): string =>
  `${server.local?.start ?? ''} Your browser may ask to let this site reach apps on this computer: allow it. Safari can’t reach them at all; use another browser for ${server.name}.`;
const WARNING =
  'Kept in this browser until you forget it. Anyone using this browser can use it, and any script running on this site could read it; the only script yuhd.com doesn’t serve itself is its own page counter, Umami.';

// The choice is where the section starts; the visitor's own choosing takes over from there.
let presetId = $state<string | null>(untrack(() => choice?.preset ?? null));
let keyText = $state('');
let keyProblem = $state<string | null>(null);
let remember = $state(false);
let keptNote = $state<string | null>(null);
let models = $state.raw<Model[] | null>(null);
let modelId = $state<string | null>(untrack(() => choice?.model ?? null));
let listProblem = $state.raw<Problem | null>(null);
let listing = $state(false);
let picking = $state(false);
let changing = $state(false);
/** The ring isn't reactive: each change to it here, or a key found gone, bumps this so what reads it reads again. */
let ringChanged = $state(0);
/** The visitor changed the key or the provider since the page's last problem, so it no longer applies. */
let problemPassed = $state(false);
let keyInput = $state<HTMLInputElement | null>(null);
let modelButton = $state<HTMLButtonElement | null>(null);
let asking: AbortController | null = null;
let typing: ReturnType<typeof setTimeout> | undefined;
/** The provider a key was kept for on this visit: its listed model becomes the choice until the visitor picks one. */
let keptFor: string | null = null;

const preset = $derived(presetId ? (presetById(presetId) ?? null) : null);
const held = $derived.by(() => {
  void ringChanged;
  return preset ? ring.key(preset.id) : undefined;
});
const model = $derived(models?.find((m) => m.id === modelId) ?? models?.[0] ?? null);
const canWrite = $derived(ready && model !== null && listProblem === null);
const pageProblem = $derived(problem && problem.preset === presetId && !problemPassed ? problem.problem : null);
const shownProblem = $derived(listProblem ?? pageProblem);
/** A problem with the key or the model needs the key's field or the model list, which only the form has (decision 10). */
const needsForm = $derived(shownProblem !== null && ['key', 'model', 'no-browser'].includes(shownProblem.kind));
const shows = $derived(leading && !changing && !needsForm && held !== undefined && model !== null ? 'leading' : 'form');

$effect(() => onready(model !== null && listProblem === null));
let section = $state<HTMLElement | null>(null);
$effect(() => {
  if (!comeBack || !section || (!canWrite && !needsForm)) return;
  const at = section;
  void tick().then(() => {
    at.scrollIntoView({ block: 'center', behavior: 'instant' });
    const next = canWrite
      ? at.querySelector<HTMLElement>('.own-actions button:not(:disabled)')
      : at.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled)');
    next?.focus({ preventScroll: true });
    oncameback?.();
  });
});
$effect(() => {
  // A new problem from the page applies until the visitor changes the key or the provider.
  void problem;
  problemPassed = false;
});
$effect(() => {
  if (pageProblem?.kind === 'model') picking = true;
});

/** Asks the provider for the key's models, calling off a list still on its way. */
async function listFor(chosen: Preset, key: string): Promise<void> {
  asking?.abort();
  const call = new AbortController();
  asking = call;
  listing = true;
  listProblem = null;
  models = null;
  try {
    const listed = await list(chosen, key, call.signal);
    if (call.signal.aborted) return;
    if (listed.ok) {
      models = listed.models;
      // A key kept on this visit, or brought back from OpenRouter's sign-in, makes the model shown the visitor's choice
      // until they pick another, so a remembered key leads next time; only looking at a provider changes nothing.
      const shown = listed.models[0];
      const fresh = keptFor === chosen.id || (choice?.preset === chosen.id && !choice.model);
      keptFor = null;
      if (!modelId && fresh && shown) onchoose({ preset: chosen.id, model: shown.id });
    } else listProblem = listed.problem;
  } catch (error) {
    if (!call.signal.aborted) {
      console.error('yuhd: the models could not be listed', error);
      listProblem = { kind: 'other', said: null };
    }
  } finally {
    if (asking === call) listing = false;
  }
}

function choosePreset(next: Preset): void {
  // A key still being typed was for the provider left behind.
  clearTimeout(typing);
  if (next.id !== presetId) problemPassed = true;
  presetId = next.id;
  keyText = '';
  keyProblem = null;
  keptNote = null;
  picking = false;
  remember = ring.isRemembered(next.id);
  models = null;
  listProblem = null;
  modelId = choice?.preset === next.id ? choice.model : null;
  // A server on this computer is asked only now, on the visitor's choosing, so no browser prompt comes unasked.
  if (next.local) void listFor(next, '');
}

function keep(chosen: Preset, key: string): void {
  keptFor = chosen.id;
  keptNote = null;
  ringChanged += 1;
  problemPassed = true;
  if (!remember) ring.hold(chosen.id, key);
  else if (!ring.remember(chosen.id, key)) keptNote = 'This browser won’t keep it, so it is held for this visit only.';
}

function pasted(text: string): void {
  keyText = text;
  clearTimeout(typing);
  const chosen = preset;
  if (!chosen) return;
  typing = setTimeout(() => {
    const cleaned = cleanKey(text);
    if (!cleaned.ok) {
      keyProblem = text.trim() === '' ? null : cleaned.problem;
      models = null;
      return;
    }
    keyProblem = null;
    keep(chosen, cleaned.key);
    void listFor(chosen, cleaned.key);
  }, 250);
}

function toggleRemember(): void {
  remember = !remember;
  ringChanged += 1;
  const chosen = preset;
  const key = chosen ? ring.key(chosen.id) : undefined;
  if (chosen && key !== undefined) keep(chosen, key);
}

async function pick(next: Model): Promise<void> {
  modelId = next.id;
  picking = false;
  if (preset) onchoose({ preset: preset.id, model: next.id });
  await tick();
  modelButton?.focus();
}

/** Back to the form, the key's field focused: after Forget it, "change", or a key found gone. */
async function toForm(): Promise<void> {
  changing = true;
  await tick();
  keyInput?.focus();
}

function forget(): void {
  if (!preset) return;
  ring.forget(preset.id);
  ringChanged += 1;
  remember = false;
  models = null;
  keyText = '';
  void toForm();
}

function writeIt(): void {
  const key = preset?.local ? '' : preset ? ring.key(preset.id) : undefined;
  if (preset && key === undefined) {
    // Another tab may have forgotten it since the section was drawn.
    ringChanged += 1;
    models = null;
    keyProblem = 'This key is no longer kept here. Paste it again.';
    void toForm();
    return;
  }
  if (!preset || !model || key === undefined) return;
  onchoose({ preset: preset.id, model: model.id });
  onwrite({ preset, model, key });
}

function closeOnEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') picking = false;
}

// A chosen provider with a key held, or a local server, lists its models at once; a remembered key and the last choice
// so can lead the menu's foot (comps decision 5).
$effect(() => {
  const start = preset;
  if (!start || start.local) return;
  const key = ring.key(start.id);
  remember = ring.isRemembered(start.id);
  if (key === undefined) return;
  void listFor(start, key);
  const mine = asking;
  // Only this provider's own list is called off: one the visitor's next choice started must go on.
  return () => {
    if (asking === mine) asking?.abort();
  };
});

const recommended = $derived(models?.filter((m) => preset?.recommended.includes(m.id.replace(/^models\//, ''))) ?? []);
const others = $derived(models?.filter((m) => !recommended.includes(m)) ?? []);
</script>

{#snippet dataNote(chosen: Preset)}
  {#if chosen.local}
    <p class="data-note">Your browser sends the prompt straight to <b>{chosen.name}</b>, on this computer. Nothing leaves it.</p>
  {:else}
    <p class="data-note">
      Your browser sends the prompt straight to <b>{chosen.name}</b>. yuhd's server never sees your key or your chart.
    </p>
  {/if}
{/snippet}

{#snippet writeButton()}
  <button type="button" class={canWrite && !quiet ? 'go' : 'quiet'} disabled={!canWrite} onclick={writeIt}>
    Write my reading
    {#if canWrite && !quiet}
      <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
        <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
      </svg>
    {/if}
  </button>
{/snippet}

{#snippet problemLine(chosen: Preset)}
  {#if shownProblem}
    <p class="problem" role="alert">{problemWords(shownProblem, chosen, model?.id ?? modelId ?? 'this model')}</p>
  {/if}
{/snippet}

<section class="path own" aria-labelledby="{uid}-own" bind:this={section}>
  {#if shows === 'leading' && preset && model}
    <p class="label" id="{uid}-own">Write it with your key</p>
    <p class="chosen">
      <span>{preset.name} · {model.name}</span><button type="button" class="quiet" onclick={() => void toForm()}>change</button>
    </p>
    {@render dataNote(preset)}
    <div class="own-actions">{@render writeButton()}</div>
    {@render problemLine(preset)}
    <p class="held">
      {ring.isRemembered(preset.id) ? 'Your key is remembered on this device.' : 'Your key is held for this visit only.'}
      <button type="button" class="quiet" onclick={forget}>Forget it</button>
    </p>
  {:else}
    <p class="label" id="{uid}-own">Or write it with your own key</p>
    <ul class="providers" aria-label="Providers">
      {#each HOSTED as option (option.id)}
        <li><button type="button" aria-pressed={option.id === presetId} onclick={() => choosePreset(option)}>{option.name}</button></li>
      {/each}
    </ul>
    <div class="local">
      <span class="label small" aria-hidden="true">On this computer</span>
      <ul class="providers" aria-label="Servers on this computer">
        {#each LOCAL as option (option.id)}
          <li><button type="button" aria-pressed={option.id === presetId} onclick={() => choosePreset(option)}>{option.name}</button></li>
        {/each}
      </ul>
    </div>
    {#if preset}
      {@render dataNote(preset)}
      <div class="fields">
        {#if preset.local}
          <!-- A problem out of reach repeats the start line; it takes the note's place, so the line is said once. -->
          {#if !shownProblem}<p class="note">{localNote(preset)}</p>{/if}
        {:else}
          {#if preset.id === 'openrouter' && onconnect}
            <div class="own-actions">
              <button type="button" class="quiet" onclick={() => onconnect(remember)}>Connect OpenRouter</button>
            </div>
            <p class="note">{CONNECT_NOTE}</p>
          {/if}
          <div class="field" class:second-way={preset.id === 'openrouter' && onconnect}>
            <label class="label" for="{uid}-key"
              >{preset.id === 'openrouter' ? 'Or paste an OpenRouter key' : `Your ${preset.name} key`}</label
            >
            <span class="key-row">
              <input
                bind:this={keyInput}
                id="{uid}-key"
                class="line"
                type="password"
                autocomplete="off"
                spellcheck="false"
                placeholder={held !== undefined ? 'Held for this visit; paste another to change it' : 'Paste it here'}
                aria-invalid={keyProblem !== null || shownProblem?.kind === 'key'}
                value={keyText}
                oninput={(event) => pasted(event.currentTarget.value)}
              />
              {#if preset.keyPage}
                <a class="quiet" href={preset.keyPage} target="_blank" rel="noopener noreferrer"
                  >Make one at {new URL(preset.keyPage).hostname}<svg
                    class="away"
                    width="11"
                    height="11"
                    viewBox="0 0 11 11"
                    aria-hidden="true"><path d="M3 1h7v7M10 1 1 10" fill="none" stroke="currentColor" stroke-width="1.2"></path></svg
                  ><span class="visually-hidden"> (opens in a new tab)</span></a
                >
              {/if}
            </span>
          </div>
          {#if keyProblem}<p class="problem" role="alert">{keyProblem}</p>{/if}
          <button
            type="button"
            class="remember"
            role="checkbox"
            aria-checked={remember}
            aria-describedby={remember ? `${uid}-warning` : undefined}
            onclick={toggleRemember}
          >
            <span class="box" aria-hidden="true"></span>Remember on this device
          </button>
          {#if remember}<p class="warning" id="{uid}-warning">{WARNING}</p>{/if}
          {#if keptNote}<p class="warning">{keptNote}</p>{/if}
        {/if}
        <div class="model-row">
          <span class="label" aria-hidden="true">Model</span>
          {#if model}
            <button type="button" class="model" aria-expanded={picking} bind:this={modelButton} onclick={() => (picking = !picking)}
              ><span class="visually-hidden">Model: </span>{model.name}<svg
                class="caret"
                width="12"
                height="7"
                viewBox="0 0 12 7"
                aria-hidden="true"><path d="M1 1h10L6 6.5Z" fill="currentColor"></path></svg
              ></button
            >
          {:else}
            {#if preset.local && !listing}
              <button type="button" class="quiet" onclick={() => preset && void listFor(preset, '')}>Ask {preset.name} for its models</button>
            {:else}
              <span class="model none">{listing ? 'Asking for its models…' : 'Paste a key to see its models'}</span>
            {/if}
          {/if}
        </div>
        {#if picking && models}
          <div class="models" role="group" aria-label="Models this key can use">
            {#each [{ label: 'Recommended', options: recommended }, { label: recommended.length > 0 ? 'Everything else this key can use' : 'Models this key can use', options: others }] as group (group.label)}
              {#if group.options.length > 0}
                <p class="group" aria-hidden="true">{group.label}</p>
                <ul>
                  {#each group.options as option (option.id)}
                    {@const why = preset?.notes?.[option.id.replace(/^models\//, '')]}
                    <li>
                      <button type="button" aria-pressed={option === model} onclick={() => void pick(option)}
                        >{option.name}{#if why}<span class="model-note">{why}</span>{/if}</button
                      >
                    </li>
                  {/each}
                </ul>
              {/if}
            {/each}
          </div>
        {/if}
        <div class="own-actions write">{@render writeButton()}</div>
        {@render problemLine(preset)}
      </div>
    {/if}
  {/if}
</section>

<svelte:window onkeydown={closeOnEscape} />

<style>
  .path {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  /* Every button here is drawn as words, but the Ember, which the site's style sheet draws (DESIGN.md). */
  button:not(:global(.go)) {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .label {
    display: block;
    margin: 0 0 12px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  /* OpenRouter's pasted key is a second way in, set apart from Connect's line (the finish review). */
  .field.second-way {
    margin-top: 48px;
  }

  /* The provider's key page opens in a new tab, its arrow as the chat links carry (the finish review). */
  .away {
    margin-left: 5px;
    vertical-align: 0.05em;
  }

  .label.small {
    display: inline;
    margin: 0 4px 0 0;
  }

  .data-note {
    max-width: 58ch;
    margin: 6px 0 22px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .data-note b {
    font-style: normal;
    font-weight: 480;
    color: var(--ink-2);
  }

  .note,
  .warning,
  .held {
    max-width: 56ch;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .warning {
    margin: 10px 0 0 28px;
  }

  .held {
    margin: 14px 0 0;
    font-size: 15px;
    color: var(--ink-3);
  }

  .chosen {
    margin: 0 0 6px;
    font-size: 18px;
    color: var(--ink-2);
  }

  .chosen .quiet,
  .held .quiet {
    margin-left: 10px;
  }

  .providers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .providers button {
    padding: 4px 0;
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
  }

  .providers button:hover {
    color: var(--ink-2);
  }

  .providers [aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .local {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    margin: 10px 0 0;
  }

  .fields {
    margin-top: 6px;
  }

  .field {
    display: block;
    margin: 0 0 6px;
  }

  .key-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 10px 22px;
  }

  .line {
    width: 100%;
    max-width: 30ch;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    border-radius: 0;
    background: transparent;
    font: inherit;
    font-size: 19px;
    letter-spacing: 0.04em;
    color: var(--ink);
    outline: none;
    -webkit-appearance: none;
    appearance: none;
  }

  /* Focus as DESIGN.md's inputs take it: the Arc Light rule and a faint wash, never a box (the finish review). */
  .line:focus {
    border-color: var(--arc);
    background: rgb(255 226 180 / 0.06);
  }

  .line[aria-invalid='true'] {
    border-color: var(--error);
  }

  .line::placeholder {
    font-style: italic;
    color: var(--ink-3);
  }

  .key-row .quiet {
    font-size: 16px;
    color: var(--ink-2);
  }

  .quiet {
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  button.quiet {
    font-size: 19px;
  }

  button.quiet:disabled {
    color: var(--ink-3);
    text-decoration-color: transparent;
    cursor: default;
  }

  .chosen button.quiet,
  .held button.quiet {
    font-size: inherit;
  }

  .remember {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    margin: 18px 0 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  .box {
    display: inline-grid;
    width: 16px;
    height: 16px;
    place-items: center;
    border: 1px solid var(--ink-3);
    border-radius: 3px;
  }

  .remember[aria-checked='true'] .box {
    border-color: var(--arc);
  }

  .remember[aria-checked='true'] .box::after {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 1px;
    background: var(--arc);
  }

  .model-row {
    display: flex;
    align-items: baseline;
    gap: 14px;
    margin: 26px 0 0;
  }

  .model-row .label {
    margin: 0;
  }

  .model {
    padding: 4px 0;
    border-bottom: 1px solid var(--ink-4);
    font-size: 19px;
    color: var(--ink);
  }

  /* The chosen model opens its list: a rule like the key field's, and a caret that turns (the comps' decision 4). */
  button.model {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    border-bottom: 1px solid var(--ink-3);
  }

  .caret {
    flex: none;
    color: var(--ink-2);
    transition: transform 0.2s var(--ease-out);
  }

  .model[aria-expanded='true'] .caret {
    transform: rotate(180deg);
  }

  .model.none {
    border-bottom-color: transparent;
    font-style: italic;
    color: var(--ink-3);
  }

  .models {
    max-width: 46ch;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
  }

  .models .group {
    margin: 16px 0 6px;
    font: 600 13px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .models .model-note {
    display: block;
    font-size: 14px;
    font-style: italic;
    color: var(--ink-3);
  }

  .models ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .models li button {
    position: relative;
    display: block;
    width: 100%;
    padding: 7px 0 7px 18px;
    font-size: 18px;
    text-align: left;
    color: var(--ink-2);
  }

  .models li button:hover,
  .models li button:focus-visible,
  .models [aria-pressed='true'] {
    color: var(--ink);
  }

  .models [aria-pressed='true']::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 0;
    width: 5px;
    height: 5px;
    margin-top: -2.5px;
    border-radius: 50%;
    background: var(--arc);
    box-shadow: 0 0 8px rgb(255 226 180 / 0.7);
  }

  .own-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 26px;
  }

  .own-actions.write {
    margin-top: 30px;
  }

  .problem {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--error);
  }
</style>
