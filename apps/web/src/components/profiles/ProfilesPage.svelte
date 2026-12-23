<script lang="ts">
import { onMount } from 'svelte';
import { confirmationSentence } from '../../lib/birth/confirm';
import { resolveBirth } from '../../lib/birth/resolve';
import type { ReadingRecord } from '../../lib/reading/record';
import {
  announce,
  forgetEverything,
  onProfilesChange,
  type Persistence,
  persistenceState,
} from '../../lib/storage/device';
import { displayName, openProfileStore, type Profile, type ProfileStore } from '../../lib/storage/profiles';
import {
  exportFileName,
  exportProfiles,
  findMatch,
  importProfiles,
  parseYuhdFile,
  saveFile,
} from '../../lib/storage/yuhd-file';

type Props = {
  openStore?: () => Promise<ProfileStore>;
  now?: () => Date;
  forget?: () => Promise<void>;
  persistence?: () => Promise<Persistence>;
  download?: (name: string, text: string) => void;
  navigate?: (url: string) => void;
};

let {
  openStore = openProfileStore,
  now = () => new Date(),
  forget = forgetEverything,
  persistence = persistenceState,
  download = saveFile,
  navigate = (url: string) => location.assign(url),
}: Props = $props();

let store = $state<ProfileStore | null>(null);
let profiles = $state<Profile[]>([]);
// Until the first read finishes, an empty list would claim the device holds nothing, and the list would push in later.
let loaded = $state(false);
let unreadable = $state(false);
let persisted = $state<Persistence | null>(null);
let notice = $state('');
let deleting = $state<string | null>(null);
let confirmingForget = $state(false);
let duplicateChoice = $state<((decision: 'keep-both' | 'replace') => void) | null>(null);

async function load(): Promise<void> {
  try {
    store ??= await openStore();
    profiles = await store.list();
    unreadable = false;
  } catch (error) {
    unreadable = true;
    console.error('yuhd: the profiles on this device could not be read', error);
  }
  try {
    persisted = await persistence();
  } catch (error) {
    console.warn('yuhd: whether this browser keeps the profiles could not be checked', error);
  }
  loaded = true;
}

onMount(() => {
  void load();
  return onProfilesChange((change) => {
    if (change.type === 'forgotten') navigate('/#forgotten');
    else void load();
  });
});

function reading(profile: Profile): string {
  const resolved = resolveBirth(profile.details, now().getTime());
  return resolved.status === 'ok' ? confirmationSentence(profile.details, resolved) : '';
}

async function rename(profile: Profile, label: string): Promise<void> {
  if (!store) return;
  try {
    // Onto the profile as the store holds it now, not as it was listed: a chart worked out since then stays with it.
    const current = await store.get(profile.id);
    if (!current) {
      await load();
      return;
    }
    await store.put({ ...current, label: label.trim().slice(0, 60), updatedAt: now().toISOString() });
  } catch (error) {
    notice = "This browser didn't let the page rename that profile. Reload and try again.";
    console.error('yuhd: a profile could not be renamed', error);
    return;
  }
  announce({ type: 'profiles-changed' });
  await load();
}

async function remove(profile: Profile): Promise<void> {
  if (!store) return;
  deleting = null;
  try {
    await store.remove(profile.id);
  } catch (error) {
    notice = "This browser didn't let the page delete that profile. Reload and try again.";
    console.error('yuhd: a profile could not be deleted', error);
    return;
  }
  try {
    if ((await store.setting('activeProfile')) === profile.id) await store.setSetting('activeProfile', null);
  } catch (error) {
    console.warn('yuhd: the deleted profile is still named as the active one; the home page skips it', error);
  }
  announce({ type: 'profiles-changed' });
  await load();
}

/** The profiles as one file, each with its kept readings; if the readings can't be read, the profiles alone. */
async function exportAll(list: readonly Profile[]): Promise<void> {
  let readings: ReadingRecord[] = [];
  try {
    const source = store;
    if (source) readings = (await Promise.all(list.map((profile) => source.readings(profile.id)))).flat();
  } catch (error) {
    notice = "This browser didn't let the page read your readings, so the file holds your profiles without them.";
    console.warn('yuhd: the readings could not be read for an export', error);
  }
  download(exportFileName(now()), exportProfiles(list, now(), readings));
}

async function onImport(event: Event): Promise<void> {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    store ??= await openStore();
    const parsed = parseYuhdFile(await file.text(), now().getTime());
    if (!parsed.ok) {
      notice = parsed.reason;
      return;
    }
    const existing = await store.list();
    const duplicates = parsed.profiles.filter((p) => findMatch(existing, p.exported)).length;
    let decision: 'keep-both' | 'replace' = 'keep-both';
    if (duplicates > 0) {
      decision = await new Promise((resolve) => {
        duplicateChoice = resolve;
      });
      duplicateChoice = null;
    }
    const result = await importProfiles(store, parsed.profiles, () => decision, now());
    const count = result.added + result.replaced;
    notice = `Imported ${count} ${count === 1 ? 'profile' : 'profiles'}.`;
  } catch (error) {
    notice = "This browser didn't let the page import that file. Nothing was imported.";
    console.error('yuhd: a file could not be imported', error);
    return;
  }
  announce({ type: 'profiles-changed' });
  await load();
}

async function forgetAll(): Promise<void> {
  try {
    await forget();
  } catch (error) {
    confirmingForget = false;
    notice = error instanceof Error ? error.message : 'Something went wrong. Try again.';
    return;
  }
  navigate('/#forgotten');
}
</script>

