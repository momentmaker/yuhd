import { describe, expect, it } from 'vitest';
import { keepSky } from '../../scripts/sky/kept-sky.ts';
import { migrateKeptSky } from './migrate-kept-sky.ts';
import { memoryProfileStore, type ProfileStore } from './profiles.ts';

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}
const persistent = (): ProfileStore => ({ ...memoryProfileStore(), persistent: true });
const NOW = new Date('2026-12-18T00:00:00Z');

describe('migrateKeptSky', () => {
  it('turns an exact kept sky into the active profile and removes the old key', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T13:49:00.000Z', place: 'Tokyo', timeKnown: true }, storage);
    const store = persistent();
    const profile = await migrateKeptSky(store, storage, NOW);
    expect(profile).toMatchObject({
      label: '',
      details: {
        date: '1990-12-30',
        time: { kind: 'exact', time: '22:49' },
        place: { name: 'Tokyo', timeZone: 'Asia/Tokyo' },
      },
      input: { time: { known: true, utc: '1990-12-30T13:49:00Z' } },
    });
    expect(await store.setting('activeProfile')).toBe(profile?.id);
    expect(storage.length).toBe(0);
    expect(await migrateKeptSky(store, storage, NOW)).toBeNull();
  });

  it('keeps an unknown time unknown', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T03:00:00.000Z', place: 'Tokyo', timeKnown: false }, storage);
    const profile = await migrateKeptSky(persistent(), storage, NOW);
    expect(profile?.details.time).toEqual({ kind: 'unknown' });
    expect(profile?.input.time).toEqual({
      known: false,
      windowStartUtc: '1990-12-29T15:00:00Z',
      windowEndUtc: '1990-12-30T15:00:00Z',
    });
  });

  it('leaves the old key in place when the store keeps nothing', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T13:49:00.000Z', place: 'Tokyo', timeKnown: true }, storage);
    await migrateKeptSky(memoryProfileStore(), storage, NOW);
    expect(storage.length).toBe(1);
  });
});
