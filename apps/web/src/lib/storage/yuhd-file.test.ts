import { describe, expect, it } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { memoryProfileStore, newProfile } from './profiles.ts';
import { exportFileName, exportProfiles, importProfiles, parseYuhdFile } from './yuhd-file.ts';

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
const NOW = new Date('2026-12-18T00:00:00Z');
const profile = newProfile({ details: DETAILS, resolved: RESOLVED, sex: 'male', label: 'Me', now: NOW });

describe('export', () => {
  it('writes a versioned file without charts or ids', () => {
    const file = JSON.parse(exportProfiles([{ ...profile, envelope: { schema: 1 } as never }], NOW));
    expect(file).toEqual({
      format: 'yuhd',
      version: 1,
      exportedAt: '2026-12-18T00:00:00.000Z',
      profiles: [
        {
          label: 'Me',
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt,
          details: DETAILS,
          sex: 'male',
          conventions: {},
        },
      ],
    });
    expect(exportFileName(NOW)).toBe('yuhd-2026-12-18.yuhd');
  });
});

describe('parseYuhdFile', () => {
  it('reads back what export wrote, re-reading each birth time', () => {
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    expect(parsed).toMatchObject({
      ok: true,
      profiles: [{ exported: { label: 'Me' }, resolved: { time: { utc: '1990-12-30T13:49:00Z' } } }],
    });
  });

  it.each([
    ['not json', "This isn't a yuhd file."],
    [JSON.stringify({ format: 'other', version: 1, profiles: [] }), "This isn't a yuhd file."],
    [
      JSON.stringify({ format: 'yuhd', version: 2, profiles: [] }),
      'This file was made by a newer yuhd. Reload the page to get the latest version, then try again.',
    ],
    [JSON.stringify({ format: 'yuhd', version: 1, profiles: [] }), 'This file has no profiles in it.'],
    ['x'.repeat(5_000_001), 'This file is too large to be a yuhd file.'],
  ])('rejects %#', (text, reason) => {
    expect(parseYuhdFile(text, NOW.getTime())).toEqual({ ok: false, reason });
  });

  it('rejects the whole file when one profile is damaged', () => {
    const file = JSON.parse(exportProfiles([profile, profile], NOW));
    file.profiles[1].details.place.lat = 'north';
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toEqual({
      ok: false,
      reason: 'Profile 2 in this file is damaged, so nothing was imported.',
    });
  });

  it('rejects a profile whose birth time cannot be read', () => {
    const file = JSON.parse(exportProfiles([profile], NOW));
    file.profiles[0].details = {
      ...DETAILS,
      place: { ...DETAILS.place, timeZone: 'America/Los_Angeles' },
      date: '2021-11-07',
      time: { kind: 'exact', time: '01:30' },
    };
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toEqual({
      ok: false,
      reason: "Profile 1 in this file has a birth time that can't be read, so nothing was imported.",
    });
  });

  it('rejects an unknown time zone', () => {
    const file = JSON.parse(exportProfiles([profile], NOW));
    file.profiles[0].details.place.timeZone = 'Mars/Olympus_Mons';
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toMatchObject({
      ok: false,
      reason: 'Profile 1 in this file is damaged, so nothing was imported.',
    });
  });
});

describe('importProfiles', () => {
  it('adds new profiles with fresh ids and no chart', async () => {
    const store = memoryProfileStore();
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(await importProfiles(store, parsed.profiles, () => 'keep-both', NOW)).toEqual({ added: 1, replaced: 0 });
    const [imported] = await store.list();
    expect(imported?.id).not.toBe(profile.id);
    expect(imported?.envelope).toBeNull();
    expect(imported?.input.time).toEqual({ known: true, utc: '1990-12-30T13:49:00Z' });
  });

  it('replaces a matching profile in place when asked', async () => {
    const store = memoryProfileStore();
    await store.put(profile);
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(await importProfiles(store, parsed.profiles, () => 'replace', NOW)).toEqual({ added: 0, replaced: 1 });
    expect((await store.list()).map((p) => p.id)).toEqual([profile.id]);
  });
});
