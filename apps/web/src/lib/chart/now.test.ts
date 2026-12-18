import { type ChartEnvelope, enumerateIds, type TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from './fixtures/exact.json';
import timingJson from './fixtures/timing.json';
import { GRAHA_NAMES, pillarName } from './names.ts';
import { nowStrip } from './now.ts';

const report = timingJson as unknown as TimingReport;
const exact = exactJson as unknown as ChartEnvelope;

describe('nowStrip', () => {
  const strip = nowStrip(report, { timeZone: 'UTC' });

  it('shows the current dasha levels, luck pillar and year pillar with their dates', () => {
    expect(strip.now.map((line) => line.kind)).toEqual([
      'jy-maha',
      'jy-antar',
      'jy-pratyantar',
      'bz-luck-now',
      'bz-annual',
    ]);
    for (const line of strip.now)
      expect(line.dates).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4} to [A-Z][a-z]+ \d{1,2}, \d{4}$/);
  });

  it('lists the next four turning points after the as-of date, in date order', () => {
    const asOf = Date.parse(report.asOfUtc);
    const expected: { at: number; label: string; value: string }[] = [];
    for (const p of report.turningPoints) {
      if (p.kind === 'maha' && Date.parse(p.atUtc) > asOf) {
        expected.push({ at: Date.parse(p.atUtc), label: 'Next maha dasha', value: GRAHA_NAMES[p.lord] });
      } else if (p.kind === 'luck' && Date.parse(p.atUtc) > asOf) {
        expected.push({ at: Date.parse(p.atUtc), label: 'Next luck pillar', value: pillarName(p.stem, p.branch) });
      } else if (p.kind === 'saturn-return' || p.kind === 'uranus-opposition') {
        const hits = p.hitsUtc.filter((hit) => Date.parse(hit) > asOf);
        const first = hits[0];
        if (!first) continue;
        expected.push({
          at: Date.parse(first),
          label: p.kind === 'saturn-return' ? `Saturn return ${p.n}` : 'Uranus opposition',
          value: hits.length > 1 ? `${hits.length} passes` : 'one pass',
        });
      }
    }
    const first4 = expected.sort((x, y) => x.at - y.at).slice(0, 4);
    expect(strip.ahead.map((line) => [line.label, line.value])).toEqual(first4.map((e) => [e.label, e.value]));
    expect(strip.ahead.length).toBeGreaterThan(0);
  });

  it('cites only IDs the engine enumerates for the chart or the timing report', () => {
    const allowed = new Set([...enumerateIds(exact), ...enumerateIds(report)]);
    const ids = [...strip.now, ...strip.ahead].flatMap((line) => line.ids);
    expect(ids.filter((id) => !allowed.has(id))).toEqual([]);
  });
});
