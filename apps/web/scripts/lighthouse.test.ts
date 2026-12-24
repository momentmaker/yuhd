import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CI_CHART_BUDGETS,
  CI_HOME,
  CI_HOME_BUDGETS,
  CI_READING_BUDGETS,
  CI_SEEDED,
  ciConfigFor,
  cpuSlowdownFor,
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

describe('the home run on CI', () => {
  const config = JSON.parse(readFileSync(new URL('../lighthouserc.json', import.meta.url), 'utf8')) as LhciConfig;
  const homeAssertions = (c: LhciConfig) =>
    c.ci.assert.assertMatrix.find((entry) => entry.matchingUrlPattern === 'http://localhost:4419/$')?.assertions;
  const accessibility = (c: LhciConfig) =>
    c.ci.assert.assertMatrix.flatMap((entry) => entry.assertions['categories:accessibility'] ?? []);

  it('keeps the spec’s performance floor of 0.9 for the home page on the reference machine', () => {
    // #when the script runs away from CI
    // #then the home page is held to its score, as the 3a spec asks of the reference phone
    expect(homeAssertions(ciConfigFor(config, false, CI_HOME))).toEqual({
      'categories:performance': ['error', { minScore: 0.9 }],
    });
  });

  it('holds the home page to the paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
    // #given a runner without a GPU, whose blocking time swings with its hardware while paint timings hold
    // #then the steady metrics fail the build and the swinging ones are reported
    expect(homeAssertions(ciConfigFor(config, true, CI_HOME))).toEqual(CI_HOME_BUDGETS);
  });

  it('budgets first paint, largest paint, speed index and layout shift as errors', () => {
    const errors = Object.entries(CI_HOME_BUDGETS)
      .filter(([, [level]]) => level === 'error')
      .map(([audit, [, options]]) => [audit, options['maxNumericValue']]);
    expect(errors).toEqual([
      ['first-contentful-paint', 2400],
      ['largest-contentful-paint', 2500],
      ['speed-index', 3900],
      ['cumulative-layout-shift', 0.1],
    ]);
  });

  it('leaves the accessibility floor where it is on a runner', () => {
    expect(accessibility(ciConfigFor(config, true, CI_HOME))).toEqual(accessibility(config));
  });
});

describe('a master’s page in the home run (the Saints & Sages pages, spec §8)', () => {
  const config = JSON.parse(readFileSync(new URL('../lighthouserc.json', import.meta.url), 'utf8')) as LhciConfig & {
    ci: { collect: { url: string[] } };
  };
  const master = (c: LhciConfig) =>
    c.ci.assert.assertMatrix.find((entry) => entry.matchingUrlPattern === '.*/saints-and-sages/.*')?.assertions;

  it('is scored with the home page, from a cold cache, as a visitor from an episode arrives', () => {
    expect(config.ci.collect.url).toContain('http://localhost:4419/saints-and-sages/yogananda');
  });

  it('keeps the 0.9 floor and the layout budget on the reference machine', () => {
    expect(master(ciConfigFor(config, false, CI_HOME))).toEqual({
      'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
      'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
    });
  });

  it('holds it to its own paint and layout budgets on a runner, set from its medians with the home page’s room', () => {
    // #given its medians on the reference machine (1.84 s, 1.84 s, 2.03 s, 0.045)
    const errors = Object.fromEntries(
      Object.entries(master(ciConfigFor(config, true, CI_HOME)) ?? {})
        .filter(([, [level]]) => level === 'error')
        .map(([audit, [, options]]) => [audit, options['maxNumericValue']]),
    );
    expect(errors).toEqual({
      'first-contentful-paint': 2400,
      'largest-contentful-paint': 2500,
      'speed-index': 2800,
      'cumulative-layout-shift': 0.1,
    });
  });
});

