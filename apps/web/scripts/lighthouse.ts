import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Lighthouse's CPU benchmark index on the reference desktop (Apple M5 Pro), measured 2026-12-18. */
export const REFERENCE_BENCHMARK = 4190;
/** A mid-range phone is taken as about 4x slower than the reference desktop, as in the engine's speed budget. */
export const PHONE_SLOWDOWN = 4;
const OUT_DIR = '.lighthouseci';

/** The CPU slowdown that makes this machine run like the reference phone, so a slower CI runner is not scored as a slower phone. */
export function cpuSlowdownFor(benchmarkIndex: number): number {
  if (!Number.isFinite(benchmarkIndex) || benchmarkIndex <= 0) {
    throw new Error(`Lighthouse reported no usable CPU benchmark index (got ${benchmarkIndex})`);
  }
  const slowdown = (benchmarkIndex * PHONE_SLOWDOWN) / REFERENCE_BENCHMARK;
  return Math.round(Math.min(PHONE_SLOWDOWN * 2, Math.max(1, slowdown)) * 100) / 100;
}

/**
 * The home page's performance floor on CI. The 3a spec asks 0.9 of the reference phone, which has a GPU; GitHub's
 * runners have none, so the home sky, redrawn every frame, is rasterized on the CPU and scores about 0.05 lower
 * (0.91 to 0.92 on the reference desktop with its GPU off, 0.94 with it on). The spec allows 0.85 there since 2026-12-21.
 */
export const CI_HOME_PERFORMANCE_FLOOR = 0.85;

type Assertion = [string, Record<string, unknown>];
export type LhciConfig = {
  ci: { assert: { assertMatrix: { matchingUrlPattern: string; assertions: Record<string, Assertion> }[] } };
};

/** The home run's config: as written on the reference machine, with the CI performance floor on a runner. */
export function homeConfigFor<T extends LhciConfig>(config: T, onCi: boolean): T {
  if (!onCi) return config;
  const assertMatrix = config.ci.assert.assertMatrix.map((entry) => {
    const performance = entry.assertions['categories:performance'];
    if (!performance) return entry;
    const [level, options] = performance;
    return {
      ...entry,
      assertions: {
        ...entry.assertions,
        'categories:performance': [level, { ...options, minScore: CI_HOME_PERFORMANCE_FLOOR }],
      },
    };
  });
  return { ...config, ci: { ...config.ci, assert: { ...config.ci.assert, assertMatrix } } };
}

function lhci(args: string[]): void {
  execFileSync('pnpm', ['exec', 'lhci', ...args], { stdio: 'inherit' });
}

function measuredBenchmark(): number {
  const report = readdirSync(OUT_DIR).find((name) => name.startsWith('lhr-') && name.endsWith('.json'));
  if (!report) throw new Error(`The calibration run wrote no Lighthouse report to ${OUT_DIR}`);
  const lhr = JSON.parse(readFileSync(`${OUT_DIR}/${report}`, 'utf8')) as { environment?: { benchmarkIndex?: number } };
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
  if (onCi)
    console.log(
      `On CI, without a GPU: holding / to performance ${CI_HOME_PERFORMANCE_FLOOR} (0.9 on the reference phone).`,
    );
  lhci(['autorun', `--config=${homeConfig}`, `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`]);
  lhci([
    'autorun',
    '--config=./lighthouserc.seeded.json',
    `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`,
  ]);
}
