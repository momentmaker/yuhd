import type { BirthInput, ChartEnvelope, ConventionsOverride } from '@yuhd/engine';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { conventionsMatch } from '../chart/conventions.ts';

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
export type Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north' };
export type ProfileStore = {
  /** False when the browser refused storage: profiles then last only as long as this page. */
  readonly persistent: boolean;
  list(): Promise<Profile[]>;
  get(id: string): Promise<Profile | undefined>;
  put(profile: Profile): Promise<void>;
  /** Writes every profile, or none of them. */
  putMany(profiles: readonly Profile[]): Promise<void>;
  remove(id: string): Promise<void>;
  setting<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined>;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
};

export const DB_NAME = 'yuhd';
const DB_VERSION = 1;

export interface YuhdDb extends DBSchema {
  profiles: { key: string; value: Profile };
  settings: { key: string; value: unknown };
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

/** Keeps and hands back structured clones, as IndexedDB does, so no caller shares an object with the store. */
export function memoryProfileStore(): ProfileStore {
  const profiles = new Map<string, Profile>();
  const settings = new Map<string, unknown>();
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
    putMany: async (list) => {
      if (list.some((profile) => typeof profile.id !== 'string')) throw new TypeError('a profile needs an id');
      const copies = list.map((profile) => structuredClone(profile));
      for (const copy of copies) profiles.set(copy.id, copy);
    },
    remove: async (id) => {
      profiles.delete(id);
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
    putMany: async (list) => {
      const tx = db.transaction('profiles', 'readwrite');
      const finished = tx.done;
      finished.catch(() => undefined);
      try {
        for (const profile of list) await tx.store.put(profile);
        await finished;
      } catch (error) {
        if (!tx.error) tx.abort();
        throw error;
      }
    },
    remove: (id) => db.delete('profiles', id),
    setting: async (key) => (await db.get('settings', key)) as never,
    setSetting: async (key, value) => {
      await db.put('settings', value, key);
    },
  };
}

/** Builds version 1's stores; a later version adds its own step after this one, for databases already at 1. */
export function upgradeYuhdDb(database: IDBPDatabase<YuhdDb>, oldVersion: number): void {
  if (oldVersion < 1) {
    database.createObjectStore('profiles', { keyPath: 'id' });
    database.createObjectStore('settings');
  }
}

/** Opens the device's profile store; when the browser refuses IndexedDB, a store for this page only. */
export async function openProfileStore(): Promise<ProfileStore> {
  try {
    const db = await openDB<YuhdDb>(DB_NAME, DB_VERSION, {
      upgrade: (database, oldVersion) => upgradeYuhdDb(database, oldVersion),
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