describe('the seeded run on CI', () => {
  const config = JSON.parse(
    readFileSync(new URL('../lighthouserc.seeded.json', import.meta.url), 'utf8'),
  ) as LhciConfig;
  const assertionsFor = (c: LhciConfig, pattern: string) =>
    c.ci.assert.assertMatrix.find((entry) => entry.matchingUrlPattern === pattern)?.assertions;
  const chart = (c: LhciConfig) => assertionsFor(c, '.*/chart.*');

  it('keeps the spec’s performance floor of 0.9 for /chart on the reference machine', () => {
    // #when the script runs away from CI
    // #then /chart is held to its score, as the 3a spec asks of the reference phone
    expect(chart(ciConfigFor(config, false, CI_SEEDED))).toEqual(chart(config));
  });

  it('holds /chart to the paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
    // #given a runner without a GPU, where /chart's blocking time swings while its paint timings hold
    // #then the steady metrics fail the build and the swinging ones are reported
    expect(chart(ciConfigFor(config, true, CI_SEEDED))).toEqual(CI_CHART_BUDGETS);
  });

  it('budgets /chart’s first paint, largest paint, speed index and layout shift as errors, by the median run', () => {
    const errors = Object.entries(CI_CHART_BUDGETS)
      .filter(([, [level]]) => level === 'error')
      .map(([audit, [, options]]) => [audit, options['maxNumericValue'], options['aggregationMethod']]);
    expect(errors).toEqual([
      ['first-contentful-paint', 400, 'median'],
      ['largest-contentful-paint', 700, 'median'],
      ['speed-index', 900, 'median'],
      ['cumulative-layout-shift', 0.1, 'median'],
    ]);
  });

  const reading = (c: LhciConfig) => assertionsFor(c, '.*/reading.*');

  it('keeps the spec’s performance floor of 0.9 for /reading on the reference machine', () => {
    expect(reading(ciConfigFor(config, false, CI_SEEDED))).toEqual(reading(config));
  });

  it('holds /reading to its own paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
    expect(reading(ciConfigFor(config, true, CI_SEEDED))).toEqual(CI_READING_BUDGETS);
  });

  it('budgets /reading’s first paint, largest paint, speed index and layout shift as errors, by the median run', () => {
    // #given its medians on the reference machine (91 ms, 284 ms, 231 ms, 0.001) and /chart's room on the runners
    const errors = Object.entries(CI_READING_BUDGETS)
      .filter(([, [level]]) => level === 'error')
      .map(([audit, [, options]]) => [audit, options['maxNumericValue'], options['aggregationMethod']]);
    expect(errors).toEqual([
      ['first-contentful-paint', 400, 'median'],
      ['largest-contentful-paint', 900, 'median'],
      ['speed-index', 700, 'median'],
      ['cumulative-layout-shift', 0.1, 'median'],
    ]);
  });

  it('fails at once on a runner when a page is scored with no budgets of its own', () => {
    expect(() => ciConfigFor(config, true, { '.*/chart.*': CI_CHART_BUDGETS })).toThrow(
      '.*/reading.* is scored for performance but has no CI budgets',
    );
  });

  it('leaves /profiles and every accessibility floor where they are on a runner', () => {
    const onCi = ciConfigFor(config, true, CI_SEEDED);
    expect([assertionsFor(onCi, '.*/profiles$'), assertionsFor(onCi, '.*')]).toEqual([
      assertionsFor(config, '.*/profiles$'),
      assertionsFor(config, '.*'),
    ]);
  });
});

describe('the Lighthouse reports', () => {
  const outputDir = (file: string): string =>
    (JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as { ci: { upload: { outputDir: string } } }).ci
      .upload.outputDir;

  it('keep each run in its own folder, apart from the scratch folder every run’s collect clears', () => {
    // #given the home run and the seeded run, which both collect into lhci's own .lighthouseci
    // #when each uploads its reports
    const folders = [outputDir('../lighthouserc.json'), outputDir('../lighthouserc.seeded.json')];
    // #then neither writes where the other's collect would clear it
    expect({ distinct: new Set(folders).size, inScratch: folders.includes('./.lighthouseci') }).toEqual({
      distinct: 2,
      inScratch: false,
    });
  });
});
