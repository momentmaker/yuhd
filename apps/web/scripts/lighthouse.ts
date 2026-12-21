import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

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
  lhci(['autorun', `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`]);
  lhci([
    'autorun',
    '--config=./lighthouserc.seeded.json',
    `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`,
  ]);
}
