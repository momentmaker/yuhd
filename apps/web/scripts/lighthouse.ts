import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Lighthouse's CPU benchmark index on the reference desktop (Apple M5 Pro), measured 2026-12-18. */
export const REFERENCE_BENCHMARK = 4190;
/** A mid-range phone is taken as about 4x slower than the reference desktop, as in the engine's speed budget. */
export const PHONE_SLOWDOWN = 4;
/** Where lhci collect keeps its raw results; every collect clears it, so each run uploads its reports elsewhere. */
const COLLECT_DIR = '.lighthouseci';

/** The CPU slowdown that makes this machine run like the reference phone, so a slower CI runner is not scored as a slower phone. */
export function cpuSlowdownFor(benchmarkIndex: number): number {
  if (!Number.isFinite(benchmarkIndex) || benchmarkIndex <= 0) {
    throw new Error(`Lighthouse reported no usable CPU benchmark index (got ${benchmarkIndex})`);
  }
  const slowdown = (benchmarkIndex * PHONE_SLOWDOWN) / REFERENCE_BENCHMARK;
  return Math.round(Math.min(PHONE_SLOWDOWN * 2, Math.max(1, slowdown)) * 100) / 100;
}

type Assertion = [string, Record<string, unknown>];
export type LhciConfig = {
  ci: { assert: { assertMatrix: { matchingUrlPattern: string; assertions: Record<string, Assertion> }[] } };
};

/**
 * What CI holds the home page to in place of its performance score. The 3a spec asks a score of 0.9 of the reference
 * phone, which has a GPU. GitHub's runners have none, so the home sky, redrawn every frame, runs on the CPU there:
 * on one build its blocking time swung from 358 to 583 ms across runners (scores 0.82 to 0.89) while first paint,
 * speed index and layout shift held within 2%. So CI fails the build on those steady metrics, with room above the
 * runners' 2.0 s first paint and 3.1 s speed index, and only warns on the score and on blocking time. The maintainer
 * amended the spec to this on 2026-12-21. Speed index moves with the CPU throttle, which this script sets from each
 * runner's benchmark while the sky's drawing doesn't speed up with it: runners benchmarking 2,295 to 2,588 (throttled
 * 2.19 to 2.39 times, against 2.07 before) held the unchanged page at 3.54 to 3.56 s, so its budget has the same room
 * over that (the maintainer, 2026-12-24).
 */
