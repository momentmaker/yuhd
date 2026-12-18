import { describe, expect, it } from 'vitest';
import { firstChange, summarizeSegments, sweepFacts } from '../../src/sensitivity/window.ts';

const facts = (entries: [string, (t: number) => string][]) => (t: number) =>
  new Map(entries.map(([k, f]) => [k, f(t)]));
const isoAt = (t: number): string => new Date(Date.UTC(2000, 0, 1) + t * 1000).toISOString();
const shareSum = (duration: number, segments: { from: number; to: number }[]): number =>
  segments.reduce((sum, s) => sum + (s.to - s.from) / duration, 0);

describe('firstChange', () => {
  it('finds a change to within 1 s', () => {
    const at = firstChange((t) => (t < 3000.4 ? 'a' : 'b'), 0, 3600);
    expect(at).toBeGreaterThanOrEqual(3000.4);
    expect(at - 3000.4).toBeLessThanOrEqual(1);
  });

  it('defaults to a 1 s resolution', () => {
    const at = firstChange((t) => (t < 3000.4 ? 'a' : 'b'), 0, 3600);
    expect(at - 3000.4).toBeGreaterThan(0.01);
  });

  it('refines to a finer resolution when asked', () => {
    const at = firstChange((t) => (t < 3000.4 ? 'a' : 'b'), 0, 3600, 0.01);
    expect(at - 3000.4).toBeLessThanOrEqual(0.01);
  });
});

describe('sweepFacts', () => {
  it('keeps a constant fact as one segment', () => {
    const segments = sweepFacts(facts([['k', () => 'x']]), 86_400, 600).get('k');
    expect(segments).toEqual([{ value: 'x', from: 0, to: 86_400 }]);
  });

  it('finds two changes inside one step', () => {
    const value = (t: number): string => (t < 100 ? 'a' : t < 200 ? 'b' : 'c');
    const segments = sweepFacts(facts([['k', value]]), 3600, 600).get('k') ?? [];
    expect(segments.map((s) => s.value)).toEqual(['a', 'b', 'c']);
  });

  it.each([300, 86_400, 129_600])('gives shares that sum to 1 for a %d s window', (duration) => {
    const sweep = sweepFacts(
      facts([
        ['k', (t) => String(Math.floor(t / 7000))],
        ['m', (t) => (t < 100 ? 'p' : 'q')],
      ]),
      duration,
      600,
    );
    for (const segments of sweep.values()) expect(shareSum(duration, segments)).toBeCloseTo(1, 12);
  });
});

describe('summarizeSegments with the 90% rule', () => {
  it('keeps a value that holds for at least 90% and marks where it would differ', () => {
    const v = summarizeSegments(
      [
        { value: 'jia-zi', from: 0, to: 82_800 },
        { value: 'yi-chou', from: 82_800, to: 86_400 },
      ],
      86_400,
      0.9,
      isoAt,
    );
    expect(v.kept).toBe('jia-zi');
    expect(v.share).toBeCloseTo(23 / 24, 12);
    expect(v.values[1]).toEqual({
      value: 'yi-chou',
      share: 1 / 24,
      ranges: [{ fromUtc: isoAt(82_800), toUtc: isoAt(86_400) }],
    });
  });

  it('drops a value below 90%', () => {
    const v = summarizeSegments(
      [
        { value: 'a', from: 0, to: 50 },
        { value: 'b', from: 50, to: 100 },
      ],
      100,
      0.9,
      isoAt,
    );
    expect([v.kept, v.share]).toEqual([null, null]);
  });

  it('adds up a value that returns in several ranges', () => {
    const v = summarizeSegments(
      [
        { value: 'a', from: 0, to: 46 },
        { value: 'b', from: 46, to: 50 },
        { value: 'a', from: 50, to: 100 },
      ],
      100,
      0.9,
      isoAt,
    );
    expect([v.kept, v.values[0].ranges.length]).toEqual(['a', 2]);
  });

  it('keeps a value holding three 30 s ranges of 100 s at exactly 0.9', () => {
    const v = summarizeSegments(
      [
        { value: 'a', from: 0, to: 30 },
        { value: 'b', from: 30, to: 35 },
        { value: 'a', from: 35, to: 65 },
        { value: 'c', from: 65, to: 70 },
        { value: 'a', from: 70, to: 100 },
      ],
      100,
      0.9,
      isoAt,
    );
    expect([v.kept, v.share]).toEqual(['a', 0.9]);
  });

  it('orders equal shares by code unit, not by locale', () => {
    const v = summarizeSegments(
      [
        { value: 'a', from: 0, to: 50 },
        { value: 'B', from: 50, to: 100 },
      ],
      100,
      0.9,
      isoAt,
    );
    expect(v.values.map((x) => x.value)).toEqual(['B', 'a']);
  });
});