<section class="profiles" aria-labelledby="profiles-title">
  <h1 id="profiles-title">Your profiles</h1>
  {#if loaded}
    <p class="keeping">
      {#if !unreadable}
        {#if store && !store.persistent}
          This window can't keep anything. Profiles here last only while this page is open.
        {:else if persisted === 'persisted'}
          This browser has agreed to keep your profiles.
        {:else if persisted}
          This browser may clear what this site keeps if you don't visit for a while (Safari does after 7 days). Export
          a copy, or add yuhd to your home screen.
        {/if}
      {/if}
    </p>

    {#if unreadable}
      <p class="unreadable">This browser didn't let the page read your profiles. Reload and try again.</p>
    {:else if profiles.length === 0 && store && !store.persistent}
      <p class="empty">No profiles in this window.</p>
    {:else if profiles.length === 0}
      <p class="empty"><span>No profiles on this device yet.</span> <a href="/#yours">Read your sky</a> to make one.</p>
    {:else}
      <ol class="list">
        {#each profiles as profile (profile.id)}
          <li class="profile">
            <label class="visually-hidden" for={`name-${profile.id}`}>Name of {displayName(profile)}</label>
            <input
              id={`name-${profile.id}`}
              class="name"
              value={profile.label}
              placeholder={displayName(profile)}
              maxlength="60"
              onchange={(event) => rename(profile, (event.currentTarget as HTMLInputElement).value)}
            />
            <p class="when">{profile.details.date} · {profile.details.place.label}</p>
            <p class="read">{reading(profile)}</p>
            <p class="profile-actions">
              <a href={`/chart#${profile.id}`}>Open charts<span class="visually-hidden">{' '}for {displayName(profile)}</span></a>
              <a href={`/#edit-${profile.id}`}>Edit birth details</a>
              <button type="button" onclick={() => void exportAll([profile])}>Export</button>
              {#if deleting === profile.id}
                <button type="button" onclick={() => remove(profile)}>Yes, delete {displayName(profile)}</button>
                <button type="button" onclick={() => (deleting = null)}>Keep it</button>
              {:else}
                <button type="button" onclick={() => (deleting = profile.id)}>Delete {displayName(profile)}</button>
              {/if}
            </p>
          </li>
        {/each}
      </ol>
    {/if}

    <div class="tools">
      {#if profiles.length > 0 && !unreadable}
        <button type="button" onclick={() => void exportAll(profiles)}>Export all</button>
      {/if}
      <label class="import">
        <span>Import a .yuhd file</span>
        <input type="file" accept=".yuhd,application/json" disabled={duplicateChoice !== null} onchange={onImport} />
      </label>
    </div>

    {#if duplicateChoice}
      <p class="notice" role="status">
        Some profiles in this file match ones you already have.
        <button type="button" onclick={() => duplicateChoice?.('keep-both')}>Keep both</button>
        <button type="button" onclick={() => duplicateChoice?.('replace')}>Replace mine</button>
      </p>
    {/if}
    {#if notice}
      <p class="notice" role="status">{notice}</p>
    {/if}

    <div class="forget">
      {#if confirmingForget}
        <p>This deletes every profile and anything else this site kept in this browser. It can't be undone.</p>
        <button type="button" onclick={forgetAll}>Yes, forget everything on this device</button>
        <button type="button" onclick={() => (confirmingForget = false)}>Keep everything</button>
      {:else}
        <button type="button" onclick={() => (confirmingForget = true)}>Forget everything</button>
      {/if}
    </div>
  {/if}
</section>

<style>
  .profiles {
    display: grid;
    gap: 28px;
    max-width: 760px;
    padding: clamp(56px, 8vw, 120px) var(--gutter) clamp(72px, 9vw, 128px);
  }

  h1 {
    font-weight: 300;
    font-size: clamp(40px, 5vw, 72px);
    line-height: 1;
    letter-spacing: -0.015em;
  }

  .keeping,
  .empty,
  .unreadable,
  .notice,
  .forget p {
    color: var(--ink-2);
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .profile {
    display: grid;
    gap: 6px;
    padding: 18px 0;
    border-top: 1px solid var(--ink-4);
  }

  .name {
    font: inherit;
    font-size: 28px;
    font-style: italic;
    font-weight: 330;
    color: var(--ink);
    background: transparent;
    border: 0;
    border-bottom: 1px solid transparent;
    border-radius: 0;
    padding: 0 0 2px;
    caret-color: var(--arc);
  }

  .name::placeholder {
    color: var(--ink-2);
    opacity: 1;
  }

  .name:hover {
    border-bottom-color: var(--ink-4);
  }

  .name:focus-visible {
    outline: none;
    border-bottom-color: var(--arc);
  }

  .when {
    font-family: var(--face-caps);
    font-size: 14px;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .read {
    color: var(--ink-2);
  }

  .profile-actions,
  .tools,
  .forget {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 22px;
  }

  .profile-actions {
    margin-top: 18px;
  }

  button,
  a,
  .import span {
    font: inherit;
    font-size: 17px;
    color: var(--ink-2);
    background: none;
    border: 0;
    padding: 4px 0;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  button:hover,
  a:hover,
  .import:hover span,
  button:focus-visible,
  a:focus-visible {
    text-decoration-color: var(--arc);
  }

  .import input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .import:focus-within span {
    outline: 1px solid var(--arc);
    outline-offset: 3px;
  }

  .import:has(input:disabled) span {
    color: var(--ink-3);
    text-decoration-color: transparent;
    cursor: default;
  }

  .forget {
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }
</style>
