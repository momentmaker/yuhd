import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { EXACT, profileOf } from '../chart/testing.ts';
import { readingOf } from '../reading/testing.ts';
import {
  DB_NAME,
  displayName,
  memoryProfileStore,
  needsRecompute,
  newProfile,
  openProfileStore,
  type Profile,
  upgradeYuhdDb,
  type YuhdDb,
} from './profiles.ts';

const DETAILS: BirthDetails = {
  place: {
    name: 'Tokyo',
    label: 'Tokyo, Japan',
    lat: 35.6895,
    lon: 139.6917,
    timeZone: 'Asia/Tokyo',
    lmtUntil: Date.UTC(1887, 11, 31, 15),
  },
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
const RESOLVED: Extract<Resolved, { status: 'ok' }> = {
  status: 'ok',
  time: { known: true, utc: '1990-12-30T13:49:00Z' },
  start: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
  end: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
};
const make = (label: string, at: string): Profile =>
  newProfile({ details: DETAILS, resolved: RESOLVED, sex: 'female', label, now: new Date(at) });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('newProfile', () => {
  it('builds the engine input from the resolved time, the place and sex, with no chart yet', () => {
    const profile = make('Me', '2026-12-18T00:00:00Z');
    expect(profile).toMatchObject({
      label: 'Me',
      createdAt: '2026-12-18T00:00:00.000Z',
      sex: 'female',
      input: { time: { known: true, utc: '1990-12-30T13:49:00Z' }, lat: 35.6895, lon: 139.6917, sex: 'female' },
      conventions: {},
      envelope: null,
    });
    expect(profile.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('names an unlabeled profile by place and year', () => {
    expect(displayName(make('', '2026-12-18T00:00:00Z'))).toBe('Tokyo, 1990');
    expect(displayName(make('Mei', '2026-12-18T00:00:00Z'))).toBe('Mei');
  });
});

describe('needsRecompute', () => {
  const VERSION = EXACT.engine.version;

  it('is true without a chart or with a chart from another engine version', () => {
    expect([
      needsRecompute(profileOf(EXACT, { envelope: null }), VERSION),
      needsRecompute(profileOf(EXACT), '0.0.9'),
      needsRecompute(profileOf(EXACT), VERSION),
    ]).toEqual([true, true, false]);
  });

  it('is true when the chart was worked out for other birth details than the profile holds', () => {
    // #given a Tokyo chart kept on a profile whose birth place was since moved to Sydney
    const moved = profileOf(EXACT, { input: { ...EXACT.input, lat: -33.87, lon: 151.21 } });
    expect(needsRecompute(moved, VERSION)).toBe(true);
  });

  it('is true when the chart was worked out under other conventions than the profile holds', () => {
    const changed = profileOf(EXACT, { conventions: { jyotish: { ayanamsa: 'raman' } } });
    expect(needsRecompute(changed, VERSION)).toBe(true);
  });

  it("is false for the profile's own birth details and conventions, however they are written down", () => {
    // #given a default written out rather than left out, and the birth details' fields in another order
    const lahiri = profileOf(EXACT, { conventions: { jyotish: { ayanamsa: 'lahiri' } } });
    const reordered = profileOf(EXACT, {
      input: { sex: 'female', lon: EXACT.input.lon, lat: EXACT.input.lat, time: EXACT.input.time },
    });
    expect([needsRecompute(lahiri, VERSION), needsRecompute(reordered, VERSION)]).toEqual([false, false]);
  });
});

describe.each([
  ['IndexedDB', () => openProfileStore(), true],
  ['memory', async () => memoryProfileStore(), false],
])('the %s store', (_name, open, persistent) => {
  it('is the kind of store it claims to be', async () => {
    expect((await open()).persistent).toBe(persistent);
  });

  it('keeps profiles in the order they were made', async () => {
    const store = await open();
    const second = make('B', '2026-12-18T02:00:00Z');
    const first = make('A', '2026-12-18T01:00:00Z');
    await store.put(second);
    await store.put(first);
    expect((await store.list()).map((p) => p.label)).toEqual(['A', 'B']);
    expect(await store.get(first.id)).toEqual(first);
    await store.remove(first.id);
    expect((await store.list()).map((p) => p.label)).toEqual(['B']);
  });

  it('writes several profiles all or nothing', async () => {
    const store = await open();
    const good = make('ok', '2026-12-18T01:00:00Z');
    const broken = { ...make('broken', '2026-12-18T02:00:00Z'), id: undefined } as unknown as Profile;
    await expect(store.putMany([good, broken])).rejects.toThrow();
    expect(await store.list()).toEqual([]);
  });

  it('keeps a copy, so changing the saved object afterwards changes nothing kept', async () => {
    const store = await open();
    const profile = make('Me', '2026-12-18T01:00:00Z');
    await store.put(profile);
    profile.label = 'changed';
    expect((await store.get(profile.id))?.label).toBe('Me');
  });

  it('keeps a copy of each profile written together', async () => {
    const store = await open();
    const profile = make('Me', '2026-12-18T01:00:00Z');
    await store.putMany([profile]);
    profile.label = 'changed';
    expect((await store.list()).map((p) => p.label)).toEqual(['Me']);
  });

  it('hands back a copy, so changing what it returns changes nothing kept', async () => {
    const store = await open();
    const profile = make('Me', '2026-12-18T01:00:00Z');
    await store.put(profile);
    const [listed] = await store.list();
    const got = await store.get(profile.id);
    if (listed) listed.label = 'listed';
    if (got) got.label = 'got';
    expect((await store.get(profile.id))?.label).toBe('Me');
  });

  it('refuses a profile it cannot clone', async () => {
    const store = await open();
    const unclonable = { ...make('Me', '2026-12-18T01:00:00Z'), envelope: () => null } as unknown as Profile;
    await expect(store.put(unclonable)).rejects.toThrow();
  });

  it("keeps a profile's readings newest first, apart from other profiles' readings", async () => {
    // #given two profiles' readings, kept out of order
    const store = await open();
    const older = readingOf({ profileId: 'a', createdAt: '2026-12-18T01:00:00.000Z' });
    const newer = readingOf({ profileId: 'a', createdAt: '2026-12-18T02:00:00.000Z' });
    await store.putReading(older);
    await store.putReading(newer);
    await store.putReading(readingOf({ profileId: 'b' }));
    // #when the first profile's are read
    const read = await store.readings('a');
    // #then they come back newest first, and only theirs
    expect(read.map((r) => r.id)).toEqual([newer.id, older.id]);
  });

  it('keeps only the newest five waiting prompts of a profile, and every kept reading', async () => {
    // #given a kept reading and six waiting prompts, made an hour apart
    const store = await open();
    const kept = readingOf({ profileId: 'a', createdAt: '2026-12-18T00:00:00.000Z' });
    await store.putReading(kept);
    const waiting = [1, 2, 3, 4, 5, 6].map((hour) =>
      readingOf({
        profileId: 'a',
        state: 'waiting',
        keptAt: null,
        text: '',
        createdAt: `2026-12-18T0${hour}:00:00.000Z`,
      }),
    );
    // #when they are kept one by one
    for (const reading of waiting) await store.putReading(reading);
    // #then the oldest waiting prompt is gone, and the kept reading stays
    const ids = (await store.readings('a')).map((r) => r.id);
    expect(ids).toEqual([
      ...waiting
        .slice(1)
        .reverse()
        .map((r) => r.id),
      kept.id,
    ]);
  });

  it("sets an imported reading's IDs once they are rebuilt", async () => {
    // #given a reading imported with no IDs
    const store = await open();
    const reading = readingOf({ profileId: 'a', ids: null });
    await store.putReading(reading);
    // #when its rebuilt IDs arrive
    const set = await store.setReadingIds(reading.id, ['hd:type:manifestor']);
    // #then they are kept on it
    expect([set, (await store.readings('a'))[0]?.ids]).toEqual([true, ['hd:type:manifestor']]);
  });

  it('leaves a reading deleted while its IDs were being rebuilt deleted', async () => {
    // #given an imported reading, deleted before its rebuilt IDs arrive
    const store = await open();
    const reading = readingOf({ profileId: 'a', ids: null });
    await store.putReading(reading);
    await store.removeReading(reading.id);
    // #when they arrive
    const set = await store.setReadingIds(reading.id, ['hd:type:manifestor']);
    // #then nothing comes back
    expect([set, await store.readings('a')]).toEqual([false, []]);
  });

  it('removes a reading', async () => {
    // #given a kept reading
    const store = await open();
    const reading = readingOf({ profileId: 'a' });
    await store.putReading(reading);
    // #when it is removed
    await store.removeReading(reading.id);
    // #then the profile has none
    expect(await store.readings('a')).toEqual([]);
  });

  it("removes a profile's readings with the profile, and no one else's", async () => {
    // #given two profiles, each with a reading
    const store = await open();
    const mine = make('Me', '2026-12-18T01:00:00Z');
    const theirs = make('Them', '2026-12-18T02:00:00Z');
    await store.putMany([mine, theirs], [readingOf({ profileId: mine.id }), readingOf({ profileId: theirs.id })]);
    // #when the first profile is removed
    await store.remove(mine.id);
    // #then its reading went with it, and the other's stays
    expect([(await store.readings(mine.id)).length, (await store.readings(theirs.id)).length]).toEqual([0, 1]);
  });

  it("forgets a profile's free readings' tokens and charts with the profile, and no one else's (the final review)", async () => {
    const store = await open();
    const mine = make('Me', '2026-12-18T01:00:00Z');
    const theirs = make('Them', '2026-12-18T02:00:00Z');
    await store.putMany([mine, theirs], []);
    const kept = (reading: string, profile: string) => ({
      reading,
      profile,
      token: 't',
      provider: 'anthropic' as const,
      model: 'claude-opus-5-5',
      expires: '2027-01-01T00:00:00.000Z',
      questions: 3,
      used: 0,
      chart: {} as never,
    });
    await store.setSetting('freeReadings', [kept('r1', mine.id), kept('r2', theirs.id)]);
    await store.remove(mine.id);
    expect((await store.setting('freeReadings'))?.map((entry) => entry.reading)).toEqual(['r2']);
  });

  it('writes profiles and readings all or nothing', async () => {
    // #given a profile and a reading without an id
    const store = await open();
    const profile = make('Me', '2026-12-18T01:00:00Z');
    const broken = { ...readingOf({ profileId: profile.id }), id: undefined } as unknown as ReturnType<
      typeof readingOf
    >;
    // #when they are written together
    const writing = store.putMany([profile], [broken]);
    // #then the write fails and keeps nothing
    await expect(writing).rejects.toThrow();
    expect(await store.list()).toEqual([]);
  });

  it('keeps settings', async () => {
    const store = await open();
    expect(await store.setting('activeProfile')).toBeUndefined();
    await store.setSetting('activeProfile', 'abc');
    await store.setSetting('jyotishStyle', 'north');
    expect(await store.setting('activeProfile')).toBe('abc');
    expect(await store.setting('jyotishStyle')).toBe('north');
  });
});

describe('the database upgrade', () => {
  const upgrade = { upgrade: upgradeYuhdDb };

  it('adds the readings store to a version 1 database, keeping its stores', async () => {
    // #given a database at version 1, as phase 3a left it
    (await openDB<YuhdDb>(DB_NAME, 1, upgrade)).close();
    // #when version 2 opens it
    const later = await openDB<YuhdDb>(DB_NAME, 2, upgrade);
    // #then it has all three stores
    expect([...later.objectStoreNames]).toEqual(['profiles', 'readings', 'settings']);
    later.close();
  });

  it("keeps a version 1 database's profiles through the upgrade", async () => {
    // #given a profile kept at version 1
    const first = await openDB<YuhdDb>(DB_NAME, 1, upgrade);
    const profile = make('Me', '2026-12-18T00:00:00Z');
    await first.put('profiles', profile);
    first.close();
    // #when the store opens at the current version
    const store = await openProfileStore();
    // #then the profile is there, with no readings yet
    expect([await store.get(profile.id), await store.readings(profile.id)]).toEqual([profile, []]);
  });
});

describe('openProfileStore when the browser refuses storage', () => {
  it('falls back to a store that keeps nothing past this page, and says so', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    globalThis.indexedDB = {
      open: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    } as unknown as IDBFactory;
    const store = await openProfileStore();
    expect(store.persistent).toBe(false);
    await store.put(make('Me', '2026-12-18T00:00:00Z'));
    expect(await store.list()).toHaveLength(1);
  });
});
