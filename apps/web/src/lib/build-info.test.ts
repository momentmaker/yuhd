import { describe, expect, it } from 'vitest';
import { buildCommit, buildRelease, changesSince, releaseHref } from './build-info.ts';

describe('buildCommit', () => {
  it('uses GITHUB_SHA in CI', () => {
    const sha = 'a'.repeat(40);
    expect(buildCommit({ GITHUB_SHA: sha })).toBe(sha);
  });

  it('falls back to git, or to "unknown" outside a checkout', () => {
    expect(buildCommit({})).toMatch(/^([0-9a-f]{40}|unknown)$/);
  });
});

describe('buildRelease', () => {
  it('names the release a build is, with no changes past it', () => {
    // #given git describe on a tagged commit
    const describe = () => `v0.9.0-0-g${'a'.repeat(40)}\n`;
    // #then the build is that release
    expect(buildRelease(describe)).toEqual({ tag: 'v0.9.0', ahead: 0 });
  });

  it('counts the changes a build is past its latest release, a tag with hyphens kept whole', () => {
    expect([
      buildRelease(() => `v1.0.0-3-g${'b'.repeat(40)}`),
      buildRelease(() => `v1.1.0-beta.2-12-g${'c'.repeat(40)}`),
    ]).toEqual([
      { tag: 'v1.0.0', ahead: 3 },
      { tag: 'v1.1.0-beta.2', ahead: 12 },
    ]);
  });

  it('gives none before the first release, when git finds no tag', () => {
    const describe = () => {
      throw new Error('fatal: No names found, cannot describe anything.');
    };
    expect(buildRelease(describe)).toBeNull();
  });

  it('gives none for an answer it can’t read', () => {
    expect(buildRelease(() => 'not a description')).toBeNull();
  });
});

describe('the footer’s release words', () => {
  it('says how many changes a build is past its release, none on the release itself', () => {
    expect([changesSince(0), changesSince(1), changesSince(3)]).toEqual([
      '',
      ' and 1 change since',
      ' and 3 changes since',
    ]);
  });

  it('links a release to its notes on GitHub', () => {
    expect(releaseHref('v0.9.0')).toBe('https://github.com/momentmaker/yuhd/releases/tag/v0.9.0');
  });
});
