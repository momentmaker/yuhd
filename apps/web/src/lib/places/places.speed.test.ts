import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from './places.ts';

/**
 * A speed test, so it runs in the `speed` project, alone, after every other test: timed beside the browser tests on a
 * 2-core CI runner, the median keystroke measured 36 ms where it takes about 4 ms by itself.
 */
describe('the real places file, timed', () => {
  const real = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));

  it('answers a keystroke in under 30 ms, as the median of 25 typed in a row', () => {
    // #given a visitor typing "san fr" five times over
    const times: number[] = [];
    for (let round = 0; round < 5; round += 1) {
      for (const query of ['s', 'sa', 'san', 'san f', 'san fr']) {
        const t0 = performance.now();
        real.search(query);
        times.push(performance.now() - t0);
      }
    }
    // #then the middle keystroke is answered inside the budget
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
    expect(median).toBeLessThan(30);
  });
});
