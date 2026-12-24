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

/** The latest release at or before a build's commit, and how many commits the build is past it. */
export type BuildRelease = { tag: string; ahead: number };

const gitDescribe = (): string =>
  execFileSync('git', ['describe', '--tags', '--match', 'v[0-9]*', '--long', '--abbrev=40'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });

/** The build's release from git's tags (CI fetches them), or null before the first release or outside a checkout. */
export function buildRelease(describe: () => string = gitDescribe): BuildRelease | null {
  let said: string;
  try {
    said = describe().trim();
  } catch {
    return null;
  }
  const parts = /^(v\d.*)-(\d+)-g[0-9a-f]+$/.exec(said);
  return parts?.[1] && parts[2] ? { tag: parts[1], ahead: Number(parts[2]) } : null;
}

/** The footer's words for a build past its release: nothing on the release itself. */
export function changesSince(ahead: number): string {
  if (ahead === 0) return '';
  return ` and ${ahead} ${ahead === 1 ? 'change' : 'changes'} since`;
}

/** A release's notes on GitHub. */
export function releaseHref(tag: string): string {
  return `https://github.com/momentmaker/yuhd/releases/tag/${tag}`;
}
