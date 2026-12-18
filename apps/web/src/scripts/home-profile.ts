import { announce, requestPersistence } from '../lib/storage/device';
import { newProfile, type Profile, type ProfileStore } from '../lib/storage/profiles';
import { findMatch } from '../lib/storage/yuhd-file';
import type { BirthConfirmed } from './birth-form';
import type { KeptSky } from './sky/kept-sky';

export type HomeProfiles = {
  active(): Promise<Profile | null>;
  get(id: string): Promise<Profile | undefined>;
  save(confirmed: BirthConfirmed, editingId: string | null): Promise<Profile>;
  forget(id: string): Promise<void>;
};

export function homeProfiles(
  store: ProfileStore,
  options: { now?: () => Date; persist?: () => Promise<unknown> } = {},
): HomeProfiles {
  const now = options.now ?? (() => new Date());
  const persist = options.persist ?? (() => requestPersistence());
  let askedToPersist = false;

  /** Reading the same birth again reuses its profile; editing rewrites the profile in place. */
  async function write(confirmed: BirthConfirmed, editingId: string | null): Promise<Profile> {
    const previous = editingId ? await store.get(editingId) : undefined;
    const same = previous ? undefined : findMatch(await store.list(), confirmed);
    if (same) return same;
    const made = newProfile({ ...confirmed, now: now() });
    const profile = previous
      ? { ...made, id: previous.id, createdAt: previous.createdAt, conventions: previous.conventions }
      : made;
    await store.put(profile);
    return profile;
  }

  /** Not awaited: some browsers ask the visitor first, and the answer may never come. */
  function askToPersist(): void {
    if (askedToPersist || !store.persistent) return;
    askedToPersist = true;
    persist().catch((error: unknown) => console.warn('yuhd: could not ask the browser to keep profiles', error));
  }

  return {
    async active() {
      const id = await store.setting('activeProfile');
      return (id && (await store.get(id))) || null;
    },
    get: (id) => store.get(id),
    async save(confirmed, editingId) {
      const profile = await write(confirmed, editingId);
      await store.setSetting('activeProfile', profile.id);
      announce({ type: 'profiles-changed' });
      askToPersist();
      return profile;
    },
    async forget(id) {
      await store.remove(id);
      if ((await store.setting('activeProfile')) === id) await store.setSetting('activeProfile', null);
      announce({ type: 'profiles-changed' });
    },
  };
}

/** The home sky's view of a profile: one instant (a window's middle) and whether the time was known. */
export function keptSkyOf(profile: Pick<Profile, 'details' | 'input'>): KeptSky {
  const time = profile.input.time;
  const at = time.known
    ? new Date(time.utc)
    : new Date((Date.parse(time.windowStartUtc) + Date.parse(time.windowEndUtc)) / 2);
  return { at: at.toISOString(), place: profile.details.place.name, timeKnown: time.known };
}

export function editIdFromHash(hash: string): string | null {
  const match = /^#edit-([0-9a-f-]{36})$/.exec(hash);
  return match?.[1] ?? null;
}
