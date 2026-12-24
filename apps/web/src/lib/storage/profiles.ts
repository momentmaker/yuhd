import type { BirthInput, ChartEnvelope, ConventionsOverride } from '@yuhd/engine';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { conventionsMatch } from '../chart/conventions.ts';
import type { FreeKept } from '../reading/free/kept.ts';
import type { OwnKeyChoice } from '../reading/own-key/choice.ts';
import { newestFirst, type ReadingRecord, WAITING_KEPT } from '../reading/record.ts';

export type Sex = 'female' | 'male';
export type Profile = {
  id: string;
  label: string;
  createdAt: string;
  updatedAt: string;
  details: BirthDetails;
  sex: Sex | null;
  input: BirthInput;
  conventions: ConventionsOverride;
  envelope: ChartEnvelope | null;
};
/** `ownKey` is read back through `ownKeyChoice`: a provider since taken out of the presets is no choice. */
export type Settings = {
  activeProfile: string | null;
  jyotishStyle: 'south' | 'north';
  ownKey: OwnKeyChoice;
  /** Free readings' tokens and charts, for their questions' 7 days (free-reading spec §2 step 5). */
  freeReadings: FreeKept[];
};

/**
 * The free readings' kept tokens and charts without a removed profile's: its birth details go with it (free-reading
 * spec §6, the final review).
 */
function othersKept(kept: unknown, profileId: string): FreeKept[] {
  return Array.isArray(kept) ? kept.filter((entry: FreeKept) => entry.profile !== profileId) : [];
}
export type ProfileStore = {
  /** False when the browser refused storage: profiles then last only as long as this page. */
  readonly persistent: boolean;
  list(): Promise<Profile[]>;
  get(id: string): Promise<Profile | undefined>;
  put(profile: Profile): Promise<void>;
  /** Writes every profile and reading, or none of them. */
  putMany(profiles: readonly Profile[], readings?: readonly ReadingRecord[]): Promise<void>;
  /** Removes the profile and its readings. */
  remove(id: string): Promise<void>;
  /** The profile's readings, newest first. */
  readings(profileId: string): Promise<ReadingRecord[]>;
  /** Keeps a reading. A waiting one leaves only the profile's newest few waiting (WAITING_KEPT). */
  putReading(reading: ReadingRecord): Promise<void>;
  removeReading(id: string): Promise<void>;
  /**
   * Sets an imported reading's rebuilt IDs in one step, only while it is still kept and has none, so a reading deleted
   * while they were worked out stays deleted. False when there was nothing to set.
   */
  setReadingIds(id: string, ids: readonly string[]): Promise<boolean>;
  setting<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined>;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
};

export const DB_NAME = 'yuhd';
const DB_VERSION = 2;

export interface YuhdDb extends DBSchema {
  profiles: { key: string; value: Profile };
  settings: { key: string; value: unknown };
  readings: { key: string; value: ReadingRecord; indexes: { profile: string } };
}

const byCreation = (a: Profile, b: Profile): number => a.createdAt.localeCompare(b.createdAt);

export function newProfile(input: {
  details: BirthDetails;
  resolved: Extract<Resolved, { status: 'ok' }>;
  sex: Sex | null;
  label: string;
  now?: Date;
  id?: string;
}): Profile {
  const at = (input.now ?? new Date()).toISOString();
  return {
    id: input.id ?? crypto.randomUUID(),
    label: input.label,
    createdAt: at,
    updatedAt: at,
    details: input.details,
    sex: input.sex,
    input: { time: input.resolved.time, lat: input.details.place.lat, lon: input.details.place.lon, sex: input.sex },
    conventions: {},
    envelope: null,
  };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Whether two stored values hold the same data, whatever order their fields were written in. */
function sameData(a: unknown, b: unknown): boolean {
  if (!isObject(a) || !isObject(b)) return Object.is(a, b);
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameData(a[key], b[key]))
  );
}

/** Whether two engine inputs describe the same birth: the same moment or window, place and sex. */
export function sameInput(a: BirthInput, b: BirthInput): boolean {
  return sameData(a, b);
}

/** Whether the profile's chart was worked out from its own birth details and conventions, as the envelope records. */
export function chartFits(profile: Profile): boolean {
  const { envelope } = profile;
  return (
    envelope !== null && sameInput(envelope.input, profile.input) && conventionsMatch(envelope, profile.conventions)
  );
}

/** A profile with no chart, one from another engine, or one worked out for other birth details or conventions. */
export function needsRecompute(profile: Profile, engineVersion: string): boolean {
  return profile.envelope === null || profile.envelope.engine.version !== engineVersion || !chartFits(profile);
}

export function displayName(profile: Profile): string {
  return profile.label || `${profile.details.place.name}, ${profile.details.date.slice(0, 4)}`;
}

/** The waiting readings to let go when this one is kept beside the others: all but the newest WAITING_KEPT. */
function overflow(reading: ReadingRecord, others: readonly ReadingRecord[]): string[] {
  if (reading.state !== 'waiting') return [];
  const waiting = [reading, ...others.filter((r) => r.id !== reading.id && r.state === 'waiting')].sort(newestFirst);
  return waiting.slice(WAITING_KEPT).map((r) => r.id);
}

function hasId(value: { id?: unknown }): boolean {
  return typeof value.id === 'string';
}

