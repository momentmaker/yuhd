import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Assertion = [string, { maxNumericValue?: number; minScore?: number; aggregationMethod?: string }];
type SeededConfig = {
  ci: {
    collect: { url: string[]; numberOfRuns: number };
    assert: { assertMatrix: { matchingUrlPattern: string; assertions: Record<string, Assertion> }[] };
  };
};

const config = JSON.parse(
  readFileSync(new URL('../lighthouserc.seeded.json', import.meta.url), 'utf8'),
) as SeededConfig;
const { url, numberOfRuns } = config.ci.collect;
const WHY =
  'Lighthouse CI seeds once per listed URL and /chart keeps the chart it computes; lighthouse/seed.cjs explains why each URL is listed once per run';

describe('the seeded Lighthouse config', () => {
  it('gives each listed URL one run, so every run starts from a fresh seed', () => {
    expect(numberOfRuns, WHY).toBe(1);
  });

  it.each([
    ['/profiles', 'http://localhost:4419/profiles'],
    ['/chart', 'http://localhost:4419/chart#00000000-0000-4000-8000-000000000001'],
    ['/reading', 'http://localhost:4419/reading#00000000-0000-4000-8000-000000000001'],
  ])('holds the layout shift on %s to at most 0.1, at the median of its runs', (_page, address) => {
    const shift = config.ci.assert.assertMatrix
      .filter((entry) => new RegExp(entry.matchingUrlPattern).test(address))
      .map((entry) => entry.assertions['cumulative-layout-shift'])
      .find((assertion) => assertion !== undefined);
    expect(shift).toEqual(['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }]);
  });

  it("holds /reading, seeded with a kept reading, to the spec's performance floor at the median of its runs", () => {
    // #given the reading page of the seeded profile, which spec 8.3 holds to 90 on the reference phone
    const address = 'http://localhost:4419/reading#00000000-0000-4000-8000-000000000001';
    const score = config.ci.assert.assertMatrix
      .filter((entry) => new RegExp(entry.matchingUrlPattern).test(address))
      .map((entry) => entry.assertions['categories:performance'])
      .find((assertion) => assertion !== undefined);
    // #then it is listed, and its score is held at 0.9
    expect([url.includes(address), score]).toEqual([true, ['error', { minScore: 0.9, aggregationMethod: 'median' }]]);
  });

  it('lists every URL three times, once per run', () => {
    const listings = new Map<string, number>();
    for (const listed of url) listings.set(listed, (listings.get(listed) ?? 0) + 1);
    const threeEach = Object.fromEntries([...listings.keys()].map((listed) => [listed, 3]));
    expect(Object.fromEntries(listings), WHY).toEqual(threeEach);
  });
});
