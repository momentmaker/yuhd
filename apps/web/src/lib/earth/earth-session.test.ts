import { describe, expect, it } from 'vitest';
import { EXACT, fakeEngine, TIMING } from '../chart/testing.ts';
import { bornIn, earthOf } from './earth-session.ts';
import { CHICAGO, LISBON, PLACES, TOKYO } from './testing.ts';

const asked = (over: object = {}) => ({
  envelope: EXACT,
  timing: TIMING,
  conventions: {},
  born: TOKYO,
  places: { home: CHICAGO, wonder: [LISBON] },
  ...over,
});

describe('earthOf', () => {
  it('asks the engine about the birthplace, home and the places wondered about, in that order', async () => {
    const engine = fakeEngine();
    const earth = await earthOf(engine, PLACES, asked());
    expect(engine.calls.earth[0]?.places.map(({ lat }) => lat)).toEqual([TOKYO.lat, CHICAGO.lat, LISBON.lat]);
    expect(earth?.places.map(({ key, name, timeZone }) => [key, name, timeZone])).toEqual([
      ['born', 'Tokyo', 'Asia/Tokyo'],
      ['home', 'Chicago', 'America/Chicago'],
      ['one', 'Lisbon', 'Europe/Lisbon'],
    ]);
    expect(earth?.at.toISOString()).toBe('1990-12-30T13:49:32.000Z');
  });

  it('is null when a newer request took its place, so an old map is never drawn over a new one', async () => {
    const engine = fakeEngine();
    const first = earthOf(engine, PLACES, asked());
    const second = earthOf(engine, PLACES, asked({ places: { home: null, wonder: [] } }));
    expect(await first).toBeNull();
    expect((await second)?.places).toHaveLength(1);
  });
});

describe('bornIn', () => {
  it("is the profile's own place while the chart was cast there", () => {
    expect(bornIn({ lat: TOKYO.lat, lon: TOKYO.lon }, TOKYO, PLACES)).toEqual(TOKYO);
  });

  it("is the nearest listed place to a reading's own birthplace, after the profile moved", () => {
    const born = bornIn({ lat: CHICAGO.lat, lon: CHICAGO.lon }, TOKYO, PLACES);
    expect([born.name, born.lat, born.lon]).toEqual(['Chicago', CHICAGO.lat, CHICAGO.lon]);
  });
});