/** Keeps and hands back structured clones, as IndexedDB does, so no caller shares an object with the store. */
export function memoryProfileStore(): ProfileStore {
  const profiles = new Map<string, Profile>();
  const settings = new Map<string, unknown>();
  const readings = new Map<string, ReadingRecord>();
  const readingsOf = (profileId: string): ReadingRecord[] =>
    [...readings.values()].filter((r) => r.profileId === profileId);
  return {
    persistent: false,
    list: async () => [...profiles.values()].map((profile) => structuredClone(profile)).sort(byCreation),
    get: async (id) => {
      const profile = profiles.get(id);
      return profile && structuredClone(profile);
    },
    put: async (profile) => {
      if (typeof profile.id !== 'string') throw new TypeError('a profile needs an id');
      profiles.set(profile.id, structuredClone(profile));
    },
    putMany: async (list, added = []) => {
      if (!list.every(hasId) || !added.every(hasId)) throw new TypeError('a profile and a reading need an id');
      const copies = list.map((profile) => structuredClone(profile));
      const readingCopies = added.map((reading) => structuredClone(reading));
      for (const copy of copies) profiles.set(copy.id, copy);
      for (const copy of readingCopies) readings.set(copy.id, copy);
    },
    remove: async (id) => {
      profiles.delete(id);
      for (const reading of readingsOf(id)) readings.delete(reading.id);
      settings.set('freeReadings', othersKept(settings.get('freeReadings'), id));
    },
    readings: async (profileId) =>
      readingsOf(profileId)
        .map((r) => structuredClone(r))
        .sort(newestFirst),
    putReading: async (reading) => {
      if (!hasId(reading)) throw new TypeError('a reading needs an id');
      const copy = structuredClone(reading);
      for (const id of overflow(copy, readingsOf(copy.profileId))) readings.delete(id);
      readings.set(copy.id, copy);
    },
    removeReading: async (id) => {
      readings.delete(id);
    },
    setReadingIds: async (id, ids) => {
      const kept = readings.get(id);
      if (!kept || kept.ids !== null) return false;
      readings.set(id, { ...kept, ids: [...ids] });
      return true;
    },
    setting: async (key) => structuredClone(settings.get(key)) as never,
    setSetting: async (key, value) => {
      settings.set(key, structuredClone(value));
    },
  };
}

function idbStore(db: IDBPDatabase<YuhdDb>): ProfileStore {
  return {
    persistent: true,
    list: async () => (await db.getAll('profiles')).sort(byCreation),
    get: (id) => db.get('profiles', id),
    put: async (profile) => {
      await db.put('profiles', profile);
    },
    putMany: async (list, added = []) => {
      const tx = db.transaction(['profiles', 'readings'], 'readwrite');
      const finished = tx.done;
      finished.catch(() => undefined);
      try {
        for (const profile of list) await tx.objectStore('profiles').put(profile);
        for (const reading of added) await tx.objectStore('readings').put(reading);
        await finished;
      } catch (error) {
        if (!tx.error) tx.abort();
        throw error;
      }
    },
    remove: async (id) => {
      const tx = db.transaction(['profiles', 'readings', 'settings'], 'readwrite');
      const readings = tx.objectStore('readings');
      const settings = tx.objectStore('settings');
      await tx.objectStore('profiles').delete(id);
      for (const key of await readings.index('profile').getAllKeys(id)) await readings.delete(key);
      await settings.put(othersKept(await settings.get('freeReadings'), id), 'freeReadings');
      await tx.done;
    },
    readings: async (profileId) => (await db.getAllFromIndex('readings', 'profile', profileId)).sort(newestFirst),
    putReading: async (reading) => {
      const tx = db.transaction('readings', 'readwrite');
      const others = await tx.store.index('profile').getAll(reading.profileId);
      for (const id of overflow(reading, others)) await tx.store.delete(id);
      await tx.store.put(reading);
      await tx.done;
    },
    removeReading: (id) => db.delete('readings', id),
    setReadingIds: async (id, ids) => {
      const tx = db.transaction('readings', 'readwrite');
      const kept = await tx.store.get(id);
      const set = kept !== undefined && kept.ids === null;
      if (kept && set) await tx.store.put({ ...kept, ids: [...ids] });
      await tx.done;
      return set;
    },
    setting: async (key) => (await db.get('settings', key)) as never,
    setSetting: async (key, value) => {
      await db.put('settings', value, key);
    },
  };
}

/** Builds each version's stores in turn, up to the version opened, so a database gains only what it lacks. */
export function upgradeYuhdDb(
  database: IDBPDatabase<YuhdDb>,
  oldVersion: number,
  newVersion: number | null = DB_VERSION,
): void {
  const target = newVersion ?? DB_VERSION;
  if (oldVersion < 1) {
    database.createObjectStore('profiles', { keyPath: 'id' });
    database.createObjectStore('settings');
  }
  if (oldVersion < 2 && target >= 2) {
    database.createObjectStore('readings', { keyPath: 'id' }).createIndex('profile', 'profileId');
  }
}

/** Opens the device's profile store; when the browser refuses IndexedDB, a store for this page only. */
export async function openProfileStore(): Promise<ProfileStore> {
  try {
    const db = await openDB<YuhdDb>(DB_NAME, DB_VERSION, {
      upgrade: (database, oldVersion, newVersion) => upgradeYuhdDb(database, oldVersion, newVersion),
      blocking() {
        db.close();
      },
    });
    return idbStore(db);
  } catch (error) {
    console.warn('yuhd: this browser is not keeping profiles; falling back to this page only', error);
    return memoryProfileStore();
  }
}