export const CI_HOME_BUDGETS: Record<string, Assertion> = {
  'categories:performance': ['warn', { minScore: 0.9 }],
  'total-blocking-time': ['warn', { maxNumericValue: 200 }],
  'first-contentful-paint': ['error', { maxNumericValue: 2400 }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
  'speed-index': ['error', { maxNumericValue: 3900 }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
};

/**
 * What CI holds /chart to in place of its performance score, for the same reason as the home page: on the runners
 * its score swung from 0.88 to 0.93 with blocking time (330 to 468 ms) on one build, while its 0.1 s first paint,
 * 0.4 s largest paint and 0.5 s speed index held. Measured, like its layout shift, by the median of its runs. The
 * maintainer amended the spec to this on 2026-12-21.
 */
export const CI_CHART_BUDGETS: Record<string, Assertion> = {
  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median' }],
  'total-blocking-time': ['warn', { maxNumericValue: 200, aggregationMethod: 'median' }],
  'first-contentful-paint': ['error', { maxNumericValue: 400, aggregationMethod: 'median' }],
  'largest-contentful-paint': ['error', { maxNumericValue: 700, aggregationMethod: 'median' }],
  'speed-index': ['error', { maxNumericValue: 900, aggregationMethod: 'median' }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
};

/**
 * What CI holds /reading to in place of its performance score, as /chart (spec 8.3: "set at Part 1's finish from its
 * first measured runs"). Its medians on the reference machine, seeded with a kept reading, were a 91 ms first paint,
 * a 284 ms largest paint, a 231 ms speed index and a 0.001 layout shift (score 1.00); /chart ran 1.5 to 1.8 times
 * slower on the runners than here, so these leave it /chart's room above that. The first runs on CI check them.
 */
export const CI_READING_BUDGETS: Record<string, Assertion> = {
  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median' }],
  'total-blocking-time': ['warn', { maxNumericValue: 200, aggregationMethod: 'median' }],
  'first-contentful-paint': ['error', { maxNumericValue: 400, aggregationMethod: 'median' }],
  'largest-contentful-paint': ['error', { maxNumericValue: 900, aggregationMethod: 'median' }],
  'speed-index': ['error', { maxNumericValue: 700, aggregationMethod: 'median' }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
};

/** Each scored page's CI budgets, by the URL pattern its assertions match in its run's config. */
export type CiBudgets = Readonly<Record<string, Record<string, Assertion>>>;
/**
 * What CI holds a master's page to in place of its performance score (the Saints & Sages pages, spec §8: "budgets set
 * from local medians as /reading's were"). It runs with the home page, from a cold cache, as a visitor from an episode
 * arrives. Its medians on the reference machine, its book rendered on the server, were a 1.84 s first paint, a 1.84 s
 * largest paint, a 2.03 s speed index and a 0.045 layout shift (score 0.98); these leave it the home page's room.
 */
export const CI_MASTER_BUDGETS: Record<string, Assertion> = {
  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median' }],
  'total-blocking-time': ['warn', { maxNumericValue: 200, aggregationMethod: 'median' }],
  'first-contentful-paint': ['error', { maxNumericValue: 2400, aggregationMethod: 'median' }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median' }],
  'speed-index': ['error', { maxNumericValue: 2800, aggregationMethod: 'median' }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
};

export const CI_HOME: CiBudgets = {
  'http://localhost:4419/$': CI_HOME_BUDGETS,
  '.*/saints-and-sages/.*': CI_MASTER_BUDGETS,
};
export const CI_SEEDED: CiBudgets = { '.*/chart.*': CI_CHART_BUDGETS, '.*/reading.*': CI_READING_BUDGETS };

/**
 * A run's config: as written on the reference machine, and on a runner with each scored page's own budgets in place
 * of its score. A page scored with no budgets fails at once, rather than going unmeasured on CI.
 */
export function ciConfigFor<T extends LhciConfig>(config: T, onCi: boolean, budgets: CiBudgets): T {
  if (!onCi) return config;
  const assertMatrix = config.ci.assert.assertMatrix.map((entry) => {
    if (!entry.assertions['categories:performance']) return entry;
    const own = budgets[entry.matchingUrlPattern];
    if (!own) {
      throw new Error(
        `${entry.matchingUrlPattern} is scored for performance but has no CI budgets: add them to scripts/lighthouse.ts`,
      );
    }
    const { 'categories:performance': _score, ...others } = entry.assertions;
    return { ...entry, assertions: { ...others, ...own } };
  });
  return { ...config, ci: { ...config.ci, assert: { ...config.ci.assert, assertMatrix } } };
}

/** Writes a run's config, as CI is to hold it, where lhci can read it. */
function writeConfig(file: string, onCi: boolean, budgets: CiBudgets): string {
  const path = join(mkdtempSync(join(tmpdir(), 'yuhd-lighthouse-')), 'lighthouserc.json');
  writeFileSync(path, JSON.stringify(ciConfigFor(JSON.parse(readFileSync(file, 'utf8')), onCi, budgets)));
  return path;
}

function lhci(args: string[]): void {
  execFileSync('pnpm', ['exec', 'lhci', ...args], { stdio: 'inherit' });
}

function measuredBenchmark(): number {
  const report = readdirSync(COLLECT_DIR).find((name) => name.startsWith('lhr-') && name.endsWith('.json'));
  if (!report) throw new Error(`The calibration run wrote no Lighthouse report to ${COLLECT_DIR}`);
  const lhr = JSON.parse(readFileSync(`${COLLECT_DIR}/${report}`, 'utf8')) as {
    environment?: { benchmarkIndex?: number };
  };
  return lhr.environment?.benchmarkIndex ?? Number.NaN;
}

if (import.meta.main) {
  lhci(['collect', '--config=./lighthouserc.json', '--url=http://localhost:4419/', '--numberOfRuns=1']);
  const benchmark = measuredBenchmark();
  const slowdown = cpuSlowdownFor(benchmark);
  console.log(
    `Lighthouse CPU benchmark ${Math.round(benchmark)} here, ${REFERENCE_BENCHMARK} on the reference desktop: ` +
      `throttling the CPU ${slowdown}x to run like the reference phone.`,
  );
  const onCi = Boolean(process.env['CI']);
  if (onCi) {
    console.log(
      'On CI, without a GPU: holding /, a master’s page, /chart and /reading to paint and layout budgets, and warning on their scores and blocking time.',
    );
  }
  const throttle = `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`;
  lhci(['autorun', `--config=${writeConfig('./lighthouserc.json', onCi, CI_HOME)}`, throttle]);
  lhci(['autorun', `--config=${writeConfig('./lighthouserc.seeded.json', onCi, CI_SEEDED)}`, throttle]);
}
