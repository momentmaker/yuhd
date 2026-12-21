import 'fake-indexeddb/auto';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { openProfileStore } from '../src/lib/storage/profiles.ts';
import { putSeed, SEED_ID, seedRecord, UNCHARTED_SEED_ID } from './seed-device.ts';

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
