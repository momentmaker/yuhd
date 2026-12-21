import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { EXACT, profileOf } from '../chart/testing.ts';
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
  it('leaves the version 1 stores in place when a later version upgrades', async () => {
    const first = await openDB<YuhdDb>(DB_NAME, 1, { upgrade: (db, oldVersion) => upgradeYuhdDb(db, oldVersion) });
    first.close();
    const later = await openDB<YuhdDb>(DB_NAME, 2, { upgrade: (db, oldVersion) => upgradeYuhdDb(db, oldVersion) });
    expect([...later.objectStoreNames]).toEqual(['profiles', 'settings']);
    later.close();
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
