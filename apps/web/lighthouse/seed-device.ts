import { readFileSync } from 'node:fs';

/** The seed profile's ID: `/chart#<SEED_ID>` opens it. */
export const SEED_ID = '00000000-0000-4000-8000-000000000001';
/** The same birth kept with no chart yet, as the home page keeps a new one: `/chart#<UNCHARTED_SEED_ID>` computes it. */
export const UNCHARTED_SEED_ID = '00000000-0000-4000-8000-000000000002';

/** The seed profile's kept reading's ID. */
export const SEED_READING_ID = '00000000-0000-4000-8000-0000000000a1';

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
 * A kept reading of the seed profile, as /reading opens it for a returning visitor: Opus's reading of this chart from
 * the prompt evals (seed-reading.md; the 3b comps show it), answering the exact prompt snapshot it was asked with. Its
 * IDs are the tags it cites, every one of which the chart lists (the seed-device test holds that true).
 */
export function seedReading(): SeedRecord {
  const { input, envelope } = seedRecord() as SeedRecord & {
    input: unknown;
    envelope: { engine: { version: string } };
  };
  const text = readFileSync(new URL('./seed-reading.md', import.meta.url), 'utf8');
  return {
    id: SEED_READING_ID,
    profileId: SEED_ID,
    createdAt: '2026-12-18T11:00:00.000Z',
    state: 'kept',
    keptAt: '2026-12-18T11:12:00.000Z',
    request: {
      ticks: ['gifts', 'chapter', 'year'],
      voice: 'gentle',
      question: 'Why do I keep starting over?',
      child: false,
    },
    promptDate: '2026-12-18',
    asOfUtc: '2026-12-18T00:00:00Z',
    promptVersion: 1,
    engineVersion: envelope.engine.version,
    input,
    conventions: {},
    prompt: readFileSync(new URL('../src/lib/reading/__prompts__/exact.md', import.meta.url), 'utf8'),
    source: { path: 'copy' },
    text,
    ids: [...new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1]))],
    thread: [],
    stoppedEarly: false,
  };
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

/** Keeps a reading in the site's IndexedDB, after putSeed has made it. Like putSeed, it runs in the page. */
export function putReading(record: SeedRecord): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('yuhd', 2);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction('readings', 'readwrite');
      transaction.objectStore('readings').put(record);
      transaction.oncomplete = () => {
        open.result.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
