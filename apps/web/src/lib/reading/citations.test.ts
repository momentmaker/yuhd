import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from '../chart/fixtures/exact.json';
import { checkCitations, countCitations, readingIds } from './citations.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';

const EXACT = exactJson as unknown as ChartEnvelope;
const TIMING = exactTimingJson as unknown as TimingReport;
const IDS = new Set(readingIds(EXACT, TIMING));

describe('readingIds', () => {
  it("holds the chart's IDs and its timing's, once each, sorted", () => {
    const ids = readingIds(EXACT, TIMING);
    expect(ids).toContain('hd:type:manifestor');
    expect(ids).toContain('bz:annual:2026:bing-wu');
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
  });
});

describe('checkCitations', () => {
  it('finds tags the chart has, flags well-formed tags it lacks, and marks the rest malformed', () => {
    const checked = checkCitations('A ⟦hd:type:manifestor⟧ b ⟦hd:type:generator⟧ c ⟦not a tag⟧.', IDS);
    expect(checked.map((c) => [c.id, c.status])).toEqual([
      ['hd:type:manifestor', 'found'],
      ['hd:type:generator', 'not-in-chart'],
      ['not a tag', 'malformed'],
    ]);
  });

  it('reads a tag written with capitals or spaces as the same ID', () => {
    expect(checkCitations('⟦ HD:Type:Manifestor ⟧', IDS)[0]?.status).toBe('found');
  });

  it('counts each kind', () => {
    const checked = checkCitations('⟦hd:type:manifestor⟧ ⟦jy:sun:sign:leo⟧ ⟦x⟧ ⟦hd:profile:6-2⟧', IDS);
    expect(countCitations(checked)).toEqual({ total: 4, found: 2, notInChart: 1, malformed: 1 });
  });
});
