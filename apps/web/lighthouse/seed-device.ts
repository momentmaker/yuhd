import { readFileSync } from 'node:fs';

/** The seed profile's ID: `/chart#<SEED_ID>` opens it. */
export const SEED_ID = '00000000-0000-4000-8000-000000000001';
/** The same birth kept with no chart yet, as the home page keeps a new one: `/chart#<UNCHARTED_SEED_ID>` computes it. */
export const UNCHARTED_SEED_ID = '00000000-0000-4000-8000-000000000002';

export type SeedRecord = { id: string } & Record<string, unknown>;

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

/**
 * The synthetic Tokyo profile in seed-profile.json, with the chart this engine computes for it (the exact fixture);
 * with `chart: false`, the same birth under UNCHARTED_SEED_ID with no chart at all.
 */
export function seedRecord({ chart = true }: { chart?: boolean } = {}): SeedRecord {
  const profile = readJson('./seed-profile.json');
  if (typeof profile !== 'object' || profile === null || !('id' in profile) || profile.id !== SEED_ID) {
    throw new Error(`lighthouse/seed-profile.json should hold the profile ${SEED_ID}`);
  }
  if (!chart) return { ...profile, id: UNCHARTED_SEED_ID, envelope: null };
  return { ...profile, id: SEED_ID, envelope: readJson('../src/lib/chart/fixtures/exact.json') };
}

/**
 * Keeps a record in the site's IndexedDB as the active profile. It runs in the page, sent by Playwright's or
 * puppeteer's `evaluate`, so it uses nothing from this module.
 */
export function putSeed(record: SeedRecord): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    // The site's database as profiles.ts builds it (DB_VERSION 2); the seed-device test holds the two together.
    const open = indexedDB.open('yuhd', 2);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('profiles', { keyPath: 'id' });
      open.result.createObjectStore('settings');
      open.result.createObjectStore('readings', { keyPath: 'id' }).createIndex('profile', 'profileId');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction(['profiles', 'settings'], 'readwrite');
      transaction.objectStore('profiles').put(record);
      transaction.objectStore('settings').put(record.id, 'activeProfile');
      transaction.oncomplete = () => {
        open.result.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
