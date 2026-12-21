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
 * amended the spec to this on 2026-12-21.
 */
export const CI_HOME_BUDGETS: Record<string, Assertion> = {
  'categories:performance': ['warn', { minScore: 0.9 }],
  'total-blocking-time': ['warn', { maxNumericValue: 200 }],
  'first-contentful-paint': ['error', { maxNumericValue: 2400 }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
  'speed-index': ['error', { maxNumericValue: 3400 }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
};

/** The home run's config: as written on the reference machine, and with the CI budgets on a runner. */
export function homeConfigFor<T extends LhciConfig>(config: T, onCi: boolean): T {
  if (!onCi) return config;
  const assertMatrix = config.ci.assert.assertMatrix.map((entry) => {
    if (!entry.assertions['categories:performance']) return entry;
    const { 'categories:performance': _score, ...others } = entry.assertions;
    return { ...entry, assertions: { ...others, ...CI_HOME_BUDGETS } };
  });
  return { ...config, ci: { ...config.ci, assert: { ...config.ci.assert, assertMatrix } } };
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
  const homeConfig = join(mkdtempSync(join(tmpdir(), 'yuhd-lighthouse-')), 'lighthouserc.json');
  writeFileSync(
    homeConfig,
    JSON.stringify(homeConfigFor(JSON.parse(readFileSync('./lighthouserc.json', 'utf8')), onCi)),
  );
  if (onCi) {
    console.log(
      'On CI, without a GPU: holding / to paint and layout budgets, and warning on its score and blocking time.',
    );
  }
  lhci(['autorun', `--config=${homeConfig}`, `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`]);
  lhci([
    'autorun',
    '--config=./lighthouserc.seeded.json',
    `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`,
  ]);
}
