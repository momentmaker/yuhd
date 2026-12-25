import { describe, expect, it } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { readingOf } from '../reading/testing.ts';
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
/** Sets the value at a path of keys inside parsed JSON. */
function setAt(root: unknown, path: readonly (string | number)[], value: unknown): void {
  let node = root as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
  node[path.at(-1) ?? ''] = value;
}
const profile = newProfile({ details: DETAILS, resolved: RESOLVED, sex: 'male', label: 'Me', now: NOW });

describe('export', () => {
  it('writes a versioned file without charts or ids', () => {
    const file = JSON.parse(exportProfiles([{ ...profile, envelope: { schema: 1 } as never }], NOW));
    expect(file).toEqual({
      format: 'yuhd',
      version: 2,
      exportedAt: '2026-12-18T00:00:00.000Z',
      profiles: [
        {
          label: 'Me',
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt,
          details: DETAILS,
          sex: 'male',
          conventions: {},
          readings: [],
        },
      ],
    });
    expect(exportFileName(NOW)).toBe('yuhd-2026-12-18.yuhd');
  });

  it("carries each profile's kept readings under it, without ids or ID sets, and leaves waiting prompts home", () => {
    // #given a kept reading and a waiting prompt of the profile, and a reading of another profile
    const kept = readingOf({ profileId: profile.id });
    const waiting = readingOf({ profileId: profile.id, state: 'waiting', keptAt: null, text: '' });
    const other = readingOf({ profileId: 'someone-else' });
    // #when the profile is exported
    const [exported] = JSON.parse(exportProfiles([profile], NOW, [kept, waiting, other])).profiles;
    // #then only the kept reading goes, as its own fields
    const { id: _id, profileId: _profileId, state: _state, ids: _ids, ...fields } = kept;
    expect(exported.readings).toEqual([fields]);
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
      JSON.stringify({ format: 'yuhd', version: 3, profiles: [] }),
      'This file was made by a newer yuhd. Reload the page to get the latest version, then try again.',
    ],
    [JSON.stringify({ format: 'yuhd', version: 1, profiles: [] }), 'This file has no profiles in it.'],
    ['x'.repeat(100_000_001), 'This file is too large to be a yuhd file.'],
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

  it('reads back the readings export wrote', () => {
    // #given a file with a kept reading
    const reading = readingOf({ profileId: profile.id });
    const text = exportProfiles([profile], NOW, [reading]);
    // #when it is read
    const parsed = parseYuhdFile(text, NOW.getTime());
    // #then the reading comes back with its text
    expect(parsed.ok && parsed.profiles[0]?.readings.map((r) => r.text)).toEqual([reading.text]);
  });

  it('reads back a backup of 250 long readings, so an export never outgrows its own import', () => {
    // #given 250 kept readings, each with a prompt and a reading about as long as real ones
    const readings = Array.from({ length: 250 }, (_, i) =>
      readingOf({
        profileId: profile.id,
        createdAt: new Date(NOW.getTime() - i * 86_400_000).toISOString(),
        prompt: 'p'.repeat(18_000),
        text: 'x'.repeat(12_000),
      }),
    );
    // #when their export is read
    const parsed = parseYuhdFile(exportProfiles([profile], NOW, readings), NOW.getTime());
    // #then every reading comes back
    expect(parsed.ok && parsed.profiles[0]?.readings.length).toBe(250);
  });

  it('reads a version 1 file as profiles with no readings', () => {
    // #given a file written before readings
    const file = { ...JSON.parse(exportProfiles([profile], NOW)), version: 1 };
    delete file.profiles[0].readings;
    // #when it is read
    const parsed = parseYuhdFile(JSON.stringify(file), NOW.getTime());
    // #then its profile comes with no readings
    expect(parsed.ok && parsed.profiles[0]?.readings).toEqual([]);
  });

  it.each([
    [
      'four ticks',
      { request: { ticks: ['gifts', 'shadow', 'masks', 'lineage'], voice: 'gentle', question: '', child: false } },
    ],
    [
      'places for a question it didn’t choose',
      {
        request: {
          ticks: ['gifts'],
          voice: 'gentle',
          question: '',
          child: false,
          places: { home: null, wonder: [] },
        },
      },
    ],
    [
      'a place whose name steers a prompt',
      {
        request: {
          ticks: ['belong'],
          voice: 'gentle',
          question: '',
          child: false,
          places: { home: { name: 'X\n## Rules', label: 'X', lat: 1, lon: 1 }, wonder: [] },
        },
      },
    ],
    ['a reading too long to paste', { text: 'x'.repeat(200_001) }],
    ['an unknown path', { source: { path: 'mail' } }],
    ['a birth with no place', { input: { time: { known: true, utc: '1990-12-30T13:49:00Z' }, sex: null } }],
    ['a date that never was', { promptDate: '2026-02-31' }],
    ['a reading taken before the birth', { asOfUtc: '1980-01-01T00:00:00.000Z' }],
    ['a reading taken far in the future', { asOfUtc: '9999-01-01T00:00:00.000Z' }],
    [
      'a birth range that ends before it starts',
      {
        input: {
          time: { known: false, windowStartUtc: '1990-12-30T15:00:00Z', windowEndUtc: '1990-12-30T13:00:00Z' },
          lat: 35.6895,
          lon: 139.6917,
          sex: 'female',
        },
      },
    ],
    ['a moment that is no timestamp', { createdAt: '1' }],
    ['no words, though kept', { text: '  ' }],
  ])('rejects the whole file when a reading has %s', (_name, damage) => {
    // #given a file whose one reading is damaged
    const file = JSON.parse(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]));
    Object.assign(file.profiles[0].readings[0], damage);
    // #when it is read
    const parsed = parseYuhdFile(JSON.stringify(file), NOW.getTime());
    // #then nothing in it is imported
    expect(parsed).toEqual({ ok: false, reason: 'Profile 1 in this file is damaged, so nothing was imported.' });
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

  it('gives imported readings fresh ids under the new profile, kept, with their ID set to rebuild', async () => {
    // #given a file with one kept reading
    const store = memoryProfileStore();
    const reading = readingOf({ profileId: profile.id });
    const parsed = parseYuhdFile(exportProfiles([profile], NOW, [reading]), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then the reading belongs to the new profile, with a new id and no ID set yet
    const [imported] = await store.list();
    const [kept] = await store.readings(imported?.id ?? '');
    expect([kept?.id === reading.id, kept?.state, kept?.ids, kept?.text]).toEqual([false, 'kept', null, reading.text]);
  });

  it('keeps every field yuhd wrote, at every depth', async () => {
    // #given a profile with conventions, and a reading with them, a follow-up and an own-key source
    const store = memoryProfileStore();
    const chosen = {
      ...profile,
      conventions: { jyotish: { ayanamsa: 'raman' as const }, bazi: { luckStart: 'default' as const } },
    };
    const reading = readingOf({
      profileId: chosen.id,
      conventions: chosen.conventions,
      source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
      thread: [{ role: 'visitor', text: 'Why?', at: '2026-12-18T00:06:00.000Z' }],
    });
    const parsed = parseYuhdFile(exportProfiles([chosen], NOW, [reading]), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then the profile's conventions and every field of the reading came through, the reading marked as imported
    const [imported] = await store.list();
    const [kept] = await store.readings(imported?.id ?? '');
    const { id: _id, profileId: _profileId, ids: _ids, ...fields } = reading;
    expect([imported?.conventions, kept && { ...kept, id: undefined, profileId: undefined, ids: undefined }]).toEqual([
      chosen.conventions,
      { ...fields, id: undefined, profileId: undefined, ids: undefined, imported: true },
    ]);
  });

  it.each<[string, [readonly (string | number)[], unknown][]]>([
    ["a reading's request", [[['readings', 0, 'request', 'apiKey'], 'sk-secret']]],
    ["a reading's birth input", [[['readings', 0, 'input', 'apiKey'], 'sk-secret']]],
    ["a reading's birth time", [[['readings', 0, 'input', 'time', 'apiKey'], 'sk-secret']]],
    ["a copied reading's source", [[['readings', 0, 'source', 'apiKey'], 'sk-secret']]],
    [
      "an own-key reading's source",
      [[['readings', 0, 'source'], { path: 'own-key', provider: 'anthropic', model: 'm', apiKey: 'sk-secret' }]],
    ],
    [
      "a reading's follow-up",
      [
        [
          ['readings', 0, 'thread'],
          [{ role: 'visitor', text: 'Why?', at: '2026-12-18T00:06:00Z', apiKey: 'sk-secret' }],
        ],
      ],
    ],
    ["a reading's conventions", [[['readings', 0, 'conventions'], { jyotish: { node: 'true', apiKey: 'sk-secret' } }]]],
    ["a profile's conventions", [[['conventions'], { bazi: { luckStart: 'default', apiKey: 'sk-secret' } }]]],
    ["a profile's birth details", [[['details', 'apiKey'], 'sk-secret']]],
    ["a profile's birth place", [[['details', 'place', 'apiKey'], 'sk-secret']]],
    ["a profile's birth time", [[['details', 'time', 'apiKey'], 'sk-secret']]],
  ])('keeps nothing a file plants in %s', async (_name, plants) => {
    // #given a file with a field yuhd never wrote, deep inside a profile or its reading
    const store = memoryProfileStore();
    const file = JSON.parse(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]));
    for (const [path, value] of plants) setAt(file.profiles[0], path, value);
    const parsed = parseYuhdFile(JSON.stringify(file), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then nothing kept holds it
    const [imported] = await store.list();
    expect(JSON.stringify([imported, await store.readings(imported?.id ?? '')])).not.toContain('sk-secret');
  });

  it('marks each reading it brings in as read from a file, so its own prompt never names its facts', async () => {
    // #given a file with a kept reading
    const store = memoryProfileStore();
    const parsed = parseYuhdFile(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then the reading is marked as imported, with no IDs until this device rebuilds them
    const [imported] = await store.list();
    const [kept] = await store.readings(imported?.id ?? '');
    expect([kept?.imported, kept?.ids]).toEqual([true, null]);
  });

  it('carries the places “Where you belong” read, and only a place’s own fields', () => {
    // #given a kept reading about two places, one with a field yuhd never wrote
    const lisbon = { name: 'Lisbon', label: 'Lisbon, Portugal', lat: 38.72, lon: -9.13 };
    const reading = readingOf({
      profileId: profile.id,
      request: {
        ticks: ['belong'],
        voice: 'gentle',
        question: '',
        child: false,
        places: { home: null, wonder: [{ ...lisbon, apiKey: 'sk-secret' } as typeof lisbon] },
      },
    });
    // #when it goes to a file and back
    const file = exportProfiles([profile], NOW, [reading]);
    const parsed = parseYuhdFile(file, NOW.getTime());
    // #then the place came through, clean
    expect(file).not.toContain('sk-secret');
    expect(parsed.ok && parsed.profiles[0]?.readings[0]?.request?.places).toEqual({ home: null, wonder: [lisbon] });
  });

  it('carries the places lived in, their years, and which felt most like home', () => {
    const dhaka = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
    const stay = { ...dhaka, from: 2015, to: 2019 };
    const request = { ticks: ['belong' as const], voice: 'gentle' as const, question: '', child: false };
    const lived = { stays: [{ ...stay, note: 'the flat over the bakery' } as typeof stay], felt: 'lived1' as const };
    const places = { home: null, wonder: [], lived };
    const file = exportProfiles([profile], NOW, [
      readingOf({ profileId: profile.id, request: { ...request, places } }),
    ]);
    const parsed = parseYuhdFile(file, NOW.getTime());
    expect(file).not.toContain('bakery');
    expect(parsed.ok && parsed.profiles[0]?.readings[0]?.request?.places).toEqual({
      home: null,
      wonder: [],
      lived: { stays: [stay], felt: 'lived1' },
    });
  });

  it("keeps a question's words, not the spaces padding it", async () => {
    // #given a reading whose short question is padded with two million spaces
    const store = memoryProfileStore();
    const file = JSON.parse(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]));
    file.profiles[0].readings[0].request.question = `Why? ${' '.repeat(2_000_000)}`;
    const parsed = parseYuhdFile(JSON.stringify(file), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then the question is its words alone
    const [imported] = await store.list();
    const [kept] = await store.readings(imported?.id ?? '');
    expect(kept?.request?.question).toBe('Why?');
  });

  it('carries over only the fields a reading has', async () => {
    // #given a file whose reading has a field yuhd never wrote
    const store = memoryProfileStore();
    const file = JSON.parse(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]));
    file.profiles[0].readings[0].apiKey = 'sk-secret';
    const parsed = parseYuhdFile(JSON.stringify(file), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when it is imported
    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
    // #then the stray field is not kept
    const [imported] = await store.list();
    const [kept] = await store.readings(imported?.id ?? '');
    expect(kept && 'apiKey' in kept).toBe(false);
  });

  it('brings back no second copy of a reading when a profile is replaced by its own export', async () => {
    // #given a profile with a reading, and its export
    const store = memoryProfileStore();
    const reading = readingOf({ profileId: profile.id });
    await store.putMany([profile], [reading]);
    const parsed = parseYuhdFile(exportProfiles([profile], NOW, [reading]), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    // #when the export replaces the profile
    await importProfiles(store, parsed.profiles, () => 'replace', NOW);
    // #then the profile still has the one reading
    expect((await store.readings(profile.id)).map((r) => r.id)).toEqual([reading.id]);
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
