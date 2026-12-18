import { describe, expect, it } from 'vitest';
import { scanDirection } from '../../src/sensitivity/scanner.ts';

const probe = (change: (t: number) => string, fingerprint = change, stepSeconds = 600) => ({
  stepSeconds,
  fingerprint,
  evaluate: change,
});

describe('scanDirection', () => {
  it('finds when a conclusion changes after birth, to the second', () => {
    expect(
      scanDirection(
        probe((t) => (t < 125.4 ? 'A' : 'B')),
        1,
      ),
    ).toEqual({ holdsSeconds: 125, neighbor: 'B' });
  });

  it('finds when it changes before birth', () => {
    expect(
      scanDirection(
        probe((t) => (t > -3600.7 ? 'A' : 'Z')),
        -1,
      ),
    ).toEqual({ holdsSeconds: 3600, neighbor: 'Z' });
  });

  it('returns null when nothing changes within 12 hours', () => {
    expect(
      scanDirection(
        probe(() => 'A'),
        1,
      ),
    ).toEqual({ holdsSeconds: null, neighbor: null });
  });

  it('continues past a fingerprint change that leaves the conclusion alone', () => {
    const fingerprint = (t: number): string => (t < 100 ? 'f0' : t < 300 ? 'f1' : 'f2');
    const conclusion = (t: number): string => (t < 300 ? 'A' : 'B');
    const hold = scanDirection({ stepSeconds: 600, fingerprint, evaluate: conclusion }, 1);
    expect(hold.neighbor).toBe('B');
    expect(hold.holdsSeconds).toBeGreaterThanOrEqual(299);
    expect(hold.holdsSeconds).toBeLessThanOrEqual(300);
  });
});
