import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CI_HOME_PERFORMANCE_FLOOR,
  cpuSlowdownFor,
  homeConfigFor,
  type LhciConfig,
  PHONE_SLOWDOWN,
  REFERENCE_BENCHMARK,
} from './lighthouse.ts';

describe('cpuSlowdownFor', () => {
  it('throttles the reference desktop by the phone slowdown', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK)).toBe(PHONE_SLOWDOWN);
  });

  it('throttles a machine half as fast half as much, so both run like the same phone', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK / 2)).toBe(PHONE_SLOWDOWN / 2);
  });

  it('never speeds up a machine slower than the reference phone', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK / 8)).toBe(1);
  });

  it('caps the slowdown for machines much faster than the reference', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK * 4)).toBe(PHONE_SLOWDOWN * 2);
  });

  it('fails fast when Lighthouse reports no benchmark', () => {
    expect(() => cpuSlowdownFor(Number.NaN)).toThrow(/no usable CPU benchmark/);
  });
});

describe('homeConfigFor', () => {
  const config = JSON.parse(readFileSync(new URL('../lighthouserc.json', import.meta.url), 'utf8')) as LhciConfig;
  const floor = (c: LhciConfig, category: string): unknown =>
    c.ci.assert.assertMatrix.flatMap((entry) => {
      const assertion = entry.assertions[`categories:${category}`];
      return assertion ? [assertion[1]['minScore']] : [];
    });

  it('keeps the spec’s performance floor of 0.9 for the home page on the reference machine', () => {
    // #when the script runs away from CI
    // #then the home page is held to 0.9, as the 3a spec asks of the reference phone
    expect(floor(homeConfigFor(config, false), 'performance')).toEqual([0.9]);
  });

  it('holds the home page to the CI floor on a runner, which draws the sky without a GPU', () => {
    expect(floor(homeConfigFor(config, true), 'performance')).toEqual([CI_HOME_PERFORMANCE_FLOOR]);
  });

  it('leaves the accessibility floor where it is on a runner', () => {
    expect(floor(homeConfigFor(config, true), 'accessibility')).toEqual(floor(config, 'accessibility'));
  });

  it('sets the CI floor at 0.85', () => {
    expect(CI_HOME_PERFORMANCE_FLOOR).toBe(0.85);
  });
});
