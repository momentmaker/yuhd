import { describe, expect, it } from 'vitest';
import { buildCommit } from './build-info.ts';

describe('buildCommit', () => {
  it('uses GITHUB_SHA in CI', () => {
    const sha = 'a'.repeat(40);
    expect(buildCommit({ GITHUB_SHA: sha })).toBe(sha);
  });

  it('falls back to git, or to "unknown" outside a checkout', () => {
    expect(buildCommit({})).toMatch(/^([0-9a-f]{40}|unknown)$/);
  });
});
