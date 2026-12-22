import { describe, expect, it } from 'vitest';
import { resolveBirth } from '../birth/resolve.ts';
import { newProfile, type Profile } from '../storage/profiles.ts';
import { chartHref, chartLights, chartTarget, litHref, profileFromPayload } from './chart-link.ts';
import { EXACT, EXACT_DETAILS, TIMING } from './testing.ts';

const NOW = new Date('2026-12-18T12:00:00Z');
const ID = '00000000-0000-4000-8000-00000000000a';

function profile(label: string): Profile {
  const resolved = resolveBirth(EXACT_DETAILS, NOW.getTime());
  if (resolved.status !== 'ok') throw new Error('the Tokyo birth resolves');
  return {
    ...newProfile({ details: EXACT_DETAILS, resolved, sex: 'female', label, now: NOW, id: ID }),
    conventions: { bazi: { dayRollover: '00:00' } },
  };
}

describe('links to a chart', () => {
  it('names a kept profile by its ID', () => {
    expect(chartHref(profile('Tokyo test'), true, NOW)).toBe(`/chart#${ID}`);
    expect(chartTarget(`#${ID}`)).toEqual({ kind: 'profile', id: ID, lit: null });
  });

  it("names a placement to light after the profile's ID, as a reading's note links to it", () => {
    // #given a note's link to the Moon's house
    const href = litHref(ID, 'jy:moon:house:9');
    // #when the chart page reads it
    // #then it opens the profile with that placement lit
    expect([href, chartTarget(href.slice('/chart'.length))]).toEqual([
      `/chart#${ID}/jy:moon:house:9`,
      { kind: 'profile', id: ID, lit: 'jy:moon:house:9' },
    ]);
  });

  it('opens the profile with nothing lit when what follows its ID is no citation', () => {
    expect([chartTarget(`#${ID}/<script>`), chartTarget(`#${ID}/`)]).toEqual([
      { kind: 'profile', id: ID, lit: null },
      { kind: 'profile', id: ID, lit: null },
    ]);
  });

  it("carries a can't-keep window's birth details in the fragment, every character intact", () => {
    const original = profile('祖母 in Kyoto, a label long enough to reach the sixty-character limit'.slice(0, 60));
    const href = chartHref(original, false, NOW);
    expect(href).toMatch(/^\/chart#yuhd=[A-Za-z0-9_-]+$/);
    const target = chartTarget(href.slice('/chart'.length));
    if (target.kind !== 'payload') throw new Error(`expected a payload, got ${target.kind}`);
    const carried = profileFromPayload(target.text, NOW);
    expect(carried).toMatchObject({
      label: original.label,
      details: original.details,
      sex: 'female',
      conventions: { bazi: { dayRollover: '00:00' } },
      envelope: null,
    });
    expect(carried?.input).toEqual(original.input);
  });

  it('falls back to the active profile for anything else in the fragment', () => {
    expect(chartTarget('')).toEqual({ kind: 'active' });
    expect(chartTarget('#charts')).toEqual({ kind: 'active' });
  });

  it('calls a carried link damaged when its birth details cannot be read, rather than opening another chart', () => {
    expect(chartTarget('#yuhd=%%%')).toEqual({ kind: 'damaged' });
    expect(chartTarget('#yuhd=_w')).toEqual({ kind: 'damaged' });
  });

  it('refuses a payload that is not a yuhd file', () => {
    expect(profileFromPayload('not json', NOW)).toBeNull();
    expect(
      profileFromPayload(
        JSON.stringify({ format: 'yuhd', version: 1, exportedAt: NOW.toISOString(), profiles: [{ label: 'x' }] }),
        NOW,
      ),
    ).toBeNull();
  });
});

describe('chartLights', () => {
  it('names the IDs the chart page can light: those its fact rows and its lines of right now carry', () => {
    // #given the Tokyo test chart and its year
    const lights = chartLights(EXACT, TIMING);
    // #when a few IDs are asked about
    const asked = [
      'hd:type:manifestor',
      'jy:moon:house:9',
      'jy:dasha:jupiter',
      'jy:house:1:lord:mercury',
      'jy:transit:saturn:pisces',
    ];
    // #then a row's and a line's are lit, and a house lord's and a transit's, which have no row, are not
    expect(asked.map((id) => lights.has(id))).toEqual([true, true, true, false, false]);
  });
});
