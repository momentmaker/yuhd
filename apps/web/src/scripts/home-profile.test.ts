import { describe, expect, it, vi } from 'vitest';
import { memoryProfileStore, type ProfileStore } from '../lib/storage/profiles.ts';
import type { BirthConfirmed } from './birth-form.ts';
import { editIdFromHash, homeProfiles, keptSkyOf } from './home-profile.ts';

const CONFIRMED: BirthConfirmed = {
  details: {
    place: {
      name: 'Tokyo',
      label: 'Tokyo, Japan',
      lat: 35.6895,
      lon: 139.6917,
      timeZone: 'Asia/Tokyo',
      lmtUntil: null,
    },
    date: '1990-12-30',
    time: { kind: 'unknown' },
    fold: null,
  },
  resolved: {
    status: 'ok',
    time: { known: false, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
    start: { utcMs: Date.UTC(1990, 11, 29, 15), offsetSeconds: 32400, basis: 'zone' },
    end: { utcMs: Date.UTC(1990, 11, 30, 15), offsetSeconds: 32400, basis: 'zone' },
  },
  sex: 'male',
  label: 'Me',
};
const persistentStore = (): ProfileStore => ({ ...memoryProfileStore(), persistent: true });

describe('homeProfiles', () => {
  it('saves a confirmed birth as the active profile and asks to persist once', async () => {
    const persist = vi.fn(async () => 'persisted');
    const profiles = homeProfiles(persistentStore(), { persist });
    const saved = await profiles.save(CONFIRMED, null);
    expect(await profiles.active()).toEqual(saved);
    expect(saved.input).toEqual({ time: CONFIRMED.resolved.time, lat: 35.6895, lon: 139.6917, sex: 'male' });
    await profiles.save(CONFIRMED, null);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('never asks to persist a store that only lasts as long as the page', async () => {
    const persist = vi.fn(async () => 'persisted');
    await homeProfiles(memoryProfileStore(), { persist }).save(CONFIRMED, null);
    expect(persist).not.toHaveBeenCalled();
  });

  it('saves without waiting for the browser to answer the request to persist', { timeout: 1000 }, async () => {
    const profiles = homeProfiles(persistentStore(), { persist: () => new Promise(() => {}) });
    await expect(profiles.save(CONFIRMED, null)).resolves.toMatchObject({ label: 'Me' });
  });

  it('keeps one profile when the same birth is confirmed again', async () => {
    const store = memoryProfileStore();
    const profiles = homeProfiles(store);
    const first = await profiles.save(CONFIRMED, null);
    const again = await profiles.save(CONFIRMED, null);
    expect({ id: again.id, count: (await store.list()).length }).toEqual({ id: first.id, count: 1 });
  });

  it('updates the profile being edited, keeping its id and dropping its old chart', async () => {
    const store = memoryProfileStore();
    const profiles = homeProfiles(store);
    const first = await profiles.save(CONFIRMED, null);
    await store.put({ ...first, envelope: { schema: 1 } as never });
    const edited = await profiles.save({ ...CONFIRMED, label: 'Me again' }, first.id);
    expect(edited.id).toBe(first.id);
    expect(edited.createdAt).toBe(first.createdAt);
    expect(edited.envelope).toBeNull();
    expect((await store.list()).map((p) => p.label)).toEqual(['Me again']);
  });

  it('forgets one profile and clears it as active', async () => {
    const profiles = homeProfiles(memoryProfileStore());
    const saved = await profiles.save(CONFIRMED, null);
    await profiles.forget(saved.id);
    expect(await profiles.active()).toBeNull();
  });
});

describe('keptSkyOf', () => {
  it('places a window at its middle, with the time marked unknown', () => {
    const profile = { details: CONFIRMED.details, input: { time: CONFIRMED.resolved.time } } as never;
    expect(keptSkyOf(profile)).toEqual({ at: '1990-12-30T03:00:00.000Z', place: 'Tokyo', timeKnown: false });
  });

  it('places a known time at that instant', () => {
    const profile = { details: CONFIRMED.details, input: { time: { known: true, utc: '1990-12-30T13:49:00Z' } } };
    expect(keptSkyOf(profile as never)).toEqual({ at: '1990-12-30T13:49:00.000Z', place: 'Tokyo', timeKnown: true });
  });
});

describe('editIdFromHash', () => {
  it('reads #edit-<uuid> and nothing else', () => {
    expect(editIdFromHash('#edit-0f8fad5b-d9cb-469f-a165-70867728950e')).toBe('0f8fad5b-d9cb-469f-a165-70867728950e');
    expect(editIdFromHash('#yours')).toBeNull();
    expect(editIdFromHash('#edit-<script>')).toBeNull();
  });
});
