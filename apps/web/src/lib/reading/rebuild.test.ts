import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it } from 'vitest';
import { EXACT, fakeEngine, TIMING } from '../chart/testing.ts';
import { readingIds } from './citations.ts';
import { rebuildIds } from './rebuild.ts';
import { readingOf } from './testing.ts';

describe('rebuildIds', () => {
  it("rebuilds an imported reading's IDs from its own birth, conventions and moment", async () => {
    // #given a reading imported with its conventions and the moment its year was taken
    const engine = fakeEngine();
    const reading = readingOf({
      profileId: 'p',
      ids: null,
      conventions: { jyotish: { ayanamsa: 'raman' } },
      asOfUtc: '2026-06-01T08:00:00.000Z',
    });
    // #when its IDs are rebuilt
    const ids = await rebuildIds(engine, reading);
    // #then the engine charted it with those conventions, as of that moment, and the IDs are the chart's and year's
    expect([engine.calls.chart, engine.calls.timing, ids]).toEqual([
      [{ jyotish: { ayanamsa: 'raman' } }],
      ['2026-06-01T08:00:00.000Z'],
      readingIds(
        {
          ...EXACT,
          conventions: { ...EXACT.conventions, jyotish: { ...EXACT.conventions.jyotish, ayanamsa: 'raman' } },
        },
        TIMING,
      ),
    ]);
  });

  it("passes on an engine error, for the page to leave the reading's tags unchecked", async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('invalid-input', 'no such moment'));
    await expect(rebuildIds(engine, readingOf({ profileId: 'p', ids: null }))).rejects.toThrow(EngineError);
  });
});
