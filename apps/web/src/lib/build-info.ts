import { execFileSync } from 'node:child_process';

/** The commit this build came from: GITHUB_SHA in CI, else the checkout's HEAD, else "unknown". */
export function buildCommit(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const fromCi = env['GITHUB_SHA'];
  if (fromCi && /^[0-9a-f]{40}$/.test(fromCi)) return fromCi;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}
