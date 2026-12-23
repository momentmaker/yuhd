import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import exactJson from '../src/lib/chart/fixtures/exact.json';
import { readingIds } from '../src/lib/reading/citations.ts';
import timingJson from '../src/lib/reading/fixtures/exact-timing-1y.json';
import { PROMPT_VERSION } from '../src/lib/reading/prompt.ts';
import { openProfileStore } from '../src/lib/storage/profiles.ts';
import {
  putReading,
  putSeed,
  SEED_ID,
  SEED_READING_ID,
  seedReading,
  seedRecord,
  UNCHARTED_SEED_ID,
} from './seed-device.ts';

type DatabaseShape = { name: string; version: number; stores: string[] };

async function databasesOnDevice(): Promise<DatabaseShape[]> {
  const shapes: DatabaseShape[] = [];
  for (const { name, version } of await indexedDB.databases()) {
    if (name === undefined || version === undefined) continue;
    const db = await openDB(name);
    shapes.push({ name, version, stores: [...db.objectStoreNames].sort() });
    db.close();
  }
  return shapes;
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('seedRecord', () => {
  it('seeds a chart from this engine, so the seeded page opens it instead of computing it (after an engine bump, rerun scripts/chart-fixtures.ts)', () => {
    const { envelope } = seedRecord() as unknown as { envelope: { engine: { version: string } } };
    expect(envelope.engine.version).toBe(ENGINE_VERSION);
  });

  it('seeds the same birth with no chart yet under its own id, as the home page keeps a new one', () => {
    const { id, envelope, label } = seedRecord({ chart: false });
    expect({ id, envelope, label }).toEqual({ id: UNCHARTED_SEED_ID, envelope: null, label: 'Tokyo test' });
  });
});

describe('putSeed', () => {
  it("keeps the seed where the site's profile store reads it, as the active profile", async () => {
    await putSeed(seedRecord());
    const store = await openProfileStore();
    const kept = await store.get(SEED_ID);
    expect({ persistent: store.persistent, id: kept?.id, active: await store.setting('activeProfile') }).toEqual({
      persistent: true,
      id: SEED_ID,
      active: SEED_ID,
    });
  });

  it('builds the database the site opens: the same name, version and stores', async () => {
    await putSeed(seedRecord());
    const seeded = await databasesOnDevice();
    globalThis.indexedDB = new IDBFactory();
    await openProfileStore();
    expect(seeded).toEqual(await databasesOnDevice());
  });
});

describe('seedReading', () => {
  const reading = seedReading() as unknown as {
    profileId: string;
    state: string;
    prompt: string;
    promptVersion: number;
    ids: string[];
    text: string;
  };

  it('keeps a reading of the seed profile answering the exact prompt snapshot, as this prompt version writes it', () => {
    const snapshot = readFileSync(new URL('../src/lib/reading/__prompts__/exact.md', import.meta.url), 'utf8');
    expect([reading.profileId, reading.state, reading.prompt === snapshot, reading.promptVersion]).toEqual([
      SEED_ID,
      'kept',
      true,
      PROMPT_VERSION,
    ]);
  });

  it("is kept on its prompt's date wherever it is read, from UTC-11 to UTC+12, so no list dates it after its keeping", () => {
    const { createdAt, keptAt, promptDate } = seedReading() as unknown as {
      createdAt: string;
      keptAt: string;
      promptDate: string;
    };
    const dayIn = (instant: string, offsetHours: number) =>
      new Date(Date.parse(instant) + offsetHours * 3_600_000).toISOString().slice(0, 10);
    const offsets = Array.from({ length: 24 }, (_, i) => i - 11);
    expect([...new Set(offsets.flatMap((h) => [dayIn(createdAt, h), dayIn(keptAt, h)]))]).toEqual([promptDate]);
  });

  it('cites only placements the chart lists, so every tag in it is found, as in a real kept reading', () => {
    // #given every ID the engine lists for the seed's chart and the snapshot's year
    const valid = new Set(readingIds(exactJson as unknown as ChartEnvelope, timingJson as unknown as TimingReport));
    // #then every tag the reading cites is one, and its IDs are those tags
    const cited = [...new Set([...reading.text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1]))];
    expect([cited.length > 40, cited.filter((id) => !valid.has(id ?? '')), reading.ids]).toEqual([true, [], cited]);
  });
});

describe('putReading', () => {
  it("keeps the reading where the site's profile store reads a profile's readings", async () => {
    await putSeed(seedRecord());
    await putReading(seedReading());
    const store = await openProfileStore();
    expect((await store.readings(SEED_ID)).map((r) => r.id)).toEqual([SEED_READING_ID]);
  });
});
