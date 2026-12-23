import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it } from 'vitest';
import { EXACT, fakeEngine, TIMING } from '../chart/testing.ts';
import { readingChart } from './rebuild.ts';
import { readingOf } from './testing.ts';

const HELD = { input: readingOf({ profileId: 'p' }).input, conventions: {}, envelope: EXACT };

describe('readingChart', () => {
  it("rebuilds a reading's chart from its own birth and conventions, and its year as of its moment", async () => {
    // #given a reading written with other conventions than the profile's chart, and the moment its year was taken
    const engine = fakeEngine();
    const reading = readingOf({
      profileId: 'p',
      ids: null,
      conventions: { jyotish: { ayanamsa: 'raman' } },
      asOfUtc: '2026-06-01T08:00:00.000Z',
    });
    // #when its chart is rebuilt
    const chart = await readingChart(engine, reading, HELD);
    // #then the engine charted it with those conventions, as of that moment
    expect([
      engine.calls.chart,
      engine.calls.timing,
      chart?.envelope.conventions.jyotish.ayanamsa,
      chart?.timing,
    ]).toEqual([[{ jyotish: { ayanamsa: 'raman' } }], ['2026-06-01T08:00:00.000Z'], 'raman', TIMING]);
  });

  it("takes the profile's chart when the reading was written from the same birth and conventions", async () => {
    // #given a reading written from the profile's birth and conventions, its fields in another order
    const engine = fakeEngine();
    const { lat, lon, time, sex } = HELD.input;
    const reading = readingOf({ profileId: 'p', input: { sex, time, lon, lat }, conventions: {} });
    // #when its chart is rebuilt
    const chart = await readingChart(engine, reading, HELD);
    // #then the engine charts nothing again, and only the year is asked for
    expect([engine.calls.chart, engine.calls.sensitivity, engine.calls.timing.length, chart?.envelope]).toEqual([
      [],
      0,
      1,
      EXACT,
    ]);
  });

  it("passes on an engine error, for the page to leave the reading's tags unchecked", async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('invalid-input', 'no such moment'));
    await expect(readingChart(engine, readingOf({ profileId: 'p', ids: null }), null)).rejects.toThrow(EngineError);
  });
});
